import './ui/styles.css';
import { waterColor } from './render/color';
import { composeScene } from './render/compose';
import { Grid } from './render/grid';
import { Painter } from './render/painter';
import { startle } from './sim/behavior';
import { discoveryCount, discoveryText } from './sim/bestiary';
import { catchUp, type CatchupSummary } from './sim/catchup';
import { clean, feed } from './sim/feeding';
import { BASE_DIMS } from './sim/geometry';
import { resizeWorld } from './sim/resize';
import { Rng } from './sim/rng';
import { tickWorld } from './sim/tick';
import { daylight, isNight } from './sim/time';
import { createInitialWorld, type World } from './sim/world';
import { downloadText, exportFilename } from './storage/io';
import { CORRUPT_BACKUP_KEY, loadWorld, parseWorld, SAVE_KEY, saveWorld, serializeWorld } from './storage/save';
import { dryRun } from './storage/safeLoad';
import { createTabLock } from './storage/tabLock';
import { Book } from './ui/book';
import { bindControls, showToast, updateStatus } from './ui/controls';
import { showDialog } from './ui/dialog';
import { FishCard } from './ui/fishCard';
import { formatDuration, formatSummary, msUntilMidnight } from './ui/format';
import { bindInput } from './ui/input';
import { bindJournal, type JournalControl } from './ui/journal';
import { bindMenu, type MenuControl } from './ui/menu';
import { bindScrollView, type ScrollView } from './ui/scrollView';
import { layoutForViewport } from './ui/viewport';

const canvas = document.getElementById('tank') as HTMLCanvasElement;
const wrap = document.getElementById('tank-wrap') as HTMLElement;
const narrowQuery = window.matchMedia('(max-width: 700px)');
let scrollView: ScrollView;
let lastCanvasW = 0;
let grid = new Grid(BASE_DIMS.width, BASE_DIMS.height);
const painter = new Painter(canvas, grid);
const lock = createTabLock(localStorage, crypto.randomUUID(), () => Date.now());

let world: World;
let journal: JournalControl;
let menu: MenuControl;
let book: Book;
let rng: Rng;
let running = false;
let hasLock = false;
let lastFrame = 0;
let lastUi = 0;
let lastSave = 0;
let lastBeat = 0;

const card = new FishCard(() => world, () => persist(), painter);

function releaseHidden(onlyTarget?: number): void {
  for (const f of world.fish) {
    if (onlyTarget !== undefined ? f.hideTarget === onlyTarget : f.hidden || f.hideTarget !== null) {
      f.hidden = false;
      f.hideTarget = null;
      f.mode = 'wander';
      f.tx = f.x;
      f.ty = f.y;
    }
  }
}

/** En pantallas estrechas el contenedor empieza bajo la barra: se mide su altura real. */
function updateBarHeight(): void {
  const bar = document.querySelector('.bar');
  if (bar) document.documentElement.style.setProperty('--bar-h', `${bar.getBoundingClientRect().height}px`);
}

function viewLayout() {
  updateBarHeight();
  return layoutForViewport(wrap.clientWidth || innerWidth, wrap.clientHeight || innerHeight, narrowQuery.matches);
}

function viewDims() {
  return viewLayout().dims;
}

/** Adapta el mundo a la ventana y crea una rejilla que coincida con sus medidas. */
function fitToViewport(forceCenter = false): boolean {
  const layout = viewLayout();
  if (layout.scrollable) {
    canvas.style.width = `${layout.canvasCssW}px`;
    canvas.style.height = `${layout.canvasCssH}px`;
  } else {
    canvas.style.width = '';
    canvas.style.height = '';
  }
  const before = `${world.width}x${world.height}`;
  resizeWorld(world, layout.dims);
  const changed = before !== `${world.width}x${world.height}`;
  if (changed) releaseHidden();
  if (changed || grid.w !== world.width || grid.h !== world.height) {
    grid = new Grid(world.width, world.height);
    painter.setGrid(grid);
  }
  painter.resize();
  const w = layout.scrollable ? layout.canvasCssW : 0;
  if (forceCenter || w !== lastCanvasW) scrollView.center();
  else scrollView.update();
  lastCanvasW = w;
  return changed;
}

function persist(): void {
  if (!hasLock) return;
  world.rngState = rng.state;
  try {
    saveWorld(localStorage, world);
  } catch {
    showToast('No se pudo guardar la pecera en este navegador');
  }
}

function sceneLight(now: number): number {
  return world.lightOn && isNight(now) ? 0.8 : 0.25 + 0.75 * daylight(now);
}

