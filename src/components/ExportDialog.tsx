import { useEffect, useMemo, useRef, useState } from 'react';
import { getImage, onImageLoaded } from '../assets/assetCache';
import { computeLayout, MM_PER_INCH, PAPERS, type Orientation, type PaperId, type PrintLayout, type ScaleMode } from '../export/paper';
import { mapBounds } from '../model/geometry';
import { setPageGuide, useStore } from '../model/store';
import type { MapDoc } from '../model/types';
import { renderMap } from '../render/renderMap';

const PREFS_KEY = 'dnd-map-creator:export';

interface Prefs {
  paper: PaperId;
  orientation: Orientation;
  mode: ScaleMode;
}

function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return {
      paper: p.paper in PAPERS ? p.paper : 'a4',
      orientation: ['auto', 'portrait', 'landscape'].includes(p.orientation) ? p.orientation : 'auto',
      mode: p.mode === 'fit' ? 'fit' : 'battle',
    };
  } catch {
    return { paper: 'a4', orientation: 'auto', mode: 'battle' };
  }
}

/** Thumbnail: the map with every printed page outlined. Click a page to include or skip it. */
function Preview({
  doc,
  layout,
  skipped,
  onToggle,
}: {
  doc: MapDoc;
  layout: PrintLayout;
  skipped: ReadonlySet<string>;
  onToggle: (label: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const multi = layout.pages.length > 1;
  const [tick, setTick] = useState(0);
  useEffect(() => onImageLoaded(() => setTick((t) => t + 1)), []);

  useEffect(() => {
    const c = ref.current!;
    const dpr = window.devicePixelRatio || 1;
    const maxW = 340;
    const maxH = 300;
    // Total printed sheet area: pages laid side by side.
    const totalW = layout.cols * layout.pageW;
    const totalH = layout.rows * layout.pageH;
    const k = Math.min(maxW / totalW, maxH / totalH); // css px per mm
    c.style.width = `${totalW * k}px`;
    c.style.height = `${totalH * k}px`;
    c.width = Math.round(totalW * k * dpr);
    c.height = Math.round(totalH * k * dpr);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#e9e6df';
    ctx.fillRect(0, 0, c.width, c.height);

    const pxPerMm = k * dpr;
    layout.pages.forEach((page, i) => {
      const col = i % layout.cols;
      const row = Math.floor(i / layout.cols);
      const px = col * layout.pageW * pxPerMm;
      const py = row * layout.pageH * pxPerMm;
      // Paper
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillRect(px + 1, py + 1, layout.pageW * pxPerMm - 2, layout.pageH * pxPerMm - 2);
      // Map area on this page
      const ax = px + layout.offsetX * pxPerMm;
      const ay = py + layout.offsetY * pxPerMm;
      const aw = layout.areaW * pxPerMm;
      const ah = layout.areaH * pxPerMm;
      const sub = document.createElement('canvas');
      sub.width = Math.max(1, Math.round(aw));
      sub.height = Math.max(1, Math.round(ah));
      renderMap(sub.getContext('2d')!, doc, {
        originX: page.world.x,
        originY: page.world.y,
        cellPx: sub.width / page.world.w,
        widthPx: sub.width,
        heightPx: sub.height,
        getImage,
      });
      ctx.drawImage(sub, ax, ay, aw, ah);
      const pw = layout.pageW * pxPerMm;
      const ph = layout.pageH * pxPerMm;
      if (multi && skipped.has(page.label)) {
        // Skipped page: washed out and crossed through.
        ctx.fillStyle = 'rgba(233,230,223,0.78)';
        ctx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
        ctx.beginPath();
        ctx.moveTo(px + pw * 0.3, py + ph * 0.42);
        ctx.lineTo(px + pw * 0.7, py + ph * 0.58);
        ctx.moveTo(px + pw * 0.7, py + ph * 0.42);
        ctx.lineTo(px + pw * 0.3, py + ph * 0.58);
        ctx.strokeStyle = '#a39d93';
        ctx.lineWidth = 2 * dpr;
        ctx.stroke();
      }
      if (multi) {
        const on = !skipped.has(page.label);
        ctx.font = `600 ${Math.round(11 * dpr)}px system-ui, sans-serif`;
        const label = `${on ? '✓ ' : ''}${page.label}`;
        const tw = ctx.measureText(label).width + 8 * dpr;
        ctx.fillStyle = on ? 'rgba(40,110,240,0.92)' : 'rgba(150,145,135,0.9)';
        ctx.fillRect(px + 3 * dpr, py + 3 * dpr, tw, 16 * dpr);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, px + 7 * dpr, py + 15 * dpr);
      }
      ctx.strokeStyle = '#b9b4aa';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, layout.pageW * pxPerMm - 1, layout.pageH * pxPerMm - 1);
    });
  }, [doc, layout, tick, skipped, multi]);

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!multi) return;
    const r = e.currentTarget.getBoundingClientRect();
    const col = Math.floor(((e.clientX - r.left) / r.width) * layout.cols);
    const row = Math.floor(((e.clientY - r.top) / r.height) * layout.rows);
    const page = layout.pages[row * layout.cols + col];
    if (page) onToggle(page.label);
  };

  return (
    <div className="export-preview-wrap">
      <canvas
        ref={ref}
        className={'export-preview' + (multi ? ' selectable' : '')}
        onClick={onClick}
        title={multi ? 'Click a page to include or skip it' : undefined}
      />
      {multi && <div className="muted preview-hint">Click pages to choose which to print</div>}
    </div>
  );
}

