import { showDialog } from './dialog';
import { showToast } from './controls';

export interface MenuHandlers {
  exportWorld(): void;
  importFile(file: File): void;
}

export interface MenuControl {
  close(): void;
}

export function showHelp(): void {
  showDialog('Cómo cuidar tu pecera', [
    'Viven aquí guppys, peces payaso, peces ángel, peces globo, gambas, caracoles y un pez espada.',
    'Dales de comer una vez al día: pulsa «Dar de comer» o haz clic en la superficie del agua.',
    'Haz clic en un pez para ver su ficha y ponerle nombre. Arrastra las construcciones y las plantas para moverlas.',
    'Abre el Diario arriba a la derecha para ver lo que pasa en la pecera.',
    'Abre el Bestiario para ver los colores raros que has descubierto.',
    'Pulsa G o haz doble clic en el cristal para dar un golpecito.',
    'En ⋯ tienes exportar, importar, pantalla completa y ayuda.',
    'La pecera sigue viva aunque cierres la pestaña. ¡Vuelve mañana!',
  ]);
}

export function toggleFullscreen(): void {
  try {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen().catch(() => showToast('Tu navegador no permite la pantalla completa'));
  } catch {
    showToast('Tu navegador no permite la pantalla completa');
  }
}

export function bindMenu(h: MenuHandlers): MenuControl {
  const btn = document.getElementById('btn-menu') as HTMLButtonElement;
  const menu = document.getElementById('menu') as HTMLElement;
  const input = document.getElementById('file-import') as HTMLInputElement;
  const close = () => {
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  };
  const choose = (id: string, fn: () => void) => {
    document.getElementById(id)!.addEventListener('click', () => {
      close();
      fn();
    });
  };
  btn.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    btn.setAttribute('aria-expanded', String(!menu.hidden));
    if (!menu.hidden) (document.getElementById('menu-export') as HTMLElement).focus();
  });
  choose('menu-export', () => h.exportWorld());
  choose('menu-import', () => input.click());
  choose('menu-fullscreen', toggleFullscreen);
  choose('menu-help', showHelp);
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) h.importFile(file);
    input.value = '';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden && !(document.getElementById('dlg') as HTMLDialogElement).open) {
      close();
      btn.focus();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (menu.hidden) return;
    const t = e.target as Node;
    if (!menu.contains(t) && !btn.contains(t)) close();
  });
  return { close };
}