function frame(ts: number): void {
  if (!running) return;
  requestAnimationFrame(frame);
  if (ts - lastFrame < 1000 / 31) return;
  const dt = Math.min(0.1, (ts - lastFrame) / 1000);
  lastFrame = ts;
  const now = Date.now();
  const found = discoveryCount(world.bestiary);
  const summary = tickWorld(world, dt, now, rng);
  announceDiscovery(found);
  if (summary) showSummary(summary);
  const light = sceneLight(now);
  composeScene(world, grid, { light, selectedId: card.selected });
  painter.draw(waterColor(light, world.dirt));
  card.position(painter);
  if (ts - lastUi > 500) {
    lastUi = ts;
    updateStatus(world, now);
    card.update();
    journal.refresh();
  }
  if (ts - lastBeat > 2000) {
    lastBeat = ts;
    if (!lock.heartbeat()) {
      lostLock();
      return;
    }
  }
  if (ts - lastSave > 10_000) {
    lastSave = ts;
    persist();
  }
}

function start(): void {
  if (running) return;
  running = true;
  lastFrame = lastSave = lastBeat = performance.now();
  requestAnimationFrame(frame);
}

function stop(): void {
  running = false;
}

function lostLock(): void {
  hasLock = false;
  card.show(null);
  book?.close();
  stop();
  showDialog(
    'La pecera está abierta en otra pestaña',
    [
      'Para no mezclar los guardados, solo una pestaña puede cuidar la pecera a la vez.',
      'Cierra esta pestaña, o recárgala cuando hayas cerrado la otra.',
    ],
    [],
    { modalLocked: true },
  );
}

function showSummary(summary: CatchupSummary): void {
  const lines = formatSummary(summary);
  if (lines.length) showDialog(lines[0], lines.slice(1));
}

function recoverCorrupt(raw: string, error: string): void {
  let kept = true;
  try {
    localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
  } catch {
    kept = false;
  }
  world = createInitialWorld(Date.now(), (Math.random() * 2 ** 32) >>> 0, viewDims());
  rng = new Rng(world.rngState);
  card.show(null);
  fitToViewport();
  showDialog(
    'No se pudo leer tu pecera',
    [
      `Motivo: ${error}`,
      kept
        ? 'Hemos empezado una pecera nueva y hemos guardado una copia del archivo dañado en este navegador. También puedes descargarlo.'
        : 'Hemos empezado una pecera nueva. Puedes descargar el guardado dañado por si quieres recuperarlo.',
    ],
    [{ label: 'Descargar guardado dañado', onClick: () => downloadText('pecera-danada.json', raw) }],
  );
}

/** Avisa si desde `before` ha aparecido una entrada nueva en el bestiario. */
function announceDiscovery(before: number): void {
  const list = world.bestiary.discoveries;
  if (list.length > before) book?.refresh();
  if (list.length > before) showToast(`¡Nueva entrada en el bestiario: ${discoveryText(list[list.length - 1])}!`);
}

function resume(): void {
  const found = discoveryCount(world.bestiary);
  showSummary(catchUp(world, Date.now(), rng));
  announceDiscovery(found);
  updateStatus(world, Date.now());
  journal.refresh();
}

function doFeed(x?: number): void {
  if (!hasLock) return;
  const now = Date.now();
  if (feed(world, now, rng, x)) {
    persist();
    updateStatus(world, now);
  } else {
    showToast(`Ya comieron hoy. Próxima comida en ${formatDuration(msUntilMidnight(now))}`);
  }
}

function welcomeFirstVisit(): void {
  showDialog('Tu nueva pecera', [
    'Viven aquí guppys, peces payaso, peces ángel, peces globo, gambas, caracoles y un pez espada.',
    'Dales de comer una vez al día: pulsa «Dar de comer» o haz clic en la superficie del agua.',
    'Haz clic en un pez para ver su ficha y ponerle nombre. Arrastra las construcciones y las plantas para moverlas.',
    'Abre el Diario arriba para ver lo que pasa, y el Bestiario para coleccionar los colores raros.',
    'En ⋯ tienes exportar, importar, pantalla completa y ayuda.',
    'Pulsa G o haz doble clic en el cristal para dar un golpecito.',
    'La pecera sigue viva aunque cierres la pestaña. ¡Vuelve mañana!',
  ]);
}

