import { handlePositions, parseKey, objectAABB, type Rect } from '../model/geometry';
import { CELL, TERRAINS, type MapDoc, type MapObject, type StampKind, type Terrain } from '../model/types';
import { cellRng } from './rng';
import { drawStamp } from './stamps';
import { addTerrainDetail, TERRAIN_DETAIL, terrainDetailWidth } from './terrain';
import { boundarySegments, hatchCells, type Seg } from './walls';

export type ImageLookup = (url: string) => HTMLImageElement | 'loading' | 'error';

export interface RenderOpts {
  /** World coordinate (grid units) at the canvas' top-left pixel. */
  originX: number;
  originY: number;
  /** Device pixels per grid square. */
  cellPx: number;
  widthPx: number;
  heightPx: number;
  getImage: ImageLookup;
  background?: string;
  // ----- editor-only overlays -----
  /** Device pixels per CSS pixel; UI overlays are sized in CSS px. */
  uiScale?: number;
  selection?: ReadonlySet<string>;
  ghost?: MapObject | null;
  marquee?: Rect | null;
  areaPreview?: { rect: Rect; erase: boolean } | null;
  /** Printed page outlines (grid units). */
  pageGuide?: { pages: { label: string; world: Rect }[]; fits: boolean } | null;
}

const TERRAIN_COLOR = Object.fromEntries(TERRAINS.map((t) => [t.id, t.color])) as Record<Terrain, string>;
const OUTDOOR: Terrain[] = ['grass', 'dirt', 'water', 'stone', 'wood', 'snow', 'ice'];

// Derived geometry is cached per (immutable) cells object.
const derived = new WeakMap<
  Record<string, Terrain>,
  { walls: Seg[]; hatch: [number, number][]; outlines: Partial<Record<Terrain, Seg[]>> }
>();

function getDerived(cells: Record<string, Terrain>) {
  let d = derived.get(cells);
  if (!d) {
    const outlines: Partial<Record<Terrain, Seg[]>> = {};
    for (const t of OUTDOOR) outlines[t] = boundarySegments(cells, (c) => c === t);
    // Hatching reaches 2 half-square cells (one full square) out from the walls.
    d = { walls: boundarySegments(cells, (c) => c === 'floor'), hatch: hatchCells(cells, 2), outlines };
    derived.set(cells, d);
  }
  return d;
}

/** Segments are in cell units; `k` converts to world units. */
function strokeSegs(ctx: CanvasRenderingContext2D, segs: Seg[], k = 1) {
  ctx.beginPath();
  for (const s of segs) {
    ctx.moveTo(s.x1 * k, s.y1 * k);
    ctx.lineTo(s.x2 * k, s.y2 * k);
  }
  ctx.stroke();
}

