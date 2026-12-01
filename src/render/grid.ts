export class Grid {
  readonly chars: string[];
  readonly colors: string[];
  readonly glow: Uint8Array;

  constructor(readonly w: number, readonly h: number) {
    this.chars = new Array<string>(w * h).fill(' ');
    this.colors = new Array<string>(w * h).fill('');
    this.glow = new Uint8Array(w * h);
  }

  clear(): void {
    this.chars.fill(' ');
    this.colors.fill('');
    this.glow.fill(0);
  }

  /** Los espacios son transparentes; fuera de la rejilla se ignora. */
  put(x: number, y: number, ch: string, color: string, glow = false): void {
    if (ch === ' ') return;
    const cx = Math.round(x);
    const cy = Math.round(y);
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return;
    const i = cy * this.w + cx;
    this.chars[i] = ch;
    this.colors[i] = color;
    this.glow[i] = glow ? 1 : 0;
  }

  charAt(x: number, y: number): string {
    return this.chars[y * this.w + x];
  }
}
