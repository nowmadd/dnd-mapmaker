import { create } from 'zustand';
import { cellKey, mapBounds, type Pt } from './geometry';
import { loadAutosave, newDoc, newId, writeAutosave } from './io';
import type { MapDoc, MapObject, ObjectTemplate, Terrain } from './types';
import { centredFrame, PAPERS, type Orientation, type PaperId } from '../export/paper';

/** Editor overlay showing where printed pages fall (1 inch per square). paper null = off. */
export interface PageGuide {
  paper: PaperId | null;
  orientation: Orientation;
  /** Full-sheet pages: no margins, so squares run off the paper edge. */
  borderless: boolean;
}

const GUIDE_KEY = 'dnd-map-creator:page-guide';

function loadGuide(): PageGuide {
  try {
    const g = JSON.parse(localStorage.getItem(GUIDE_KEY) || '{}');
    return {
      paper: g.paper in PAPERS ? g.paper : null,
      orientation: ['auto', 'portrait', 'landscape'].includes(g.orientation) ? g.orientation : 'auto',
      borderless: g.borderless === true,
    };
  } catch {
    return { paper: null, orientation: 'auto', borderless: false };
  }
}

export type Tool = 'select' | 'pan' | 'room' | 'brush' | 'erase' | 'place' | 'pages';

export interface View {
  panX: number; // screen px offset of world origin
  panY: number;
  zoom: number; // screen px per grid square
}

/** A drag that started in the element panel. */
export interface PanelDrag {
  template: ObjectTemplate;
  clientX: number;
  clientY: number;
}

interface State {
  doc: MapDoc;
  past: MapDoc[];
  future: MapDoc[];
  selection: string[];
  tool: Tool;
  terrain: Terrain;
  brushSize: number;
  /** Template being placed by clicking (tool === 'place'). */
  placing: ObjectTemplate | null;
  panelDrag: PanelDrag | null;
  view: View;
  pageGuide: PageGuide;
}

const HISTORY_LIMIT = 100;

export const useStore = create<State>()(() => ({
  doc: loadAutosave() ?? newDoc(),
  past: [],
  future: [],
  selection: [],
  tool: 'room',
  terrain: 'floor',
  brushSize: 1,
  placing: null,
  panelDrag: null,
  view: { panX: 0, panY: 0, zoom: 40 },
  pageGuide: loadGuide(),
}));

const get = useStore.getState;
const set = useStore.setState;

// ---------- history ----------

/** Change the document and record an undo step. */
export function apply(recipe: (d: MapDoc) => MapDoc) {
  const { doc, past } = get();
  const next = recipe(doc);
  if (next === doc) return;
  set({ doc: next, past: [...past, doc].slice(-HISTORY_LIMIT), future: [] });
}

let gestureStart: MapDoc | null = null;

/** Start a drag-style change: live updates, one undo step at the end. */
export function beginGesture() {
  gestureStart = get().doc;
}

export function applyLive(recipe: (d: MapDoc) => MapDoc) {
  const { doc } = get();
  const next = recipe(doc);
  if (next !== doc) set({ doc: next });
}

export function endGesture() {
  const start = gestureStart;
  gestureStart = null;
  if (!start) return;
  const { doc, past } = get();
  if (doc !== start) set({ past: [...past, start].slice(-HISTORY_LIMIT), future: [] });
}

export function undo() {
  const { past, doc, future, selection } = get();
  if (!past.length) return;
  const prev = past[past.length - 1];
  set({ doc: prev, past: past.slice(0, -1), future: [doc, ...future], selection: keepExisting(prev, selection) });
}

export function redo() {
  const { past, doc, future, selection } = get();
  if (!future.length) return;
  const next = future[0];
  set({ doc: next, past: [...past, doc], future: future.slice(1), selection: keepExisting(next, selection) });
}

function keepExisting(doc: MapDoc, ids: string[]) {
  const have = new Set(doc.objects.map((o) => o.id));
  return ids.filter((id) => have.has(id));
}

export function replaceDoc(doc: MapDoc) {
  set({ doc, past: [], future: [], selection: [] });
}

// ---------- document operations (pure helpers) ----------

export function paintCells(doc: MapDoc, pts: Pt[], terrain: Terrain | null): MapDoc {
  let cells: Record<string, Terrain> | null = null;
  for (const p of pts) {
    const k = cellKey(p.x, p.y);
    const cur = doc.cells[k];
    if (terrain ? cur === terrain : cur === undefined) continue;
    cells ??= { ...doc.cells };
    if (terrain) cells[k] = terrain;
    else delete cells[k];
  }
  return cells ? { ...doc, cells } : doc;
}

export function updateObjects(doc: MapDoc, ids: Set<string>, fn: (o: MapObject) => MapObject): MapDoc {
  let changed = false;
  const objects = doc.objects.map((o) => {
    if (!ids.has(o.id)) return o;
    const n = fn(o);
    if (n !== o) changed = true;
    return n;
  });
  return changed ? { ...doc, objects } : doc;
}

