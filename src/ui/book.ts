import { EYE, hslCss, type Hsl } from '../render/color';
import { portraitColors } from '../render/portraits';
import { RARE_ADJ, discoveryCount, isDiscovered, type RareKind, type RareRecord } from '../sim/bestiary';
import { RARES } from '../sim/genetics';
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../sim/species';
import type { World } from '../sim/world';
import { TITLE_ART, buildPages, lifespanWeeks, spreadIndexOf, stageSprites, zoneLabel, type BookPage } from './bookPages';

export interface BookHandlers {
  getWorld(): World;
  hasLock(): boolean;
  persist(): void;
  /** Se llama justo antes de abrir (cierra otros paneles). */
  beforeOpen?(): void;
}

export const DESCRIPTIONS: Record<SpeciesId, string> = {
  guppy: 'Pequeño y veloz, nada en grupo cerca de la superficie. Siempre es el primero en llegar a la comida, y sus colores cambian de una generación a otra.',
  clownfish: 'Vive entre los tentáculos de la anémona, que lo protege. Sale a comer y vuelve enseguida a casa.',
  angelfish: 'Elegante y tranquilo, recorre la media agua con trayectorias amplias y pausadas.',
  pufferfish: 'Lento y curioso. Si algo lo asusta, se infla como una pelota hasta que pasa el peligro.',
  shrimp: 'Camina por el fondo comiendo restos de comida y ayuda a mantener limpia la pecera.',
  snail: 'Muy lento, recorre el cristal y el fondo limpiando las algas que crecen con la suciedad.',
  swordfish: 'El cazador de la pecera. Persigue a las crías, pero nunca les hace daño: solo les da un buen susto.',
};

const RARE_TITLE: Record<RareKind, string> = { albino: 'Albino', golden: 'Dorado', offrange: 'Color insólito' };
const TOTAL = RARES.length * SPECIES_IDS.length;



function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function div(cls: string, text?: string): HTMLDivElement {
  return el('div', cls, text);
}

function formatDay(t: number): string {
  return new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '');
}

function parentsText(parents: [string, string] | null): string {
  return parents ? `hijo de ${parents[0]} y ${parents[1]}` : 'llegó de la tienda';
}

/** Dibuja un sprite con máscara: '1' primario, '2' secundario, '0' ojo. */
function glyphBox(lines: string[], mask: string[], colors: { primary: Hsl; secondary: Hsl }, glow = false): HTMLElement {
  const box = div('glyph-box');
  const inner = el('span', 'glyph');
  const css = { '1': hslCss(colors.primary), '2': hslCss(colors.secondary), '0': hslCss(EYE) } as Record<string, string>;
  lines.forEach((line, r) => {
    let c = 0;
    while (c < line.length) {
      const m = mask[r][c];
      let end = c + 1;
      while (end < line.length && mask[r][end] === m) end++;
      const text = line.slice(c, end);
      if (m === ' ') inner.append(text);
      else {
        const s = el('span', undefined, text);
        s.style.color = css[m];
        if (glow) s.style.textShadow = `0 0 7px ${css[m]}, 0 0 2px ${css[m]}`;
        inner.append(s);
      }
      c = end;
    }
    if (r < lines.length - 1) inner.append('\n');
  });
  box.append(inner);
  return box;
}

function smallGlyph(species: SpeciesId, rare: RareKind | 'none', glow: boolean): HTMLElement {
  const sp = SPECIES[species];
  return glyphBox([sp.sprites.adult], [sp.masks.adult], portraitColors(species, rare), glow);
}

function progressMarks(world: World, species: SpeciesId): string {
  return RARES.map((r) => (isDiscovered(world.bestiary, species, r) ? '✦' : '·')).join('');
}

export class Book {
  private readonly root = document.getElementById('book') as HTMLElement;
  private readonly bodies = [
    document.querySelector('#page-l .page-body') as HTMLElement,
    document.querySelector('#page-r .page-body') as HTMLElement,
  ];
  private readonly nums = [document.querySelector('#page-l .pageno') as HTMLElement, document.querySelector('#page-r .pageno') as HTMLElement];
  private readonly pageEls = [document.getElementById('page-l') as HTMLElement, document.getElementById('page-r') as HTMLElement];
  private readonly prev = document.getElementById('book-prev') as HTMLButtonElement;
  private readonly next = document.getElementById('book-next') as HTMLButtonElement;
  private readonly navNo = document.getElementById('book-nav-no') as HTMLElement;
  private readonly opener = document.getElementById('btn-book') as HTMLButtonElement;
  private readonly narrow = window.matchMedia('(max-width: 700px)');
  private pages: BookPage[] = [];
  private idx = 0;
  private world: World | null = null;

