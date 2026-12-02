export interface DialogAction {
  label: string;
  onClick: () => void;
}

export interface DialogOptions {
  /** Bloquea el diálogo: sin botón de cierre, sin Esc y sin que otros diálogos lo reemplacen. */
  modalLocked?: boolean;
}

let locked = false;
let cancelBound = false;

export function showDialog(
  title: string,
  lines: string[],
  actions: DialogAction[] = [],
  options: DialogOptions = {},
): void {
  if (locked) return;
  const dlg = document.getElementById('dlg') as HTMLDialogElement;
  if (!cancelBound) {
    cancelBound = true;
    dlg.addEventListener('cancel', (e) => {
      if (locked) e.preventDefault();
    });
    // Chrome no permite cancelar Esc sin activación de usuario: reabrir si se cierra.
    dlg.addEventListener('close', () => {
      if (locked && !dlg.open) dlg.showModal();
    });
  }
  const body = document.getElementById('dlg-body')!;
  const acts = document.getElementById('dlg-actions')!;
  const closeForm = dlg.querySelector('form') as HTMLElement;
  const h = document.createElement('h2');
  h.textContent = title;
  body.replaceChildren(
    h,
    ...lines.map((l) => {
      const p = document.createElement('p');
      p.textContent = l;
      return p;
    }),
  );
  acts.replaceChildren(
    ...actions.map((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.label;
      b.addEventListener('click', () => {
        dlg.close();
        a.onClick();
      });
      return b;
    }),
  );
  if (options.modalLocked) {
    locked = true;
    closeForm.hidden = true;
  }
  if (!dlg.open) dlg.showModal();
}
