export interface DialogAction {
  label: string;
  onClick: () => void;
}

export function showDialog(title: string, lines: string[], actions: DialogAction[] = []): void {
  const dlg = document.getElementById('dlg') as HTMLDialogElement;
  const body = document.getElementById('dlg-body')!;
  const acts = document.getElementById('dlg-actions')!;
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
  if (!dlg.open) dlg.showModal();
}
