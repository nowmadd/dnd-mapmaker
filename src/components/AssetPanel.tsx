import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, CLOUD_NAME, fetchLibrary } from '../assets/cloudinary';
import { startPlacing, useStore } from '../model/store';
import { BUILTIN_STAMPS, EDGE_KINDS, type AssetCategory, type ObjectTemplate, type StampKind } from '../model/types';
import { drawStamp } from '../render/stamps';
import { clientToWorld, dropTemplate } from './MapCanvas';

type Tab = 'all' | AssetCategory;
const tplKey = (t: ObjectTemplate) => t.publicId ?? `${t.kind}:${t.name}`;

export function StampIcon({
  t,
  size = 48,
  seed = 'icon',
}: {
  t: Pick<ObjectTemplate, 'kind' | 'w' | 'h'>;
  size?: number;
  seed?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const dpr = window.devicePixelRatio || 1;
    c.width = size * dpr;
    c.height = size * dpr;
    const ctx = c.getContext('2d')!;
    const scale = (size * dpr * 0.8) / Math.max(t.w, t.h, 1);
    ctx.setTransform(scale, 0, 0, scale, (size * dpr) / 2, (size * dpr) / 2);
    if (EDGE_KINDS.has(t.kind)) {
      // Show doors sitting in a wall.
      ctx.strokeStyle = '#151515';
      ctx.lineWidth = 0.16;
      ctx.beginPath();
      ctx.moveTo(-t.w / 2 - 0.4, 0);
      ctx.lineTo(t.w / 2 + 0.4, 0);
      ctx.stroke();
    }
    drawStamp(ctx, t.kind as StampKind, t.w, t.h, seed);
  }, [t.kind, t.w, t.h, size, seed]);
  return <canvas ref={ref} style={{ width: size, height: size }} />;
}

/** Pointer-based drag (works with mouse, pen and touch). A click without movement starts click-to-place. */
function usePanelDrag() {
  return useCallback((e: React.PointerEvent, t: ObjectTemplate) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    let dragging = false;

    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      dragging = true;
      useStore.setState({ panelDrag: { template: t, clientX: ev.clientX, clientY: ev.clientY } });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      useStore.setState({ panelDrag: null });
      if (dragging) dropTemplate(t, ev.clientX, ev.clientY, ev.altKey);
      else startPlacing(t);
    };
    const cancel = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      useStore.setState({ panelDrag: null });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  }, []);
}

export default function AssetPanel() {
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [library, setLibrary] = useState<ObjectTemplate[]>([]);
  const [status, setStatus] = useState<'loading' | 'ok' | 'error' | 'off'>(CLOUD_NAME ? 'loading' : 'off');
  const [error, setError] = useState('');
  const placing = useStore((s) => s.placing);
  const onTilePointerDown = usePanelDrag();

  const load = useCallback((bust = false) => {
    if (!CLOUD_NAME) return;
    setStatus('loading');
    fetchLibrary(bust)
      .then((l) => {
        setLibrary(l);
        setStatus('ok');
      })
      .catch((err: Error) => {
        setError(err.message);
        setStatus('error');
      });
  }, []);

  useEffect(() => load(), [load]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...BUILTIN_STAMPS, ...library].filter(
      (t) => (tab === 'all' || t.category === tab) && (!q || t.name.toLowerCase().includes(q)),
    );
  }, [tab, query, library]);

  return (
    <div className="asset-panel">
      <div className="row">
        <input className="search" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
        {CLOUD_NAME && (
          <button className="ghost small" onClick={() => load(true)} title="Reload uploaded assets">
            ↻
          </button>
        )}
      </div>
      <div className="tabs">
        {([{ id: 'all', label: 'All' }, ...CATEGORIES] as { id: Tab; label: string }[]).map((c) => (
          <button key={c.id} className={tab === c.id ? 'active' : ''} onClick={() => setTab(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="tiles">
        {items.map((t) => (
          <button
            key={tplKey(t)}
            className={'tile' + (placing && tplKey(placing) === tplKey(t) ? ' active' : '')}
            title={`${t.name} — drag onto the map`}
            onPointerDown={(e) => onTilePointerDown(e, t)}
          >
            {t.kind === 'asset' ? <img src={t.thumbUrl} alt="" draggable={false} /> : <StampIcon t={t} />}
            <span>{t.name}</span>
          </button>
        ))}
      </div>

      <div className="panel-foot">
        {status === 'loading' && <span className="muted">Loading assets…</span>}
        {status === 'error' && <span className="error">{error}</span>}
        {status === 'off' && (
          <span className="muted">Uploaded assets are off: set VITE_CLOUDINARY_CLOUD_NAME.</span>
        )}
        {items.length === 0 && status !== 'loading' && <span className="muted">Nothing matches.</span>}
      </div>
    </div>
  );
}

/** Floating preview that follows the pointer while dragging from the panel (hidden over the map, which draws its own). */
export function DragPreview() {
  const drag = useStore((s) => s.panelDrag);
  if (!drag || clientToWorld(drag.clientX, drag.clientY)) return null;
  const t = drag.template;
  return (
    <div className="drag-preview" style={{ left: drag.clientX, top: drag.clientY }}>
      {t.kind === 'asset' ? <img src={t.thumbUrl} alt="" /> : <StampIcon t={t} />}
    </div>
  );
}
