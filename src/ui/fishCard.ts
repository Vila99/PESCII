import type { Painter } from '../render/painter';
import { spriteWidth, stageOf, type Fish } from '../sim/fish';
import { SPECIES } from '../sim/species';
import type { World } from '../sim/world';
import { formatAgeDays } from './format';
import { PATTERN_LABEL, RARE_LABEL, STAGE_LABEL, TRAIT_LABEL } from './labels';

export class FishCard {
  private selectedId: number | null = null;
  private readonly root = document.getElementById('fish-card') as HTMLElement;
  private readonly nameInput = document.getElementById('fc-name') as HTMLInputElement;
  private readonly info = document.getElementById('fc-info') as HTMLElement;

  constructor(private readonly getWorld: () => World, private readonly onChange: () => void, private readonly painter?: Painter) {
    this.nameInput.addEventListener('change', () => {
      const f = this.fish();
      const name = this.nameInput.value.trim().slice(0, 16);
      if (f && name) {
        f.name = name;
        this.onChange();
      }
    });
    document.getElementById('fc-close')!.addEventListener('click', () => this.show(null));
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || this.selectedId === null) return;
      if ((document.getElementById('dlg') as HTMLDialogElement).open) return;
      this.show(null);
    });
  }

  get selected(): number | null {
    return this.selectedId;
  }

  show(id: number | null): void {
    this.selectedId = id;
    this.root.hidden = id === null;
    const f = this.fish();
    if (f) this.nameInput.value = f.name;
    this.update();
    if (this.painter) this.position(this.painter);
  }

  private fish(): Fish | undefined {
    return this.getWorld().fish.find((f) => f.id === this.selectedId);
  }

  /** Coloca la tarjeta junto al pez seleccionado (barato: solo left/top). */
  position(painter: Painter): void {
    const f = this.fish();
    if (!f || this.root.hidden) return;
    const w = this.root.offsetWidth || 240;
    const h = this.root.offsetHeight || 200;
    const c = painter.cellToClient(f.x + spriteWidth(f, this.getWorld().animTime) / 2, f.y);
    let left = c.left + 16 + w < innerWidth ? c.left + 16 : c.left - 16 - w;
    let top = c.top > innerHeight / 2 ? c.top - 16 - h : c.top + 16;
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    top = Math.max(document.querySelector('.bar')!.getBoundingClientRect().bottom + 8, Math.min(top, innerHeight - h - 8));
    this.root.style.left = `${Math.round(left)}px`;
    this.root.style.top = `${Math.round(top)}px`;
  }

  update(): void {
    if (this.selectedId === null) return;
    const f = this.fish();
    if (!f || f.departing) {
      this.show(null);
      return;
    }
    const rows: Array<[string, string]> = [
      ['Especie', SPECIES[f.species].name],
      ['Edad', formatAgeDays(f.ageMs)],
      ['Etapa', STAGE_LABEL[stageOf(f)]],
      ['Rasgo', TRAIT_LABEL[f.genes.trait]],
      ['Patrón', PATTERN_LABEL[f.genes.pattern]],
      ['Hambre', `${Math.round(f.hunger)}%`],
      ['Padres', f.parents ? f.parents.join(' y ') : 'De la tienda'],
      ['Raro', RARE_LABEL[f.genes.rare]],
    ];
    this.info.replaceChildren(
      ...rows.flatMap(([k, v]) => {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        return [dt, dd];
      }),
    );
  }
}
