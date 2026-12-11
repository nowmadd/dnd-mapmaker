import { useEffect, useRef } from 'react';
import { getImage, onImageLoaded } from '../assets/assetCache';
import {
  brushRect,
  handlePositions,
  hitObject,
  mapBounds,
  normRect,
  objectAABB,
  rectCells,
  rectsIntersect,
  snapObject,
  strokeCells,
  toLocal,
  toWorld,
  type Handle,
  type Pt,
  type Rect,
} from '../model/geometry';
import {
  addObject,
  applyLive,
  beginGesture,
  endGesture,
  objectFromTemplate,
  paintCells,
  updateObjects,
  useStore,
} from '../model/store';
import type { Tool } from '../model/store';
import type { MapObject, ObjectTemplate, PageFrame } from '../model/types';
import { renderMap } from '../render/renderMap';
import { guideLayout } from '../export/paper';

// ---------- shared helpers used by the element panel (drag & drop) ----------

let canvasEl: HTMLCanvasElement | null = null;
const keys = { space: false };

export function clientToWorld(clientX: number, clientY: number): Pt | null {
  if (!canvasEl) return null;
  const r = canvasEl.getBoundingClientRect();
  const sx = clientX - r.left;
  const sy = clientY - r.top;
  if (sx < 0 || sy < 0 || sx > r.width || sy > r.height) return null;
  const { panX, panY, zoom } = useStore.getState().view;
  return { x: (sx - panX) / zoom, y: (sy - panY) / zoom };
}

/** Template placed so its centre is under the pointer, snapped to the grid. */
export function snappedFromTemplate(t: ObjectTemplate, p: Pt, free = false): MapObject {
  const o = objectFromTemplate(t, p.x, p.y);
  return { ...o, ...snapObject(o, p, free, useStore.getState().doc.cells) };
}

export function dropTemplate(t: ObjectTemplate, clientX: number, clientY: number, free = false): boolean {
  const p = clientToWorld(clientX, clientY);
  if (!p) return false;
  addObject(snappedFromTemplate(t, p, free));
  useStore.setState({ tool: 'select', placing: null });
  return true;
}

/** Zoom/pan so the whole map is visible. */
export function fitView() {
  if (!canvasEl) return;
  const r = canvasEl.getBoundingClientRect();
  const b = mapBounds(useStore.getState().doc, 2);
  if (!b) {
    useStore.setState({ view: { zoom: 40, panX: r.width / 2, panY: r.height / 2 } });
    return;
  }
  const zoom = Math.max(8, Math.min(80, Math.min(r.width / b.w, r.height / b.h)));
  useStore.setState({
    view: { zoom, panX: r.width / 2 - (b.x + b.w / 2) * zoom, panY: r.height / 2 - (b.y + b.h / 2) * zoom },
  });
}

export function zoomBy(factor: number) {
  if (!canvasEl) return;
  const r = canvasEl.getBoundingClientRect();
  zoomAt(r.width / 2, r.height / 2, factor);
}

function zoomAt(sx: number, sy: number, factor: number) {
  const { panX, panY, zoom } = useStore.getState().view;
  const nz = Math.max(6, Math.min(200, zoom * factor));
  const wx = (sx - panX) / zoom;
  const wy = (sy - panY) / zoom;
  useStore.setState({ view: { zoom: nz, panX: sx - wx * nz, panY: sy - wy * nz } });
}

// ---------- gestures ----------

type Gesture =
  | { type: 'pan'; sx: number; sy: number; panX: number; panY: number }
  | { type: 'move'; start: Pt; originals: Map<string, MapObject>; anchorId: string }
  | { type: 'resize'; handle: Handle; original: MapObject }
  | { type: 'rotate'; original: MapObject }
  | { type: 'marquee'; start: Pt; current: Pt; base: string[] }
  | { type: 'area'; start: Pt; current: Pt; erase: boolean }
  | { type: 'paint'; last: Pt; erase: boolean }
  | { type: 'pages'; start: Pt; frame: PageFrame };