  constructor(private readonly h: BookHandlers) {
    this.opener.addEventListener('click', () => (this.isOpen() ? this.close() : this.open()));
    document.getElementById('book-close')!.addEventListener('click', () => this.close());
    this.prev.addEventListener('click', () => this.turn(-1));
    this.next.addEventListener('click', () => this.turn(1));
    this.narrow.addEventListener('change', () => {
      if (!this.isOpen()) return;
      if (!this.narrow.matches) this.idx -= this.idx % 2;
      this.render(false);
    });
    // En fase de captura para ir por delante del diario, el menú y la ficha.
    window.addEventListener('keydown', (e) => this.onKey(e), true);
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen()) return;
    this.h.beforeOpen?.();
    const world = this.h.getWorld();
    this.world = world;
    this.pages = buildPages(world, Date.now());
    this.idx = 0;
    // Sin el bloqueo se abre en solo lectura: ni se marca como visto ni se guarda.
    if (this.h.hasLock()) {
      world.bestiary.seenAt = Date.now();
      this.h.persist();
    }
    this.root.hidden = false;
    this.opener.setAttribute('aria-expanded', 'true');
    this.render(false);
    this.root.focus();
  }

  /** Reconstruye las páginas (p. ej. tras un descubrimiento) conservando la doble página actual. */
  refresh(): void {
    if (!this.isOpen()) return;
    this.pages = buildPages(this.h.getWorld(), Date.now());
    this.world = this.h.getWorld();
    this.idx = Math.min(this.idx, Math.max(0, this.pages.length - 1));
    if (!this.narrow.matches) this.idx -= this.idx % 2;
    this.render(false);
  }

  close(): void {
    if (!this.isOpen()) return;
    this.root.hidden = true;
    this.opener.setAttribute('aria-expanded', 'false');
    this.opener.focus();
  }

  private close_(): HTMLElement {
    return document.getElementById('book-close') as HTMLElement;
  }

  private step(): number {
    return this.narrow.matches ? 1 : 2;
  }

  private turn(dir: -1 | 1): void {
    const idx = Math.max(0, Math.min(this.pages.length - 1, this.idx + dir * this.step()));
    if (idx === this.idx) return;
    this.idx = idx;
    this.render(true);
  }

  private goTo(pageIdx: number): void {
    this.idx = this.narrow.matches ? pageIdx : pageIdx - (pageIdx % 2);
    this.render(true);
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.isOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((document.getElementById('dlg') as HTMLDialogElement | null)?.open) return;
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      e.preventDefault();
      this.close();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.turn(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Tab') {
      const items = Array.from(this.root.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === this.root)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  private render(animate: boolean): void {
    const visible = this.narrow.matches ? 1 : 2;
    this.pageEls[1].hidden = visible === 1;
    for (let i = 0; i < 2; i++) {
      const page = this.pages[this.idx + i];
      const body = this.bodies[i];
      body.replaceChildren();
      this.nums[i].textContent = '';
      if (i >= visible || !page) continue;
      this.drawPage(body, page);
      if (page.kind !== 'blank') this.nums[i].textContent = `- ${this.idx + i + 1} -`;
      if (animate) {
        this.pageEls[i].classList.remove('turn');
        void this.pageEls[i].offsetWidth;
        this.pageEls[i].classList.add('turn');
      }
    }
    this.navNo.textContent = this.pages[this.idx]?.kind === 'blank' ? '' : `${this.idx + 1}`;
    this.prev.disabled = this.idx <= 0;
    this.next.disabled = this.idx + this.step() >= this.pages.length;
    const active = document.activeElement;
    if (active === this.prev && this.prev.disabled) (this.next.disabled ? this.close_() : this.next).focus();
    else if (active === this.next && this.next.disabled) (this.prev.disabled ? this.close_() : this.prev).focus();
  }

  private drawPage(body: HTMLElement, page: BookPage): void {
    const world = this.world!;
    switch (page.kind) {
      case 'cover':
        return this.drawCover(body, world);
      case 'index':
        return this.drawIndex(body, world);
      case 'species':
        return page.side === 'left' ? this.drawSpeciesLeft(body, page.species) : this.drawSpeciesRight(body, world, page.species);
      case 'log':
        return this.drawLog(body, page);
      case 'blank':
        return;
    }
  }

  private drawCover(body: HTMLElement, world: World): void {
    const title = div('title');
    title.textContent = TITLE_ART.join('\n');
    title.setAttribute('role', 'img');
    title.setAttribute('aria-label', 'Bestiario');
    body.append(
      div('spacer'),
      title,
      div('center sub', 'de la pecera'),
      div('spacer'),
      div('center', `Mutaciones descubiertas: ${discoveryCount(world.bestiary)}/${TOTAL}`),
      div('spacer'),
      div('center muted', 'Pulsa ▶ para abrir'),
    );
  }

  private drawIndex(body: HTMLElement, world: World): void {
    body.append(div('heading', 'ÍNDICE'), div('spacer'));
    const row = (label: string, pageIdx: number, tail: string) => {
      const b = el('button', 'index-line');
      b.type = 'button';
      b.append(el('span', 'il-name', label), el('span', 'il-fill'), el('span', 'il-tail', tail), el('span', 'il-no', String(pageIdx + 1)));
      b.addEventListener('click', () => this.goTo(pageIdx));
      body.append(b);
    };
    for (const id of SPECIES_IDS) row(SPECIES[id].name, spreadIndexOf(this.pages, id), progressMarks(world, id));
    const logIdx = this.pages.findIndex((p) => p.kind === 'log');
    body.append(div('spacer'));
    row('Registro de raros', logIdx, '');
    body.append(div('spacer'), div('muted', '✦ mutación descubierta   · pendiente'));
  }

  private drawSpeciesLeft(body: HTMLElement, id: SpeciesId): void {
    const sp = SPECIES[id];
    const colors = portraitColors(id, 'none');
    const big = glyphBox([sp.sprites.adult], [sp.masks.adult], colors);
    big.classList.add('sprite-big');
    const stages = div('stages');
    for (const st of stageSprites(id)) {
      const cell = div('stage');
      cell.append(glyphBox([st.glyph.text], [st.glyph.mask], colors), div('stage-label muted', st.label));
      stages.append(cell);
    }
    body.append(
      div('heading', sp.name.toUpperCase()),
      div('spacer'),
      big,
      stages,
      div('spacer'),
      div('fact', `Vive ~${lifespanWeeks(id)} semanas`),
      div('fact', `Zona: ${zoneLabel(id)}`),
      div('spacer'),
      div('desc', DESCRIPTIONS[id]),
    );
  }

  private drawSpeciesRight(body: HTMLElement, world: World, id: SpeciesId): void {
    body.append(div('heading', 'MUTACIONES'), div('spacer'));
    for (const rare of RARES) {
      const block = div('mut');
      const found = isDiscovered(world.bestiary, id, rare);
      block.append(div('mut-title', RARE_TITLE[rare]));
      if (found) {
        block.append(
          smallGlyph(id, rare, true),
          div('mut-name', `${found.name} · ${formatDay(found.t)}`),
          div('muted', parentsText(found.parents)),
        );
      } else {
        block.append(div('pending', '[  ???  ]'));
      }
      body.append(block);
    }
    body.append(
      div('counts', `Nacidos aquí: ${world.bestiary.births[id] ?? 0} · Llegados de la tienda: ${world.bestiary.arrivals[id] ?? 0}`),
    );
  }

  private drawLog(body: HTMLElement, page: Extract<BookPage, { kind: 'log' }>): void {
    body.append(div('heading', 'REGISTRO DE RAROS'));
    if (page.total > 1) body.append(div('muted center', `${page.page} de ${page.total}`));
    body.append(div('spacer'));
    if (page.records.length === 0) {
      body.append(div('muted', 'Aún no ha nacido ningún pez raro'));
      return;
    }
    for (const r of page.records) body.append(this.logEntry(r));
  }

  private logEntry(r: RareRecord): HTMLElement {
    const e = div('log-entry');
    const colors = portraitColors(r.species, r.rare);
    const mark = el('span', 'log-mark', `✦ ${RARE_ADJ[r.rare]}`);
    mark.style.color = hslCss(colors.primary);
    const first = div('log-head');
    first.append(`${formatDay(r.t)}  ${r.name}  `, mark);
    e.append(first, div('muted', `${SPECIES[r.species].name} · ${parentsText(r.parents)}`));
    return e;
  }
}
