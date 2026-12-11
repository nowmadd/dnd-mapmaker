import { cellKey, parseKey } from '../model/geometry';
import type { Terrain } from '../model/types';

export interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function mergeRuns(lines: Map<number, number[]>, horizontal: boolean, out: Seg[]) {
  for (const [line, starts] of lines) {
    starts.sort((a, b) => a - b);
    let runStart = starts[0];
    let prev = starts[0];
    for (let i = 1; i <= starts.length; i++) {
      const s = starts[i];
      if (s === prev + 1) {
        prev = s;
        continue;
      }
      out.push(
        horizontal
          ? { x1: runStart, y1: line, x2: prev + 1, y2: line }
          : { x1: line, y1: runStart, x2: line, y2: prev + 1 },
      );
      runStart = s;
      prev = s;
    }
  }
}

/**
 * Edges between cells matching `inside` and cells that don't, merged into the
 * longest straight runs (so corners join cleanly when stroked).
 */
export function boundarySegments(
  cells: Record<string, Terrain>,
  inside: (t: Terrain | undefined) => boolean,
): Seg[] {
  const h = new Map<number, number[]>();
  const v = new Map<number, number[]>();
  const push = (m: Map<number, number[]>, line: number, start: number) => {
    const arr = m.get(line);
    if (arr) arr.push(start);
    else m.set(line, [start]);
  };
  for (const k of Object.keys(cells)) {
    if (!inside(cells[k])) continue;
    const [x, y] = parseKey(k);
    if (!inside(cells[cellKey(x, y - 1)])) push(h, y, x);
    if (!inside(cells[cellKey(x, y + 1)])) push(h, y + 1, x);
    if (!inside(cells[cellKey(x - 1, y)])) push(v, x, y);
    if (!inside(cells[cellKey(x + 1, y)])) push(v, x + 1, y);
  }
  const out: Seg[] = [];
  mergeRuns(h, true, out);
  mergeRuns(v, false, out);
  return out;
}

/** Empty cells touching (incl. diagonally) a dungeon floor cell. */
export function hatchCells(cells: Record<string, Terrain>, radius = 1): [number, number][] {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (const k of Object.keys(cells)) {
    if (cells[k] !== 'floor') continue;
    const [x, y] = parseKey(k);
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) {
        const nk = cellKey(x + dx, y + dy);
        if (cells[nk] !== undefined || seen.has(nk)) continue;
        seen.add(nk);
        out.push([x + dx, y + dy]);
      }
  }
  return out;
}