export function objectFromTemplate(t: ObjectTemplate, x: number, y: number, rot = 0): MapObject {
  return {
    id: newId(),
    kind: t.kind,
    x,
    y,
    w: t.w,
    h: t.h,
    rot,
    publicId: t.publicId,
    url: t.url,
    name: t.name,
  };
}

// ---------- selection actions ----------

export function addObject(o: MapObject) {
  apply((d) => ({ ...d, objects: [...d.objects, o] }));
  set({ selection: [o.id] });
}

/** Selected ids that aren't locked (locked layers ignore move/rotate/flip/delete). */
function editableSelection() {
  const sel = new Set(get().selection);
  return new Set(get().doc.objects.filter((o) => sel.has(o.id) && !o.locked).map((o) => o.id));
}

export function deleteSelection() {
  const ids = editableSelection();
  if (!ids.size) return;
  apply((d) => ({ ...d, objects: d.objects.filter((o) => !ids.has(o.id)) }));
  set({ selection: get().selection.filter((id) => !ids.has(id)) });
}

export function rotateSelection(deg = 90) {
  const ids = editableSelection();
  apply((d) => updateObjects(d, ids, (o) => ({ ...o, rot: (((o.rot + deg) % 360) + 360) % 360 })));
}

export function flipSelection() {
  const ids = editableSelection();
  apply((d) => updateObjects(d, ids, (o) => ({ ...o, flipX: !o.flipX || undefined })));
}

export function duplicateSelection() {
  const ids = new Set(get().selection);
  if (!ids.size) return;
  const copies = get()
    .doc.objects.filter((o) => ids.has(o.id))
    .map((o) => ({ ...o, id: newId(), x: o.x + 1, y: o.y + 1, locked: undefined }));
  apply((d) => ({ ...d, objects: [...d.objects, ...copies] }));
  set({ selection: copies.map((c) => c.id) });
}

export function reorderSelection(where: 'front' | 'back') {
  const ids = new Set(get().selection);
  if (!ids.size) return;
  apply((d) => {
    const sel = d.objects.filter((o) => ids.has(o.id));
    const rest = d.objects.filter((o) => !ids.has(o.id));
    return { ...d, objects: where === 'front' ? [...rest, ...sel] : [...sel, ...rest] };
  });
}

// ---------- layers ----------

export function updateObject(id: string, patch: Partial<MapObject>) {
  apply((d) => updateObjects(d, new Set([id]), (o) => ({ ...o, ...patch })));
}

export function toggleLayerFlag(id: string, flag: 'hidden' | 'locked') {
  apply((d) => updateObjects(d, new Set([id]), (o) => ({ ...o, [flag]: !o[flag] || undefined })));
  // Hidden or locked layers can't be edited on the map, so drop them from the selection.
  const o = get().doc.objects.find((x) => x.id === id);
  if (o?.hidden) set({ selection: get().selection.filter((s) => s !== id) });
}

/** Move a layer to a new position in the draw order (0 = bottom). */
export function moveLayer(id: string, toIndex: number) {
  apply((d) => {
    const from = d.objects.findIndex((o) => o.id === id);
    if (from < 0) return d;
    const objects = [...d.objects];
    const [o] = objects.splice(from, 1);
    const to = Math.max(0, Math.min(objects.length, toIndex));
    if (to === from) return d;
    objects.splice(to, 0, o);
    return { ...d, objects };
  });
}

export function setStyle(patch: Partial<MapDoc['style']>, live = false) {
  const recipe = (d: MapDoc) => ({ ...d, style: { ...d.style, ...patch } });
  if (live) applyLive(recipe);
  else apply(recipe);
}

export function setTool(tool: Tool) {
  set({ tool, placing: tool === 'place' ? get().placing : null });
}

export function startPlacing(template: ObjectTemplate) {
  set({ tool: 'place', placing: template, selection: [] });
}

/** Choosing a paper or orientation is an explicit request, so the frame re-centres on the map. */
export function setPageGuide(patch: Partial<PageGuide>) {
  const pageGuide = { ...get().pageGuide, ...patch };
  set({ pageGuide, tool: !pageGuide.paper && get().tool === 'pages' ? 'select' : get().tool });
  try {
    localStorage.setItem(GUIDE_KEY, JSON.stringify(pageGuide));
  } catch {
    /* ignore */
  }
  if (pageGuide.paper) recenterPages();
}

/** Put the printed pages centred over the current map. Not an undo step (it's a view setting). */
export function recenterPages() {
  const { paper, orientation, borderless } = get().pageGuide;
  if (!paper) return;
  const pageFrame = centredFrame(mapBounds(get().doc), paper, orientation, borderless);
  applyLive((d) => ({ ...d, pageFrame }));
}

// A map without a frame (new, opened, or from before this feature) gets one centred on it, once.
useStore.subscribe((s) => {
  if (s.pageGuide.paper && !s.doc.pageFrame) queueMicrotask(recenterPages);
});

// ---------- autosave ----------

let saveTimer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((s, prev) => {
  if (s.doc === prev.doc) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => writeAutosave(get().doc), 400);
});

if (get().pageGuide.paper && !get().doc.pageFrame) recenterPages();
