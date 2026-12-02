import type { Grid } from './grid';

const FONT_STACK = '"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace';

export class Painter {
  private readonly ctx: CanvasRenderingContext2D;
  private cellW = 8;
  private cellH = 16;
  private fontPx = 12;

  constructor(private readonly canvas: HTMLCanvasElement, private grid: Grid) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D no disponible');
    this.ctx = ctx;
  }

  setGrid(grid: Grid): void {
    this.grid = grid;
    this.resize();
  }

  cellToClient(x: number, y: number): { left: number; top: number } {
    const r = this.canvas.getBoundingClientRect();
    return {
      left: r.left + ((x + 0.5) / this.grid.w) * r.width,
      top: r.top + ((y + 0.5) / this.grid.h) * r.height,
    };
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.floor(r.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(r.height * dpr));
    this.cellW = this.canvas.width / this.grid.w;
    this.cellH = this.canvas.height / this.grid.h;
    this.fontPx = Math.max(4, Math.floor(Math.min(this.cellW / 0.6, this.cellH)));
    this.ctx.font = `${this.fontPx}px ${FONT_STACK}`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
  }

  draw(background: string): void {
    const { ctx, grid } = this;
    ctx.shadowBlur = 0;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (let y = 0; y < grid.h; y++) {
      for (let x = 0; x < grid.w; x++) {
        const i = y * grid.w + x;
        const ch = grid.chars[i];
        if (ch === ' ') continue;
        ctx.fillStyle = grid.colors[i];
        if (grid.glow[i]) {
          ctx.shadowColor = grid.colors[i];
          ctx.shadowBlur = this.fontPx * 0.8;
        } else if (ctx.shadowBlur) {
          ctx.shadowBlur = 0;
        }
        ctx.fillText(ch, (x + 0.5) * this.cellW, (y + 0.55) * this.cellH);
      }
    }
  }

  cellFromClient(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - r.left) / r.width) * this.grid.w),
      y: Math.floor(((clientY - r.top) / r.height) * this.grid.h),
    };
  }
}
