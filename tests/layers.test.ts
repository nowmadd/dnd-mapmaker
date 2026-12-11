import { beforeEach, describe, expect, it } from 'vitest';
import { newDoc, parseDoc, serializeDoc } from '../src/model/io';
import { deleteSelection, moveLayer, replaceDoc, rotateSelection, toggleLayerFlag, undo, useStore } from '../src/model/store';
import type { MapObject } from '../src/model/types';

const obj = (id: string): MapObject => ({ id, kind: 'pillar', x: 0.5, y: 0.5, w: 1, h: 1, rot: 0 });
const order = () => useStore.getState().doc.objects.map((o) => o.id);

beforeEach(() => {
  const d = newDoc();
  d.objects = [obj('a'), obj('b'), obj('c')]; // a = bottom, c = top
  replaceDoc(d);
});

describe('layers', () => {
  it('reorders layers and can undo it', () => {
    moveLayer('a', 2);
    expect(order()).toEqual(['b', 'c', 'a']);
    moveLayer('c', 0);
    expect(order()).toEqual(['c', 'b', 'a']);
    undo();
    expect(order()).toEqual(['b', 'c', 'a']);
  });

  it('locked layers ignore rotate and delete', () => {
    toggleLayerFlag('b', 'locked');
    useStore.setState({ selection: ['a', 'b'] });
    rotateSelection(90);
    const byId = Object.fromEntries(useStore.getState().doc.objects.map((o) => [o.id, o]));
    expect(byId.a.rot).toBe(90);
    expect(byId.b.rot).toBe(0);
    deleteSelection();
    expect(order()).toEqual(['b', 'c']);
  });

  it('saves hidden/locked in the map file', () => {
    toggleLayerFlag('a', 'hidden');
    toggleLayerFlag('c', 'locked');
    const back = parseDoc(JSON.parse(serializeDoc(useStore.getState().doc)));
    expect(back.objects.find((o) => o.id === 'a')?.hidden).toBe(true);
    expect(back.objects.find((o) => o.id === 'c')?.locked).toBe(true);
  });
});
