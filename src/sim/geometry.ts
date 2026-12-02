export interface Dims {
  width: number;
  height: number;
}

/** Primera fila de agua (bajo la superficie ondulada de la fila 2). */
export const SURFACE_Y = 3;
export const WATER_LEFT = 1;
export const MIN_COLS = 80;
export const MAX_COLS = 240;
export const MIN_ROWS = 30;
export const MAX_ROWS = 70;
export const BASE_DIMS: Dims = { width: 120, height: 40 };

/** Última fila de agua: lo que reposa en el fondo está aquí. */
export function floorY(d: Dims): number {
  return d.height - 5;
}

export function waterRight(d: Dims): number {
  return d.width - 2;
}

export function waterArea(d: Dims): number {
  return (d.width - 2) * (floorY(d) - SURFACE_Y + 1);
}

export function clampDims(cols: number, rows: number): Dims {
  return {
    width: Math.max(MIN_COLS, Math.min(MAX_COLS, Math.floor(cols))),
    height: Math.max(MIN_ROWS, Math.min(MAX_ROWS, Math.floor(rows))),
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
