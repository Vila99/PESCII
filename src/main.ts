import './ui/styles.css';
import { waterColor } from './render/color';
import { composeScene } from './render/compose';
import { Grid } from './render/grid';
import { Painter } from './render/painter';
import { startle } from './sim/behavior';
import { catchUp } from './sim/catchup';
import { clean, feed } from './sim/feeding';
import { GRID_H, GRID_W } from './sim/geometry';
import { Rng } from './sim/rng';
import { tickWorld } from './sim/tick';
import { daylight, isNight } from './sim/time';
import { createInitialWorld, type World } from './sim/world';
import { downloadText, exportFilename } from './storage/io';
import { CORRUPT_BACKUP_KEY, loadWorld, parseWorld, saveWorld, serializeWorld } from './storage/save';
import { createTabLock } from './storage/tabLock';
import { bindControls, showToast, updateStatus } from './ui/controls';
import { showDialog } from './ui/dialog';
import { FishCard } from './ui/fishCard';
import { formatDuration, formatSummary, msUntilMidnight } from './ui/format';
import { bindInput } from './ui/input';
import { renderJournal } from './ui/journal';

const canvas = document.getElementById('tank') as HTMLCanvasElement;
const journalEl = document.getElementById('journal') as HTMLElement;
const grid = new Grid(GRID_W, GRID_H);
const painter = new Painter(canvas, grid);
const lock = createTabLock(localStorage, crypto.randomUUID(), () => Date.now());

let world: World;
let rng: Rng;
let running = false;
let hasLock = false;
let lastFrame = 0;
let lastUi = 0;
let lastSave = 0;
let lastBeat = 0;

const card = new FishCard(() => world, () => persist());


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
  tickWorld(world, dt, now, rng);
  const light = sceneLight(now);
  composeScene(world, grid, { light, selectedId: card.selected });
  painter.draw(waterColor(light, world.dirt));
  if (ts - lastUi > 500) {
    lastUi = ts;
    updateStatus(world, now);
    card.update();
    renderJournal(journalEl, world.log);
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

function resume(): void {
  const lines = formatSummary(catchUp(world, Date.now(), rng));
  if (lines.length) showDialog(lines[0], lines.slice(1));
  updateStatus(world, Date.now());
  renderJournal(journalEl, world.log);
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
    'Haz clic en un pez para ver su ficha y ponerle nombre. Arrastra la decoración para moverla.',
    'Pulsa G o haz doble clic en el cristal para dar un golpecito.',
    'La pecera sigue viva aunque cierres la pestaña. ¡Vuelve mañana!',
  ]);
}

function boot(): void {
  const now = Date.now();
  const loaded = loadWorld(localStorage);
  world = loaded.kind === 'ok' ? loaded.world : createInitialWorld(now, (Math.random() * 2 ** 32) >>> 0);
  rng = new Rng(world.rngState);
  painter.resize();
  window.addEventListener('resize', () => painter.resize());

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
    exportWorld: () => {
      if (!hasLock) return;
      persist();
      downloadText(exportFilename(Date.now()), serializeWorld(world));
    },
    importFile: async (file) => {
      if (!hasLock) return;
      const res = parseWorld(await file.text());
      if (!res.ok) {
        showToast(`No se pudo importar: ${res.error}`);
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
    decorMoved: () => {
      if (!hasLock) return;
      for (const f of world.fish) {
        if (f.hidden || f.hideTarget !== null) {
          f.hidden = false;
          f.hideTarget = null;
          f.mode = 'wander';
          f.tx = f.x;
          f.ty = f.y;
        }
      }
      persist();
    },
  });

  if (!lock.tryAcquire()) {
    lostLock();
    return;
  }
  hasLock = true;

  if (loaded.kind === 'corrupt') {
    let kept = true;
    try {
      localStorage.setItem(CORRUPT_BACKUP_KEY, loaded.raw);
    } catch {
      kept = false;
    }
    showDialog(
      'No se pudo leer tu pecera',
      [
        `Motivo: ${loaded.error}`,
        kept
          ? 'Hemos empezado una pecera nueva y hemos guardado una copia del archivo dañado en este navegador. También puedes descargarlo.'
          : 'Hemos empezado una pecera nueva. Puedes descargar el guardado dañado por si quieres recuperarlo.',
      ],
      [{ label: 'Descargar guardado dañado', onClick: () => downloadText('pecera-danada.json', loaded.raw) }],
    );
  } else if (loaded.kind === 'empty') {
    welcomeFirstVisit();
  } else {
    resume();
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
    resume();
    start();
  });
  window.addEventListener('pagehide', () => {
    if (running && hasLock) persist();
    if (hasLock) lock.release();
  });

  start();
}

boot();
