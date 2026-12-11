import { useEffect, useRef, useState } from 'react';
import { flipSelection, moveLayer, toggleLayerFlag, updateObject, useStore } from '../model/store';
import { BUILTIN_STAMPS, type MapObject } from '../model/types';
import { StampIcon } from './AssetPanel';

// First template per kind wins (e.g. "Tree" rather than "Small tree").
const KIND_NAME: Record<string, string> = {};
for (const t of BUILTIN_STAMPS) KIND_NAME[t.kind] ??= t.name;
export const layerName = (o: MapObject) => o.name || KIND_NAME[o.kind] || 'Element';

function LayerIcon({ o }: { o: MapObject }) {
  if (o.kind === 'asset') return <img className="layer-thumb" src={o.url} alt="" draggable={false} />;
  return <StampIcon t={o} size={24} seed={o.id} />;
}

/** Number input that commits on Enter/blur, so typing "1.5" doesn't create three undo steps. */
function NumField({
  label,
  value,
  onCommit,
  step = 0.5,
  min,
  disabled,
}: {
  label: string;
  value: number;
  onCommit: (v: number) => void;
  step?: number;
  min?: number;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(String(round(value)));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(String(round(value)));
  }, [value]);
  const commit = () => {
    const n = Number(draft);
    if (Number.isFinite(n) && n !== round(value)) onCommit(min !== undefined ? Math.max(min, n) : n);
    else setDraft(String(round(value)));
  };
  return (
    <label className="num-field">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        value={draft}
        disabled={disabled}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          commit();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setDraft(String(round(value)));
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
    </label>
  );
}

const round = (v: number) => Math.round(v * 100) / 100;

function Properties({ o }: { o: MapObject }) {
  const [name, setName] = useState(layerName(o));
  useEffect(() => setName(layerName(o)), [o.id, o.name]);
  const left = o.x - o.w / 2;
  const top = o.y - o.h / 2;
  const lock = !!o.locked;

  return (
    <div className="layer-props">
      <input
        className="layer-name-input"
        value={name}
        maxLength={60}
        disabled={lock}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() !== layerName(o) && updateObject(o.id, { name: name.trim() || undefined })}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        aria-label="Layer name"
      />
      <div className="props-grid">
        {/* Position is the top-left corner of the element's box, in squares. */}
        <NumField label="X" value={left} disabled={lock} onCommit={(v) => updateObject(o.id, { x: v + o.w / 2 })} />
        <NumField label="Y" value={top} disabled={lock} onCommit={(v) => updateObject(o.id, { y: v + o.h / 2 })} />
        <NumField
          label="W"
          value={o.w}
          min={0.25}
          disabled={lock}
          onCommit={(w) => updateObject(o.id, { w, x: left + w / 2 })}
        />
        <NumField
          label="H"
          value={o.h}
          min={0.25}
          disabled={lock}
          onCommit={(h) => updateObject(o.id, { h, y: top + h / 2 })}
        />
        <NumField
          label="Rot°"
          value={o.rot}
          step={15}
          disabled={lock}
          onCommit={(r) => updateObject(o.id, { rot: ((r % 360) + 360) % 360 })}
        />
        <label className="num-field check-field">
          <span>Flip</span>
          <input type="checkbox" checked={!!o.flipX} disabled={lock} onChange={flipSelection} />
        </label>
      </div>
      <p className="muted small-note">
        {lock ? 'Unlock the layer to edit it.' : 'Sizes in squares (1 square = 1 inch printed).'}
      </p>
    </div>
  );
}

