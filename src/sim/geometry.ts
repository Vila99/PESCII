export const GRID_W = 120;
export const GRID_H = 40;
/** Primera fila de agua (bajo la superficie ondulada de la fila 2). */
export const SURFACE_Y = 3;
/** Última fila de agua: lo que reposa en el fondo está aquí. */
export const FLOOR_Y = 35;
export const WATER_LEFT = 1;
export const WATER_RIGHT = GRID_W - 2;

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