export function renderMap(ctx: CanvasRenderingContext2D, doc: MapDoc, o: RenderOpts) {
  const { cellPx } = o;
  const ui = o.uiScale ?? 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = o.background ?? '#ffffff';
  ctx.fillRect(0, 0, o.widthPx, o.heightPx);
  ctx.setTransform(cellPx, 0, 0, cellPx, -o.originX * cellPx, -o.originY * cellPx);

  // Visible range in grid units (with a little slack for strokes that overhang).
  const vx0 = Math.floor(o.originX) - 1;
  const vy0 = Math.floor(o.originY) - 1;
  const vx1 = Math.ceil(o.originX + o.widthPx / cellPx) + 1;
  const vy1 = Math.ceil(o.originY + o.heightPx / cellPx) + 1;
  const visible = (x: number, y: number) => x >= vx0 && x <= vx1 && y >= vy0 && y <= vy1;
  /** Cell coords → is it on screen? */
  const cellVisible = (cx: number, cy: number) => visible(cx * CELL, cy * CELL);
  const detailed = cellPx >= 10;

  const { walls, hatch, outlines } = getDerived(doc.cells);

  // 1. Cross-hatching around dungeon rooms.
  if (doc.style.hatching && detailed) {
    ctx.beginPath();
    for (const [x, y] of hatch) {
      if (!cellVisible(x, y)) continue;
      const r = cellRng(x, y, 1);
      // One cluster per half-square cell = four per square.
      {
        const cx = (x + r()) * CELL;
        const cy = (y + r()) * CELL;
        const a = r() * Math.PI;
        const len = 0.45 + r() * 0.2;
        const dx = Math.cos(a) * len * 0.5;
        const dy = Math.sin(a) * len * 0.5;
        const nx = -Math.sin(a) * 0.09;
        const ny = Math.cos(a) * 0.09;
        for (let l = -1; l <= 1; l++) {
          ctx.moveTo(cx - dx + nx * l, cy - dy + ny * l);
          ctx.lineTo(cx + dx + nx * l, cy + dy + ny * l);
        }
      }
    }
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 0.03;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // 2. Terrain fills, grouped by type.
  const byType = new Map<Terrain, [number, number][]>();
  for (const k of Object.keys(doc.cells)) {
    const [x, y] = parseKey(k);
    if (!cellVisible(x, y)) continue;
    const t = doc.cells[k];
    let arr = byType.get(t);
    if (!arr) byType.set(t, (arr = []));
    arr.push([x, y]);
  }
  for (const [t, list] of byType) {
    ctx.fillStyle = TERRAIN_COLOR[t];
    ctx.beginPath();
    // Slight overlap hides hairline seams between squares.
    for (const [x, y] of list) ctx.rect(x * CELL - 0.01, y * CELL - 0.01, CELL + 0.02, CELL + 0.02);
    ctx.fill();
    if (detailed && t !== 'floor') {
      ctx.beginPath();
      for (const [x, y] of list) addTerrainDetail(ctx, t, x, y, CELL);
      ctx.strokeStyle = TERRAIN_DETAIL[t];
      ctx.lineWidth = terrainDetailWidth(t);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // 3. Soft outline where outdoor terrain meets something else.
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.035;
  for (const t of OUTDOOR) {
    const segs = outlines[t];
    if (!segs?.length || !byType.has(t)) continue;
    ctx.strokeStyle = TERRAIN_DETAIL[t];
    strokeSegs(ctx, segs, CELL);
  }

  // 4. 1-inch grid.
  // ½-square grid: dashed lines halfway between the 1-inch lines.
  const halfOpacity = doc.style.halfGridOpacity ?? 0;
  if (halfOpacity > 0) {
    ctx.beginPath();
    for (let x = vx0; x <= vx1; x++) {
      ctx.moveTo(x + 0.5, vy0);
      ctx.lineTo(x + 0.5, vy1);
    }
    for (let y = vy0; y <= vy1; y++) {
      ctx.moveTo(vx0, y + 0.5);
      ctx.lineTo(vx1, y + 0.5);
    }
    ctx.strokeStyle = `rgba(0,0,0,${halfOpacity})`;
    ctx.lineWidth = Math.max(1 / cellPx, 0.01);
    ctx.lineCap = 'butt';
    // Dashes in grid units so they look the same on screen and in print; offset so a dash
    // is centred on each crossing.
    ctx.setLineDash([0.06, 0.065]);
    ctx.lineDashOffset = 0.03;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }
  if (doc.style.gridOpacity > 0) {
    ctx.beginPath();
    for (let x = vx0; x <= vx1; x++) {
      ctx.moveTo(x, vy0);
      ctx.lineTo(x, vy1);
    }
    for (let y = vy0; y <= vy1; y++) {
      ctx.moveTo(vx0, y);
      ctx.lineTo(vx1, y);
    }
    ctx.strokeStyle = `rgba(0,0,0,${doc.style.gridOpacity})`;
    ctx.lineWidth = Math.max(1 / cellPx, 0.012);
    ctx.lineCap = 'butt';
    ctx.stroke();
  }

  // 5. Walls around dungeon floor.
  if (walls.length) {
    ctx.strokeStyle = '#151515';
    ctx.lineWidth = 0.16;
    ctx.lineCap = 'square';
    strokeSegs(ctx, walls, CELL);
  }

  // 6. Symbols and images, bottom to top.
  const view: Rect = { x: vx0, y: vy0, w: vx1 - vx0, h: vy1 - vy0 };
  for (const obj of doc.objects) if (!obj.hidden) drawObject(ctx, obj, o.getImage, view);
  if (o.ghost) {
    ctx.globalAlpha = 0.55;
    drawObject(ctx, o.ghost, o.getImage, view);
    ctx.globalAlpha = 1;
  }

  // ----- editor overlays (sizes in CSS px → grid units) -----
  const px = ui / cellPx;
  if (o.pageGuide?.pages.length) drawPageGuide(ctx, o.pageGuide.pages, o.pageGuide.fits, px, view);
  if (o.areaPreview) {
    const r = o.areaPreview.rect;
    ctx.fillStyle = o.areaPreview.erase ? 'rgba(220,60,60,0.18)' : 'rgba(40,110,240,0.15)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = o.areaPreview.erase ? '#d23c3c' : '#286ef0';
    ctx.lineWidth = 1.5 * px;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }

  if (o.selection?.size) {
    const sel = doc.objects.filter((ob) => o.selection!.has(ob.id) && !ob.hidden);
    for (const ob of sel) {
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.rotate((ob.rot * Math.PI) / 180);
      ctx.setLineDash([4 * px, 3 * px]);
      ctx.strokeStyle = ob.locked ? '#9a948a' : '#286ef0';
      ctx.lineWidth = 1.5 * px;
      ctx.strokeRect(-ob.w / 2, -ob.h / 2, ob.w, ob.h);
      ctx.restore();
    }
    if (sel.length === 1 && !sel[0].locked) {
      const hp = handlePositions(sel[0], cellPx / ui);
      ctx.setLineDash([]);
      ctx.beginPath();
      const midTop = { x: (hp.nw.x + hp.ne.x) / 2, y: (hp.nw.y + hp.ne.y) / 2 };
      ctx.moveTo(midTop.x, midTop.y);
      ctx.lineTo(hp.rotate.x, hp.rotate.y);
      ctx.strokeStyle = '#286ef0';
      ctx.lineWidth = 1.5 * px;
      ctx.stroke();
      const hs = 8 * px;
      ctx.fillStyle = '#fff';
      for (const k of ['nw', 'ne', 'se', 'sw'] as const) {
        ctx.fillRect(hp[k].x - hs / 2, hp[k].y - hs / 2, hs, hs);
        ctx.strokeRect(hp[k].x - hs / 2, hp[k].y - hs / 2, hs, hs);
      }
      ctx.beginPath();
      ctx.arc(hp.rotate.x, hp.rotate.y, hs / 2 + px, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (o.marquee) {
    const r = o.marquee;
    ctx.setLineDash([4 * px, 3 * px]);
    ctx.fillStyle = 'rgba(40,110,240,0.08)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#286ef0';
    ctx.lineWidth = 1 * px;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.setLineDash([]);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawPageGuide(
  ctx: CanvasRenderingContext2D,
  pages: { label: string; world: Rect }[],
  fits: boolean,
  px: number,
  view: Rect,
) {
  const color = fits ? '#1f9d55' : '#d97706';
  // The tiled pages always form one rectangle: shade everything outside it.
  const x0 = Math.min(...pages.map((p) => p.world.x));
  const y0 = Math.min(...pages.map((p) => p.world.y));
  const x1 = Math.max(...pages.map((p) => p.world.x + p.world.w));
  const y1 = Math.max(...pages.map((p) => p.world.y + p.world.h));
  ctx.beginPath();
  ctx.rect(view.x - 1, view.y - 1, view.w + 2, view.h + 2);
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = 'rgba(60,50,30,0.07)';
  ctx.fill('evenodd');

  ctx.lineWidth = 2 * px;
  ctx.strokeStyle = color;
  ctx.setLineDash([8 * px, 5 * px]);
  for (const p of pages) ctx.strokeRect(p.world.x, p.world.y, p.world.w, p.world.h);
  ctx.setLineDash([]);

  if (pages.length > 1) {
    ctx.save();
    ctx.scale(px, px); // text in CSS px
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    for (const p of pages) {
      const tx = p.world.x / px + 5;
      const ty = p.world.y / px + 5;
      const w = ctx.measureText(p.label).width + 8;
      ctx.fillStyle = color;
      ctx.fillRect(tx, ty, w, 17);
      ctx.fillStyle = '#fff';
      ctx.fillText(p.label, tx + 4, ty + 3);
    }
    ctx.restore();
  }
}

function drawObject(ctx: CanvasRenderingContext2D, ob: MapObject, getImage: ImageLookup, view: Rect) {
  const bb = objectAABB(ob);
  if (bb.x > view.x + view.w || bb.y > view.y + view.h || bb.x + bb.w < view.x || bb.y + bb.h < view.y) return;
  ctx.save();
  ctx.translate(ob.x, ob.y);
  ctx.rotate((ob.rot * Math.PI) / 180);
  if (ob.flipX) ctx.scale(-1, 1);
  if (ob.kind === 'asset') {
    const img = ob.url ? getImage(ob.url) : 'error';
    if (img instanceof HTMLImageElement) {
      ctx.drawImage(img, -ob.w / 2, -ob.h / 2, ob.w, ob.h);
    } else {
      // Placeholder while loading / for deleted assets.
      ctx.setLineDash([0.08, 0.06]);
      ctx.strokeStyle = img === 'error' ? '#c0392b' : '#999';
      ctx.lineWidth = 0.03;
      ctx.strokeRect(-ob.w / 2 + 0.05, -ob.h / 2 + 0.05, ob.w - 0.1, ob.h - 0.1);
      if (img === 'error') {
        ctx.beginPath();
        ctx.moveTo(-ob.w / 2 + 0.05, -ob.h / 2 + 0.05);
        ctx.lineTo(ob.w / 2 - 0.05, ob.h / 2 - 0.05);
        ctx.moveTo(ob.w / 2 - 0.05, -ob.h / 2 + 0.05);
        ctx.lineTo(-ob.w / 2 + 0.05, ob.h / 2 - 0.05);
        ctx.stroke();
      }
    }
  } else {
    drawStamp(ctx, ob.kind as StampKind, ob.w, ob.h, ob.id);
  }
  ctx.restore();
}
