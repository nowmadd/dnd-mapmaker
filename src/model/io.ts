import { CELLS_PER_SQUARE, STAMP_KINDS, TERRAINS, type MapDoc, type MapObject, type Terrain } from './types';

const AUTOSAVE_KEY = 'dnd-map-creator:autosave';
const TERRAIN_IDS = new Set<string>(TERRAINS.map((t) => t.id));

export function newDoc(name = 'Untitled map'): MapDoc {
  return { version: 2, name, cells: {}, objects: [], style: { hatching: true, gridOpacity: 0.35, halfGridOpacity: 0 } };
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validate untrusted JSON (opened file or localStorage) and return a clean MapDoc. */
export function parseDoc(input: unknown): MapDoc {
  if (!input || typeof input !== 'object') throw new Error('Not a map file');
  const d = input as Record<string, unknown>;
  if (d.version !== 1 && d.version !== 2) throw new Error('Unsupported map file version');

  const cells: Record<string, Terrain> = {};
  if (!d.cells || typeof d.cells !== 'object') throw new Error('Map file has no cells');
  // Version 1 stored whole squares: split each into 2×2 half-square cells.
  const split = d.version === 1 ? CELLS_PER_SQUARE : 1;
  for (const [k, v] of Object.entries(d.cells as Record<string, unknown>)) {
    const m = /^(-?\d+),(-?\d+)$/.exec(k);
    if (!m || typeof v !== 'string' || !TERRAIN_IDS.has(v)) continue;
    const x = Number(m[1]) * split;
    const y = Number(m[2]) * split;
    for (let dy = 0; dy < split; dy++) for (let dx = 0; dx < split; dx++) cells[`${x + dx},${y + dy}`] = v as Terrain;
  }

  if (!Array.isArray(d.objects)) throw new Error('Map file has no objects list');
  const objects: MapObject[] = [];
  for (const raw of d.objects) {
    if (!raw || typeof raw !== 'object') continue;
    const o = raw as Record<string, unknown>;
    const kind = o.kind;
    if (kind !== 'asset' && !(typeof kind === 'string' && STAMP_KINDS.has(kind))) continue;
    if (![o.x, o.y, o.w, o.h, o.rot].every(isNum)) continue;
    if (kind === 'asset' && (typeof o.url !== 'string' || !/^https:\/\//.test(o.url))) continue;
    objects.push({
      id: typeof o.id === 'string' ? o.id : newId(),
      kind: kind as MapObject['kind'],
      x: o.x as number,
      y: o.y as number,
      w: Math.max(0.25, o.w as number),
      h: Math.max(0.25, o.h as number),
      rot: o.rot as number,
      flipX: o.flipX === true || undefined,
      hidden: o.hidden === true || undefined,
      locked: o.locked === true || undefined,
      publicId: typeof o.publicId === 'string' ? o.publicId : undefined,
      url: typeof o.url === 'string' ? o.url : undefined,
      name: typeof o.name === 'string' ? o.name.slice(0, 60) : undefined,
    });
  }

  const s = (d.style ?? {}) as Record<string, unknown>;
  const f = (d.pageFrame ?? null) as Record<string, unknown> | null;
  const pageFrame =
    f && Number.isInteger(f.x) && Number.isInteger(f.y) && (f.orientation === 'portrait' || f.orientation === 'landscape')
      ? { x: f.x as number, y: f.y as number, orientation: f.orientation as 'portrait' | 'landscape' }
      : undefined;
  return {
    ...(pageFrame ? { pageFrame } : {}),
    version: 2,
    name: typeof d.name === 'string' && d.name.trim() ? d.name.slice(0, 100) : 'Untitled map',
    cells,
    objects,
    style: {
      hatching: s.hatching !== false,
      gridOpacity: isNum(s.gridOpacity) ? Math.min(1, Math.max(0, s.gridOpacity)) : 0.35,
      halfGridOpacity: isNum(s.halfGridOpacity) ? Math.min(1, Math.max(0, s.halfGridOpacity)) : 0,
    },
  };
}

export function serializeDoc(doc: MapDoc): string {
  return JSON.stringify(doc);
}

export function safeFileName(name: string): string {
  return (name.trim() || 'map').replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase() || 'map';
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function saveDocToFile(doc: MapDoc) {
  downloadBlob(new Blob([serializeDoc(doc)], { type: 'application/json' }), `${safeFileName(doc.name)}.dmap.json`);
}

export async function openDocFromFile(file: File): Promise<MapDoc> {
  const text = await file.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON');
  }
  return parseDoc(json);
}

export function loadAutosave(): MapDoc | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    return raw ? parseDoc(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeAutosave(doc: MapDoc) {
  try {
    localStorage.setItem(AUTOSAVE_KEY, serializeDoc(doc));
  } catch {
    /* storage full or disabled: ignore */
  }
}
