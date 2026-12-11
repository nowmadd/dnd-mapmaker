import { describe, expect, it } from 'vitest';
import { boundarySegments, hatchCells } from '../src/render/walls';
import type { Terrain } from '../src/model/types';

const room = (x0: number, y0: number, w: number, h: number, t: Terrain = 'floor') => {
  const cells: Record<string, Terrain> = {};
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) cells[`${x},${y}`] = t;
  return cells;
};
const isFloor = (t?: Terrain) => t === 'floor';

describe('boundarySegments', () => {
  it('merges a rectangular room into 4 walls', () => {
    const segs = boundarySegments(room(0, 0, 3, 2), isFloor);
    expect(segs).toHaveLength(4);
    expect(segs).toEqual(
      expect.arrayContaining([
        { x1: 0, y1: 0, x2: 3, y2: 0 },
        { x1: 0, y1: 2, x2: 3, y2: 2 },
        { x1: 0, y1: 0, x2: 0, y2: 2 },
        { x1: 3, y1: 0, x2: 3, y2: 2 },
      ]),
    );
  });

  it('puts no wall between two touching rooms', () => {
    const cells = { ...room(0, 0, 2, 2), ...room(2, 0, 2, 2) };
    const segs = boundarySegments(cells, isFloor);
    expect(segs.some((s) => s.x1 === 2 && s.x2 === 2)).toBe(false);
    expect(segs).toHaveLength(4);
  });

  it('walls floor off from outdoor terrain', () => {
    const cells = { ...room(0, 0, 1, 1), ...room(1, 0, 1, 1, 'grass') };
    const segs = boundarySegments(cells, isFloor);
    expect(segs).toContainEqual({ x1: 1, y1: 0, x2: 1, y2: 1 });
  });

  it('splits walls around a gap', () => {
    // U-shape: bottom row of 3, two arms of height 2
    const cells = { ...room(0, 0, 1, 3), ...room(2, 0, 1, 3), ...room(1, 2, 1, 1) };
    const top = boundarySegments(cells, isFloor).filter((s) => s.y1 === 0 && s.y2 === 0);
    expect(top).toHaveLength(2);
  });
});

describe('hatchCells', () => {
  it('surrounds a single floor cell with 8 hatch cells', () => {
    expect(hatchCells(room(0, 0, 1, 1))).toHaveLength(8);
  });
  it('does not hatch over painted terrain', () => {
    const cells = { ...room(0, 0, 1, 1), ...room(1, 0, 1, 1, 'grass') };
    expect(hatchCells(cells).some(([x, y]) => x === 1 && y === 0)).toBe(false);
  });
});
