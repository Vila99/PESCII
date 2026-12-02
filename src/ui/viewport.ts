import { clampDims, type Dims } from '../sim/geometry';

export function dimsForViewport(innerWidth: number, innerHeight: number, fontPx = 14): Dims {
  return clampDims(innerWidth / (fontPx * 0.6), innerHeight / (fontPx * 1.2));
}

export interface ViewportLayout {
  dims: Dims;
  cellW: number;
  cellH: number;
  canvasCssW: number;
  canvasCssH: number;
  scrollable: boolean;
}

const NARROW_FONT_PX = 13;

/** Medidas de la pecera: en escritorio llena la ventana; en pantallas estrechas mantiene la letra legible y se desplaza. */
export function layoutForViewport(cssW: number, cssH: number, narrow: boolean): ViewportLayout {
  if (!narrow) {
    const dims = dimsForViewport(cssW, cssH);
    return { dims, cellW: cssW / dims.width, cellH: cssH / dims.height, canvasCssW: cssW, canvasCssH: cssH, scrollable: false };
  }
  const cellW = NARROW_FONT_PX * 0.6;
  const cellH = NARROW_FONT_PX * 1.2;
  const dims = clampDims(Math.floor(cssW / cellW), Math.floor(cssH / cellH));
  const canvasCssW = dims.width * cellW;
  return { dims, cellW, cellH, canvasCssW, canvasCssH: dims.height * cellH, scrollable: canvasCssW > cssW };
}
