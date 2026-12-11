import type { Terrain } from '../model/types';
import { cellRng } from './rng';

export const TERRAIN_DETAIL: Record<Terrain, string> = {
  floor: '#000000',
  grass: '#7f9f58',
  dirt: '#ad8f5e',
  water: '#5f97bf',
  stone: '#9c978f',
  wood: '#a77c4f',
  snow: '#9fb6c8',
  ice: '#7fadc6',
};

/** How many details to draw for an expected average count `n` (e.g. 0.75 → 1 three times in four). */
const count = (r: () => number, n: number) => Math.floor(n) + (r() < n % 1 ? 1 : 0);

/**
 * Hand-drawn texture for one cell (cell coords x,y; `size` = cell size in grid units), drawn in
 * grid units with the same density per square whatever the cell size.
 * Detail strokes for one terrain type are batched into the current path by the caller.
 */
export function addTerrainDetail(ctx: CanvasRenderingContext2D, t: Terrain, x: number, y: number, size = 1) {
  const r = cellRng(x, y, 7);
  const x0 = x * size;
  const y0 = y * size;
  const area = size * size;
  const inCell = (pad: number) => ({ px: x0 + pad + r() * (size - 2 * pad), py: y0 + pad + r() * (size - 2 * pad) });
  switch (t) {
    case 'grass': {
      for (let i = count(r, 3 * area); i > 0; i--) {
        const { px: cx, py } = inCell(0.08);
        const cy = py + 0.06;
        ctx.moveTo(cx - 0.07, cy - 0.1);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + 0.02, cy - 0.13);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 0.08, cy - 0.09);
      }
      break;
    }
    case 'dirt': {
      for (let i = count(r, 5 * area); i > 0; i--) {
        const { px: cx, py: cy } = inCell(0.05);
        const rad = 0.015 + r() * 0.025;
        ctx.moveTo(cx + rad, cy);
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      }
      break;
    }
    case 'water': {
      for (let i = count(r, 2 * area); i > 0; i--) {
        const { px: cx, py: cy } = inCell(Math.min(0.15, size / 3));
        ctx.moveTo(cx - 0.15, cy);
        ctx.quadraticCurveTo(cx - 0.075, cy - 0.07, cx, cy);
        ctx.quadraticCurveTo(cx + 0.075, cy + 0.07, cx + 0.15, cy);
      }
      break;
    }
    case 'stone': {
      // One irregular cobble per half square.
      const i = 0.04 + r() * 0.03;
      const j = 0.04 + r() * 0.03;
      ctx.roundRect(x0 + i, y0 + j, Math.max(0.05, size - i - 0.05), Math.max(0.05, size - j - 0.05), 0.07);
      break;
    }
    case 'wood': {
      // Planks are a third of a square wide, lined up across cells.
      const third = 1 / 3;
      for (let k = Math.ceil(y0 / third - 1e-9); k * third < y0 + size - 1e-9; k++) {
        const py = k * third;
        ctx.moveTo(x0, py);
        ctx.lineTo(x0 + size, py);
        if (r() < size) {
          const jx = x0 + 0.05 + r() * (size - 0.1);
          ctx.moveTo(jx, py);
          ctx.lineTo(jx, Math.min(py + third, y0 + size));
        }
      }
      break;
    }
    case 'snow': {
      // Soft drift lines.
      for (let i = count(r, 1.5 * area); i > 0; i--) {
        const { px: cx, py: cy } = inCell(Math.min(0.15, size / 3));
        const k = 0.1 + r() * 0.08;
        ctx.moveTo(cx - k, cy + 0.02);
        ctx.quadraticCurveTo(cx, cy - 0.06, cx + k, cy + 0.02);
      }
      break;
    }
    case 'ice': {
      // Thin straight cracks.
      for (let i = count(r, 0.8 * area); i > 0; i--) {
        const { px: cx, py: cy } = inCell(0.05);
        const a = r() * Math.PI;
        const k = 0.1 + r() * 0.12;
        ctx.moveTo(cx - Math.cos(a) * k, cy - Math.sin(a) * k);
        ctx.lineTo(cx + Math.cos(a) * k * 0.3, cy + Math.sin(a) * k * 0.3);
        ctx.lineTo(cx + Math.cos(a + 0.5) * k, cy + Math.sin(a + 0.5) * k);
      }
      break;
    }
    case 'floor':
      break;
  }
}

export function terrainDetailWidth(t: Terrain): number {
  return t === 'dirt' || t === 'wood' || t === 'ice' ? 0.02 : 0.025;
}
