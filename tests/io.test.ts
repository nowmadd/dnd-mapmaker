import { describe, expect, it } from 'vitest';
import { newDoc, parseDoc, serializeDoc } from '../src/model/io';

describe('parseDoc', () => {
  it('round-trips a document', () => {
    const d = newDoc('Crypt');
    d.cells['0,0'] = 'floor';
    d.cells['-2,5'] = 'grass';
    d.objects.push({ id: 'a', kind: 'door', x: 0.5, y: 0, w: 1, h: 0.5, rot: 0 });
    d.objects.push({ id: 'b', kind: 'asset', x: 3, y: 3, w: 2, h: 2, rot: 45, flipX: true, url: 'https://res.cloudinary.com/x/y.png', publicId: 'dnd-map-assets/y', name: 'Tree' });
    d.style.gridOpacity = 0.8;
    expect(parseDoc(JSON.parse(serializeDoc(d)))).toEqual(d);
  });

  it('rejects things that are not maps', () => {
    expect(() => parseDoc(null)).toThrow();
    expect(() => parseDoc({ version: 3, cells: {}, objects: [] })).toThrow();
    expect(() => parseDoc({ version: 1, objects: [] })).toThrow();
  });

  it('drops invalid cells and objects', () => {
    const d = parseDoc({
      version: 1,
      name: 'x',
      cells: { '0,0': 'floor', '1,1': 'lava', 'bad': 'floor' },
      objects: [
        { id: '1', kind: 'nuke', x: 0, y: 0, w: 1, h: 1, rot: 0 },
        { id: '2', kind: 'asset', x: 0, y: 0, w: 1, h: 1, rot: 0, url: 'javascript:alert(1)' },
        { id: '3', kind: 'pillar', x: 'a', y: 0, w: 1, h: 1, rot: 0 },
        { id: '4', kind: 'pillar', x: 1.5, y: 1.5, w: 1, h: 1, rot: 0 },
      ],
      style: { gridOpacity: 7 },
    });
    // Version 1 whole square "0,0" becomes 2×2 half-square cells.
    expect(Object.keys(d.cells).sort()).toEqual(['0,0', '0,1', '1,0', '1,1']);
    expect(d.objects.map((o) => o.id)).toEqual(['4']);
    expect(d.style.gridOpacity).toBe(1);
  });
});

describe('built-in nature elements', () => {
  it('keeps trees, rocks and buildings when a map is opened', () => {
    const kinds = ['tree', 'pine', 'rock', 'house', 'well', 'campfire'] as const;
    const d = parseDoc({
      version: 1,
      name: 'x',
      cells: {},
      objects: kinds.map((kind, i) => ({ id: String(i), kind, x: i, y: 0, w: 1, h: 1, rot: 0 })),
    });
    expect(d.objects.map((o) => o.kind)).toEqual([...kinds]);
  });
});

describe('half-square cells', () => {
  it('converts a version 1 map: each square becomes 2×2 half squares', () => {
    const d = parseDoc({ version: 1, name: 'old', cells: { '-1,2': 'grass' }, objects: [] });
    expect(d.version).toBe(2);
    expect(d.cells).toEqual({ '-2,4': 'grass', '-1,4': 'grass', '-2,5': 'grass', '-1,5': 'grass' });
  });
  it('keeps version 2 cells as they are', () => {
    const d = parseDoc({ version: 2, name: 'new', cells: { '3,3': 'water' }, objects: [] });
    expect(d.cells).toEqual({ '3,3': 'water' });
  });
});

describe('half grid', () => {
  it('defaults to off for older maps and is clamped', () => {
    expect(parseDoc({ version: 2, name: 'x', cells: {}, objects: [] }).style.halfGridOpacity).toBe(0);
    expect(parseDoc({ version: 2, name: 'x', cells: {}, objects: [], style: { halfGridOpacity: 3 } }).style.halfGridOpacity).toBe(1);
    expect(parseDoc({ version: 2, name: 'x', cells: {}, objects: [], style: { halfGridOpacity: 0.4 } }).style.halfGridOpacity).toBe(0.4);
  });
});