export default function LayersPanel() {
  const objects = useStore((s) => s.doc.objects);
  const selection = useStore((s) => s.selection);
  const listRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; gap: number } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);

  // Top of the list = drawn on top.
  const rows = [...objects].reverse();
  const sel = new Set(selection);
  const selected = objects.filter((o) => sel.has(o.id));

  // Keep the selected layer visible when it's picked on the map.
  useEffect(() => {
    if (selection.length !== 1) return;
    listRef.current?.querySelector(`[data-id="${selection[0]}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selection]);

  const select = (e: React.MouseEvent, id: string) => {
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      useStore.setState({ selection: sel.has(id) ? selection.filter((x) => x !== id) : [...selection, id] });
    } else {
      useStore.setState({ selection: [id], tool: 'select', placing: null });
    }
  };

  /** Drag a row up/down to change the draw order. */
  const startDrag = (e: React.PointerEvent, id: string, fromDisplay: number) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, input')) return;
    const sy = e.clientY;
    let moving = false;
    let gap = fromDisplay;
    const gapAt = (y: number) => {
      const els = [...(listRef.current?.querySelectorAll<HTMLElement>('.layer-row') ?? [])];
      let g = els.length;
      for (let i = 0; i < els.length; i++) {
        const r = els[i].getBoundingClientRect();
        if (y < r.top + r.height / 2) {
          g = i;
          break;
        }
      }
      return g;
    };
    const move = (ev: PointerEvent) => {
      if (!moving && Math.abs(ev.clientY - sy) < 4) return;
      moving = true;
      gap = gapAt(ev.clientY);
      setDrag({ id, gap });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDrag(null);
      if (!moving) return;
      // Convert a gap in the (top-first) list to an index in the bottom-first draw order.
      const n = objects.length;
      const g = gap > fromDisplay ? gap - 1 : gap;
      moveLayer(id, n - 1 - g);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div className="layers-panel">
      <div className="layer-list" ref={listRef}>
        {rows.length === 0 && (
          <p className="muted empty-layers">No elements yet. Drag doors, stairs or assets from the Elements tab onto the map.</p>
        )}
        {rows.map((o, i) => (
          <div key={o.id}>
            {drag && drag.gap === i && drag.id !== o.id && <div className="drop-line" />}
            <div
              data-id={o.id}
              className={
                'layer-row' +
                (sel.has(o.id) ? ' selected' : '') +
                (o.hidden ? ' is-hidden' : '') +
                (drag?.id === o.id ? ' dragging' : '')
              }
              onClick={(e) => select(e, o.id)}
              onDoubleClick={() => !o.locked && setRenaming(o.id)}
              onPointerDown={(e) => startDrag(e, o.id, i)}
              title="Click to select · drag to reorder · double-click to rename"
            >
              <span className="grip">⋮⋮</span>
              <LayerIcon o={o} />
              {renaming === o.id ? (
                <input
                  className="inline-rename"
                  defaultValue={layerName(o)}
                  autoFocus
                  maxLength={60}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v !== layerName(o)) updateObject(o.id, { name: v || undefined });
                    setRenaming(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') setRenaming(null);
                  }}
                />
              ) : (
                <span className="layer-name">{layerName(o)}</span>
              )}
              <button
                className={'layer-flag' + (o.hidden ? ' on' : '')}
                title={o.hidden ? 'Show' : 'Hide (also hidden when printing)'}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerFlag(o.id, 'hidden');
                }}
              >
                {o.hidden ? <EyeOff /> : <Eye />}
              </button>
              <button
                className={'layer-flag' + (o.locked ? ' on' : '')}
                title={o.locked ? 'Unlock' : 'Lock (can’t be moved on the map)'}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerFlag(o.id, 'locked');
                }}
              >
                <Lock open={!o.locked} />
              </button>
            </div>
          </div>
        ))}
        {drag && drag.gap === rows.length && <div className="drop-line" />}
      </div>

      {selected.length === 1 && <Properties o={selected[0]} />}
      {selected.length > 1 && (
        <div className="layer-props">
          <p className="muted">{selected.length} layers selected. Drag any of them on the map to move them together.</p>
        </div>
      )}
    </div>
  );
}

const Eye = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
const EyeOff = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4.2M6.6 6.6A17 17 0 002 12s3.5 7 10 7a9.7 9.7 0 005.4-1.6M9.9 9.9a3 3 0 004.2 4.2" />
  </svg>
);
const Lock = ({ open }: { open: boolean }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d={open ? 'M8 11V7a4 4 0 017.5-2' : 'M8 11V7a4 4 0 018 0v4'} />
  </svg>
);