const cursorFor = (t: Tool) =>
  t === 'pages' ? 'move' : t === 'pan' ? 'grab' : t === 'select' ? 'default' : t === 'place' ? 'copy' : 'crosshair';
const resetCursor = () => {
  if (canvasEl) canvasEl.style.cursor = keys.space ? 'grab' : cursorFor(useStore.getState().tool);
};

const snapHalf = (v: number) => Math.max(0.5, Math.round(v * 2) / 2);

export default function MapCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const hover = useRef<{ p: Pt; alt: boolean } | null>(null);
  const frame = useRef(0);

  useEffect(() => {
    const canvas = ref.current!;
    canvasEl = canvas;
    const ctx = canvas.getContext('2d')!;

    const draw = () => {
      frame.current = 0;
      const s = useStore.getState();
      const dpr = window.devicePixelRatio || 1;
      const { panX, panY, zoom } = s.view;
      const g = gesture.current;

      let ghost: MapObject | null = null;
      if (s.panelDrag) {
        const p = clientToWorld(s.panelDrag.clientX, s.panelDrag.clientY);
        if (p) ghost = snappedFromTemplate(s.panelDrag.template, p);
      } else if (s.tool === 'place' && s.placing && hover.current) {
        ghost = snappedFromTemplate(s.placing, hover.current.p, hover.current.alt);
      }

      let areaPreview: { rect: Rect; erase: boolean } | null = null;
      if (g?.type === 'area') {
        const x0 = Math.min(g.start.x, g.current.x);
        const y0 = Math.min(g.start.y, g.current.y);
        areaPreview = {
          rect: { x: x0, y: y0, w: Math.abs(g.current.x - g.start.x) + 1, h: Math.abs(g.current.y - g.start.y) + 1 },
          erase: g.erase,
        };
      } else if ((s.tool === 'brush' || s.tool === 'erase') && hover.current && !g) {
        areaPreview = { rect: brushRect(hover.current.p, s.brushSize), erase: s.tool === 'erase' };
      }

      let pageGuide = null;
      if (s.pageGuide.paper && s.doc.pageFrame) {
        const l = guideLayout(mapBounds(s.doc), s.pageGuide.paper, s.doc.pageFrame, s.pageGuide.borderless);
        pageGuide = { pages: l.pages, fits: l.pages.length === 1 };
      }

      renderMap(ctx, s.doc, {
        originX: -panX / zoom,
        originY: -panY / zoom,
        cellPx: zoom * dpr,
        widthPx: canvas.width,
        heightPx: canvas.height,
        getImage,
        uiScale: dpr,
        selection: new Set(s.selection),
        ghost,
        marquee: g?.type === 'marquee' ? normRect(g.start.x, g.start.y, g.current.x, g.current.y) : null,
        areaPreview,
        pageGuide,
      });
    };

    const schedule = () => {
      if (!frame.current) frame.current = requestAnimationFrame(draw);
    };
    (canvas as any).__redraw = schedule;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      schedule();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    fitView();

    const unsubStore = useStore.subscribe(schedule);
    const unsubImg = onImageLoaded(schedule);

    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;
      keys.space = e.type === 'keydown';
      resetCursor();
      if (keys.space) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      ro.disconnect();
      unsubStore();
      unsubImg();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      canvas.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      canvasEl = null;
    };
  }, []);

  const redraw = () => (ref.current as any)?.__redraw?.();

  const worldAt = (e: React.PointerEvent): Pt => {
    const r = ref.current!.getBoundingClientRect();
    const { panX, panY, zoom } = useStore.getState().view;
    return { x: (e.clientX - r.left - panX) / zoom, y: (e.clientY - r.top - panY) / zoom };
  };
  const cellAt = (p: Pt): Pt => ({ x: Math.floor(p.x), y: Math.floor(p.y) });

  /** Paint (or erase) everything the brush passes over between two world points. */
  const paintStroke = (from: Pt, to: Pt, erase: boolean) => {
    const s = useStore.getState();
    const pts = strokeCells(from, to, s.brushSize);
    applyLive((d) => paintCells(d, pts, erase ? null : s.terrain));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const canvas = ref.current!;
    canvas.setPointerCapture(e.pointerId);
    const s = useStore.getState();
    const p = worldAt(e);

    // Pan: middle/right button, Space held, or the hand tool.
    if (e.button === 1 || e.button === 2 || keys.space || s.tool === 'pan') {
      gesture.current = { type: 'pan', sx: e.clientX, sy: e.clientY, panX: s.view.panX, panY: s.view.panY };
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (e.button !== 0) return;

    switch (s.tool) {
      case 'pages': {
        if (!s.doc.pageFrame) return;
        beginGesture();
        gesture.current = { type: 'pages', start: p, frame: s.doc.pageFrame };
        break;
      }
      case 'place': {
        if (s.placing) addObject(snappedFromTemplate(s.placing, p, e.altKey));
        useStore.setState({ selection: [] });
        return;
      }
      case 'room':
        gesture.current = { type: 'area', start: cellAt(p), current: cellAt(p), erase: false };
        break;
      case 'erase':
        if (e.shiftKey) {
          gesture.current = { type: 'area', start: cellAt(p), current: cellAt(p), erase: true };
          break;
        }
      // fall through
      case 'brush': {
        beginGesture();
        gesture.current = { type: 'paint', last: p, erase: s.tool === 'erase' };
        paintStroke(p, p, s.tool === 'erase');
        break;
      }
      case 'select': {
        // Handles of a single selected object first.
        if (s.selection.length === 1) {
          const obj = s.doc.objects.find((o) => o.id === s.selection[0]);
          if (obj && !obj.locked && !obj.hidden) {
            const hp = handlePositions(obj, s.view.zoom);
            const tol = 7 / s.view.zoom;
            const hit = (Object.keys(hp) as Handle[]).find(
              (k) => Math.abs(hp[k].x - p.x) <= tol && Math.abs(hp[k].y - p.y) <= tol,
            );
            if (hit) {
              beginGesture();
              gesture.current = hit === 'rotate' ? { type: 'rotate', original: obj } : { type: 'resize', handle: hit, original: obj };
              return;
            }
          }
        }
        // Topmost object under the pointer.
        let target: MapObject | undefined;
        for (let i = s.doc.objects.length - 1; i >= 0; i--) {
          const ob = s.doc.objects[i];
          if (!ob.hidden && !ob.locked && hitObject(ob, p)) {
            target = s.doc.objects[i];
            break;
          }
        }
        if (target) {
          let selection = s.selection;
          if (e.shiftKey) {
            selection = selection.includes(target.id)
              ? selection.filter((id) => id !== target!.id)
              : [...selection, target.id];
          } else if (!selection.includes(target.id)) {
            selection = [target.id];
          }
          useStore.setState({ selection });
          if (!selection.includes(target.id)) return;
          beginGesture();
          const originals = new Map(
            s.doc.objects.filter((o) => selection.includes(o.id) && !o.locked).map((o) => [o.id, o]),
          );
          gesture.current = { type: 'move', start: p, originals, anchorId: target.id };
        } else {
          const base = e.shiftKey ? s.selection : [];
          if (!e.shiftKey) useStore.setState({ selection: [] });
          gesture.current = { type: 'marquee', start: p, current: p, base };
        }
        break;
      }
    }
    redraw();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = worldAt(e);
    hover.current = { p, alt: e.altKey };
    const g = gesture.current;
    if (!g) {
      redraw();
      return;
    }
    const s = useStore.getState();
    switch (g.type) {
      case 'pan':
        useStore.setState({
          view: { ...s.view, panX: g.panX + e.clientX - g.sx, panY: g.panY + e.clientY - g.sy },
        });
        break;
      case 'paint':
        paintStroke(g.last, p, g.erase);
        g.last = p;
        break;
      case 'area':
        g.current = cellAt(p);
        redraw();
        break;
      case 'pages': {
        // Whole squares only, so page edges stay on grid lines.
        const x = g.frame.x + Math.round(p.x - g.start.x);
        const y = g.frame.y + Math.round(p.y - g.start.y);
        if (x !== s.doc.pageFrame?.x || y !== s.doc.pageFrame?.y)
          applyLive((d) => ({ ...d, pageFrame: { ...g.frame, x, y } }));
        break;
      }
      case 'marquee': {
        g.current = p;
        const r = normRect(g.start.x, g.start.y, p.x, p.y);
        const inside = s.doc.objects
          .filter((o) => !o.hidden && !o.locked && rectsIntersect(r, objectAABB(o)))
          .map((o) => o.id);
        useStore.setState({ selection: [...new Set([...g.base, ...inside])] });
        break;
      }
      case 'move': {
        const anchor = g.originals.get(g.anchorId)!;
        const dx = p.x - g.start.x;
        const dy = p.y - g.start.y;
        const snapped = snapObject(anchor, { x: anchor.x + dx, y: anchor.y + dy }, e.altKey, s.doc.cells);
        const ddx = snapped.x - anchor.x;
        const ddy = snapped.y - anchor.y;
        applyLive((d) =>
          updateObjects(d, new Set(g.originals.keys()), (o) => {
            const orig = g.originals.get(o.id)!;
            if (o.id === g.anchorId) return { ...o, ...snapped };
            return { ...o, x: orig.x + ddx, y: orig.y + ddy };
          }),
        );
        break;
      }
      case 'resize': {
        const o = g.original;
        const sx = g.handle.includes('e') ? 1 : -1;
        const sy = g.handle.includes('s') ? 1 : -1;
        const l = toLocal(o, p);
        let nw = Math.max(0.25, sx * l.x + o.w / 2);
        let nh = Math.max(0.25, sy * l.y + o.h / 2);
        if (e.shiftKey) {
          const k = Math.max(nw / o.w, nh / o.h);
          nw = o.w * k;
          nh = o.h * k;
        }
        if (!e.altKey) {
          nw = snapHalf(nw);
          nh = snapHalf(nh);
        }
        const c = toWorld(o, { x: sx * (nw - o.w) / 2, y: sy * (nh - o.h) / 2 });
        applyLive((d) => updateObjects(d, new Set([o.id]), (ob) => ({ ...ob, w: nw, h: nh, x: c.x, y: c.y })));
        break;
      }
      case 'rotate': {
        const o = g.original;
        let deg = (Math.atan2(p.y - o.y, p.x - o.x) * 180) / Math.PI + 90;
        if (!e.altKey) deg = Math.round(deg / 15) * 15;
        deg = ((deg % 360) + 360) % 360;
        applyLive((d) => updateObjects(d, new Set([o.id]), (ob) => ({ ...ob, rot: deg })));
        break;
      }
    }
  };

  const onPointerUp = () => {
    const g = gesture.current;
    gesture.current = null;
    resetCursor();
    if (!g) return;
    if (g.type === 'area') {
      const s = useStore.getState();
      // Rooms are drawn in whole 1-inch squares.
      const x0 = Math.min(g.start.x, g.current.x);
      const y0 = Math.min(g.start.y, g.current.y);
      const pts = rectCells({
        x: x0,
        y: y0,
        w: Math.abs(g.current.x - g.start.x) + 1,
        h: Math.abs(g.current.y - g.start.y) + 1,
      });
      beginGesture();
      applyLive((d) => paintCells(d, pts, g.erase ? null : s.terrain));
      endGesture();
    } else if (g.type === 'paint' || g.type === 'move' || g.type === 'resize' || g.type === 'rotate' || g.type === 'pages') {
      endGesture();
    }
    redraw();
  };

  const tool = useStore((s) => s.tool);
  useEffect(resetCursor, [tool]);

  return (
    <canvas
      ref={ref}
      className="map-canvas"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => {
        hover.current = null;
        redraw();
      }}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