export default function ExportDialog({ onClose }: { onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  // Start from the page guide's paper when it's on, so the export matches what the editor shows.
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = loadPrefs();
    const g = useStore.getState().pageGuide;
    const f = useStore.getState().doc.pageFrame;
    return g.paper ? { ...p, paper: g.paper, orientation: f?.orientation ?? g.orientation } : p;
  });
  const guidePaper = useStore((s) => s.pageGuide.paper);
  // Shared with the page guide, so the guide shows exactly the borderless pages that will print.
  const borderless = useStore((s) => s.pageGuide.borderless);
  const [busy, setBusy] = useState<string | null>(null);
  /** Page labels the user chose not to print. */
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const bounds = useMemo(() => mapBounds(doc), [doc]);
  const layout = useMemo(
    () => {
      if (!bounds) return null;
      // Same paper and orientation as the page guide: print the pages exactly where the guide shows them.
      const f = doc.pageFrame;
      const pinned = f && guidePaper === prefs.paper && f.orientation === prefs.orientation ? f : undefined;
      return computeLayout(bounds, prefs.paper, prefs.orientation, prefs.mode, pinned, borderless);
    },
    [bounds, prefs, doc.pageFrame, guidePaper, borderless],
  );

  useEffect(() => localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)), [prefs]);
  // A different paper or scale gives different pages: start again with all of them selected.
  useEffect(() => setSkipped(new Set()), [prefs, borderless]);

  const selected = useMemo(
    () => new Set((layout?.pages ?? []).map((p) => p.label).filter((l) => !skipped.has(l))),
    [layout, skipped],
  );
  const toggle = (label: string) =>
    setSkipped((s) => {
      const n = new Set(s);
      if (n.has(label)) n.delete(label);
      else n.add(label);
      return n;
    });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const run = async (kind: 'pdf' | 'png') => {
    if (!layout) return;
    try {
      setBusy('Preparing…');
      // Loaded on demand so the PDF library doesn't slow down the editor's first load.
      if (kind === 'pdf') {
        const { exportPdf } = await import('../export/pdf');
        await exportPdf(doc, layout, (d, t) => setBusy(`Rendering page ${d} of ${t}…`), selected);
      } else {
        const { exportPng } = await import('../export/png');
        await exportPng(doc);
      }
    } catch (err) {
      alert(`Export failed: ${(err as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const set = (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }));

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal export-dialog" role="dialog" aria-label="Export and print">
        <h2>Export / Print</h2>
        {!bounds || !layout ? (
          <p className="muted">The map is empty. Draw something first.</p>
        ) : (
          <div className="export-body">
            <div className="export-form">
              <label>
                Paper size
                <select value={prefs.paper} onChange={(e) => set({ paper: e.target.value as PaperId })}>
                  {(Object.keys(PAPERS) as PaperId[]).map((id) => (
                    <option key={id} value={id}>
                      {PAPERS[id].label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Orientation
                <select value={prefs.orientation} onChange={(e) => set({ orientation: e.target.value as Orientation })}>
                  <option value="auto">Auto (best fit)</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <fieldset>
                <legend>Scale</legend>
                <label className="radio">
                  <input type="radio" checked={prefs.mode === 'battle'} onChange={() => set({ mode: 'battle' })} />
                  <span>
                    <b>Battle map</b> — 1 square = 1 inch, for miniatures. Large maps are split over several pages.
                  </span>
                </label>
                <label className="radio">
                  <input type="radio" checked={prefs.mode === 'fit'} onChange={() => set({ mode: 'fit' })} />
                  <span>
                    <b>Fit to one page</b> — whole map on a single sheet.
                  </span>
                </label>
              </fieldset>
              <label className="check" title="No margins, crop marks or page labels">
                <input type="checkbox" checked={borderless} onChange={(e) => setPageGuide({ borderless: e.target.checked })} />
                Borderless (no margins)
              </label>
              {borderless && (
                <div className="muted borderless-note">
                  Your printer must support borderless printing (turn it on in the print dialog), otherwise it will
                  cut off a few millimetres at each edge.
                </div>
              )}

              <div className="summary">
                <div>
                  Map: {bounds.w} × {bounds.h} squares
                </div>
                <div>
                  {layout.pages.length} page{layout.pages.length > 1 ? 's' : ''}
                  {layout.pages.length > 1 && ` (${layout.cols} across × ${layout.rows} down)`},{' '}
                  {layout.orientation}
                </div>
                <div>
                  1 square = {(layout.cellMm / MM_PER_INCH).toFixed(2)} in ({layout.cellMm.toFixed(1)} mm)
                </div>
                {layout.pages.length > 1 && (
                  <div className="page-pick">
                    <span>
                      Printing <b>{selected.size}</b> of {layout.pages.length} pages
                    </span>
                    <button className="small" onClick={() => setSkipped(new Set())} disabled={!skipped.size}>
                      All
                    </button>
                    <button
                      className="small"
                      onClick={() => setSkipped(new Set(layout.pages.map((p) => p.label)))}
                      disabled={!selected.size}
                    >
                      None
                    </button>
                  </div>
                )}
                {prefs.mode === 'battle' && layout.pages.length > 1 && (
                  <div className="muted">
                    {borderless
                      ? 'No trimming needed: line the sheets up edge to edge in the order shown.'
                      : 'Trim along the crop marks and tape pages together by their labels.'}
                  </div>
                )}
                <div className="muted">
                  Print at <b>100% / Actual size</b>, not “Fit to page”, so squares stay exactly 1 inch.
                </div>
              </div>
            </div>
            <Preview doc={doc} layout={layout} skipped={skipped} onToggle={toggle} />
          </div>
        )}

        <div className="modal-actions">
          {busy && <span className="muted">{busy}</span>}
          <div className="spacer" />
          <button onClick={onClose} disabled={!!busy}>
            Close
          </button>
          <button onClick={() => run('png')} disabled={!layout || !!busy}>
            Download PNG
          </button>
          <button className="primary" onClick={() => run('pdf')} disabled={!layout || !!busy || !selected.size}>
            Download PDF{layout && layout.pages.length > 1 ? ` (${selected.size} page${selected.size === 1 ? '' : 's'})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
