import { describe, expect, it } from 'vitest';
import { brushRect, rectCells, snapObject, strokeCells } from '../src/model/geometry';
import type { MapObject, Terrain } from '../src/model/types';

const door: MapObject = { id: 'd', kind: 'door', x: 0, y: 0, w: 1, h: 0.5, rot: 0 };
const cells: Record<string, Terrain> = {};
// A 4×4-square room = 8×8 half-square cells.
for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) cells[`${x},${y}`] = 'floor';

describe('snapObject', () => {
  it('puts a door on the nearest wall, even if an inner grid line is closer', () => {
    // Pointer just inside the room near the top wall (y=0) but nearer to x=1 grid line.
    expect(snapObject(door, { x: 1.1, y: 0.4 }, false, cells)).toEqual({ x: 1.5, y: 0, rot: 0 });
    // Near the left wall
    expect(snapObject(door, { x: 0.3, y: 2.2 }, false, cells)).toEqual({ x: 0, y: 2.5, rot: 90 });
  });

  it('falls back to the nearest edge without walls nearby', () => {
    expect(snapObject(door, { x: 1.9, y: 1.6 }, false, cells)).toEqual({ x: 2, y: 1.5, rot: 90 });
  });

  it('aligns objects with the grid and keeps free placement with Alt', () => {
    const stairs: MapObject = { id: 's', kind: 'stairs', x: 0, y: 0, w: 1, h: 2, rot: 0 };
    expect(snapObject(stairs, { x: 2.3, y: 2.2 })).toEqual({ x: 2.5, y: 2, rot: 0 });
    expect(snapObject({ ...stairs, rot: 90 }, { x: 2.3, y: 2.2 })).toEqual({ x: 2, y: 2.5, rot: 90 });
    expect(snapObject(stairs, { x: 2.3, y: 2.2 }, true)).toEqual({ x: 2.3, y: 2.2, rot: 0 });
  });
});

describe('brush', () => {
  it('½ brush covers exactly one half-square cell', () => {
    expect(brushRect({ x: 1.7, y: 0.2 }, 0.5)).toEqual({ x: 1.5, y: 0, w: 0.5, h: 0.5 });
    expect(rectCells(brushRect({ x: 1.7, y: 0.2 }, 0.5))).toEqual([{ x: 3, y: 0 }]);
  });
  it('whole-square brushes line up with the 1-inch grid', () => {
    expect(brushRect({ x: 1.7, y: 0.2 }, 1)).toEqual({ x: 1, y: 0, w: 1, h: 1 });
    expect(rectCells(brushRect({ x: 1.7, y: 0.2 }, 1))).toHaveLength(4);
    expect(brushRect({ x: 1.7, y: 0.2 }, 3)).toEqual({ x: 0, y: -1, w: 3, h: 3 });
  });
  it('a fast stroke leaves no gaps', () => {
    const cells = strokeCells({ x: 0.1, y: 0.1 }, { x: 3.9, y: 0.1 }, 0.5);
    expect(cells.map((c) => c.x)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});
