import { clampDims, type Dims } from '../sim/geometry';

export function dimsForViewport(innerWidth: number, innerHeight: number, fontPx = 14): Dims {
  return clampDims(innerWidth / (fontPx * 0.6), innerHeight / (fontPx * 1.2));
}
