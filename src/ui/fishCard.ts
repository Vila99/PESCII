import { stageOf, type Fish } from '../sim/fish';
import { SPECIES } from '../sim/species';
import type { World } from '../sim/world';
import { formatAgeDays } from './format';
import { PATTERN_LABEL, RARE_LABEL, STAGE_LABEL, TRAIT_LABEL } from './labels';

export class FishCard {
  private selectedId: number | null = null;
  private readonly root = document.getElementById('fish-card') as HTMLElement;
  private readonly nameInput = document.getElementById('fc-name') as HTMLInputElement;
  private readonly info = document.getElementById('fc-info') as HTMLElement;

  constructor(private readonly getWorld: () => World, private readonly onChange: () => void) {
    this.nameInput.addEventListener('change', () => {
      const f = this.fish();
      const name = this.nameInput.value.trim().slice(0, 16);
      if (f && name) {
        f.name = name;
        this.onChange();
      }
    });
    document.getElementById('fc-close')!.addEventListener('click', () => this.show(null));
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
  }

  private fish(): Fish | undefined {
    return this.getWorld().fish.find((f) => f.id === this.selectedId);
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
