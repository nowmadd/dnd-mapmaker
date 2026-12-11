import { CELL, EDGE_KINDS, type MapDoc, type MapObject, type Terrain } from './types';

export const cellKey = (x: number, y: number) => `${x},${y}`;

export function parseKey(k: string): [number, number] {
  const i = k.indexOf(',');
  return [Number(k.slice(0, i)), Number(k.slice(i + 1))];
}

export interface Pt {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** World point -> object's local frame (origin at centre, unrotated). */
export function toLocal(o: MapObject, p: Pt): Pt {
  const a = -rad(o.rot);
  const dx = p.x - o.x;
  const dy = p.y - o.y;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}

/** Object local point -> world. */
export function toWorld(o: MapObject, p: Pt): Pt {
  const a = rad(o.rot);
  return {
    x: o.x + p.x * Math.cos(a) - p.y * Math.sin(a),
    y: o.y + p.x * Math.sin(a) + p.y * Math.cos(a),
  };
}

export function corners(o: MapObject): Pt[] {
  const hw = o.w / 2;
  const hh = o.h / 2;
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ].map((p) => toWorld(o, p));
}

export function objectAABB(o: MapObject): Rect {
  const c = corners(o);
  const xs = c.map((p) => p.x);
  const ys = c.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function hitObject(o: MapObject, p: Pt, pad = 0): boolean {
  const l = toLocal(o, p);
  // Thin wall stamps get a slightly bigger hit area.
  const hh = Math.max(o.h / 2, 0.3);
  return Math.abs(l.x) <= o.w / 2 + pad && Math.abs(l.y) <= hh + pad;
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function normRect(x1: number, y1: number, x2: number, y2: number): Rect {
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

/** Bounding box of everything drawn, in grid units (integers), incl. a hatching margin. */
export function mapBounds(doc: MapDoc, margin = 1): Rect | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of Object.keys(doc.cells)) {
    const [cx, cy] = parseKey(k);
    const x = cx * CELL;
    const y = cy * CELL;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + CELL);
    y1 = Math.max(y1, y + CELL);
  }
  for (const o of doc.objects) {
    const r = objectAABB(o);
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  }
  if (!Number.isFinite(x0)) return null;
  x0 = Math.floor(x0) - margin;
  y0 = Math.floor(y0) - margin;
  x1 = Math.ceil(x1) + margin;
  y1 = Math.ceil(y1) + margin;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const snapTo = (v: number, step: number) => Math.round(v / step) * step;

/**
 * Snap an object's centre to the grid.
 * - Doors snap onto the nearest cell edge and turn to follow it.
 * - Other objects snap so their edges line up with grid lines (assets on half squares).
 */
export function snapObject(
  o: MapObject,
  p: Pt,
  free = false,
  cells?: Record<string, Terrain>,
): Pick<MapObject, 'x' | 'y' | 'rot'> {
  if (free) return { x: p.x, y: p.y, rot: o.rot };

  if (EDGE_KINDS.has(o.kind)) {
    const odd = Math.round(o.w) % 2 === 1;
    const along = (v: number) => (odd ? Math.floor(v) + 0.5 : Math.round(v));
    // Is the half-square cell containing world point (wx, wy) dungeon floor?
    const floorAt = (wx: number, wy: number) => cells?.[cellKey(Math.floor(wx / CELL), Math.floor(wy / CELL))] === 'floor';
    // The 4 cell edges around the pointer; prefer one that is an actual wall.
    const cands: { x: number; y: number; rot: number; d: number; wall: boolean }[] = [];
    for (const ly of [Math.floor(p.y), Math.floor(p.y) + 1]) {
      const x = along(p.x);
      cands.push({ x, y: ly, rot: 0, d: Math.abs(p.y - ly), wall: floorAt(x - 0.01, ly - 0.25) !== floorAt(x - 0.01, ly + 0.25) });
    }
    for (const lx of [Math.floor(p.x), Math.floor(p.x) + 1]) {
      const y = along(p.y);
      cands.push({ x: lx, y, rot: 90, d: Math.abs(p.x - lx), wall: floorAt(lx - 0.25, y - 0.01) !== floorAt(lx + 0.25, y - 0.01) });
    }
    cands.sort((a, b) => a.d - b.d);
    const best = cands.find((c) => c.wall && c.d <= 0.75) ?? cands[0];
    return { x: best.x, y: best.y, rot: best.rot };
  }

  const step = o.kind === 'asset' ? 0.5 : 1;
  const quarter = ((Math.round(o.rot) % 360) + 360) % 360;
  if (quarter % 90 !== 0) return { x: snapTo(p.x, 0.5), y: snapTo(p.y, 0.5), rot: o.rot };
  const sideways = quarter % 180 === 90;
  const ew = sideways ? o.h : o.w;
  const eh = sideways ? o.w : o.h;
  return {
    x: snapTo(p.x - ew / 2, step) + ew / 2,
    y: snapTo(p.y - eh / 2, step) + eh / 2,
    rot: o.rot,
  };
}

/** Half-square cells (as cell coords) covering a world rectangle. */
export function rectCells(r: Rect): Pt[] {
  const out: Pt[] = [];
  const x0 = Math.round(r.x / CELL);
  const y0 = Math.round(r.y / CELL);
  const x1 = Math.round((r.x + r.w) / CELL);
  const y1 = Math.round((r.y + r.h) / CELL);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out.push({ x, y });
  return out;
}

/**
 * The square a brush of `size` squares covers at world point p. Sizes of 1 or more line up
 * with the 1-inch grid; ½ paints the single half square under the pointer.
 */
export function brushRect(p: Pt, size: number): Rect {
  if (size < 1) return { x: Math.floor(p.x / CELL) * CELL, y: Math.floor(p.y / CELL) * CELL, w: CELL, h: CELL };
  const start = -Math.floor((size - 1) / 2);
  return { x: Math.floor(p.x) + start, y: Math.floor(p.y) + start, w: size, h: size };
}

/** Cells painted by dragging a brush from `from` to `to` (world points), without gaps. */
export function strokeCells(from: Pt, to: Pt, size: number): Pt[] {
  const seen = new Set<string>();
  const out: Pt[] = [];
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(dist / (CELL / 2)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    for (const c of rectCells(brushRect({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, size))) {
      const k = cellKey(c.x, c.y);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(c);
      }
    }
  }
  return out;
}

export type Handle = 'nw' | 'ne' | 'se' | 'sw' | 'rotate';

/** Handle positions in world units; sizes in screen px are converted with cellPx. */
export function handlePositions(o: MapObject, cellPx: number): Record<Handle, Pt> {
  const hw = o.w / 2;
  const hh = o.h / 2;
  const rotOffset = 24 / cellPx;
  return {
    nw: toWorld(o, { x: -hw, y: -hh }),
    ne: toWorld(o, { x: hw, y: -hh }),
    se: toWorld(o, { x: hw, y: hh }),
    sw: toWorld(o, { x: -hw, y: hh }),
    rotate: toWorld(o, { x: 0, y: -hh - rotOffset }),
  };
}