function boot(): void {
  const now = Date.now();
  const loaded = loadWorld(localStorage);
  let corrupt: { raw: string; error: string } | null = loaded.kind === 'corrupt' ? { raw: loaded.raw, error: loaded.error } : null;
  if (loaded.kind === 'ok') {
    const bad = dryRun(loaded.world);
    if (bad) corrupt = { raw: localStorage.getItem(SAVE_KEY) ?? '', error: bad };
  }
  world = loaded.kind === 'ok' && !corrupt ? loaded.world : createInitialWorld(now, (Math.random() * 2 ** 32) >>> 0, viewDims());
  rng = new Rng(world.rngState);
  scrollView = bindScrollView(
    wrap,
    document.getElementById('scroll-hints') as HTMLElement,
    document.getElementById('scroll-left') as HTMLButtonElement,
    document.getElementById('scroll-right') as HTMLButtonElement,
  );
  fitToViewport(true);
  let resizeTimer = 0;
  const refit = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (fitToViewport()) persist();
    }, 250);
  };
  window.addEventListener('resize', refit);
  const bar = document.querySelector('.bar');
  if (bar && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      updateBarHeight();
      refit();
    }).observe(bar);
  }

  bindControls({
    feed: () => doFeed(),
    clean: () => {
      if (hasLock && clean(world, Date.now())) {
        persist();
        showToast('¡Pecera limpia!');
      }
    },
    toggleLight: () => {
      if (!hasLock) return;
      world.lightOn = !world.lightOn;
      persist();
      updateStatus(world, Date.now());
    },
  });

  journal = bindJournal({
    getWorld: () => world,
    onOpen: () => {
      if (!hasLock) return;
      world.journalReadAt = Date.now();
      persist();
      updateStatus(world, Date.now());
    },
  });

  book = new Book({
    getWorld: () => world,
    hasLock: () => hasLock,
    persist,
    beforeOpen: () => {
      journal.close();
      menu.close();
    },
  });

  menu = bindMenu({
    exportWorld: () => {
      if (!hasLock) return;
      persist();
      downloadText(exportFilename(Date.now()), serializeWorld(world));
    },
    importFile: async (file) => {
      if (!hasLock) return;
      let text: string;
      try {
        text = await file.text();
      } catch {
        showToast('No se pudo importar: no se pudo leer el archivo');
        return;
      }
      const res = parseWorld(text);
      if (!res.ok) {
        showToast(`No se pudo importar: ${res.error}`);
        return;
      }
      const bad = dryRun(res.world);
      if (bad) {
        showToast(`No se pudo importar: ${bad}`);
        return;
      }
      showDialog('Importar pecera', ['Esto reemplazará tu pecera actual por la del archivo. ¿Seguro?'], [
        {
          label: 'Reemplazar',
          onClick: () => {
            if (!hasLock) return;
            world = res.world;
            rng = new Rng(world.rngState);
            card.show(null);
            fitToViewport();
            resume();
            persist();
            showToast('Pecera importada');
          },
        },
      ]);
    },
  });

  bindInput(canvas, painter, () => world, {
    selectFish: (id) => {
      if (hasLock) card.show(id);
    },
    feedAt: (x) => doFeed(x),
    tapGlass: () => {
      if (hasLock) startle(world, Date.now());
    },
    decorMoved: (id) => {
      if (!hasLock) return;
      releaseHidden(id);
      persist();
    },
    isBlocked: () => book.isOpen(),
    closePanels: () => {
      journal.close();
      menu.close();
    },
  }, wrap);

  if (!lock.tryAcquire()) {
    lostLock();
    return;
  }
  hasLock = true;

  if (corrupt) {
    recoverCorrupt(corrupt.raw, corrupt.error);
  } else if (loaded.kind === 'empty') {
    welcomeFirstVisit();
  } else {
    try {
      resume();
    } catch (e) {
      recoverCorrupt(localStorage.getItem(SAVE_KEY) ?? '', (e as Error).message || 'Error desconocido');
    }
  }
  persist();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (hasLock) persist();
      stop();
      return;
    }
    if (!hasLock) return;
    if (!lock.heartbeat()) {
      lostLock();
      return;
    }
    const stored = loadWorld(localStorage);
    if (stored.kind === 'ok' && !dryRun(stored.world)) {
      world = stored.world;
      rng = new Rng(world.rngState);
      fitToViewport();
      card.update();
      resume();
    } else if (stored.kind === 'ok' || stored.kind === 'corrupt') {
      recoverCorrupt(
        stored.kind === 'corrupt' ? stored.raw : localStorage.getItem(SAVE_KEY) ?? '',
        stored.kind === 'corrupt' ? stored.error : 'El guardado no se pudo simular',
      );
    } else {
      resume();
    }
    start();
  });
  window.addEventListener('pagehide', () => {
    if (running && hasLock) persist();
    if (hasLock) lock.release();
  });

  start();
}

boot();
