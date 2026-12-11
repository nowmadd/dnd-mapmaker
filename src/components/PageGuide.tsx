import { useMemo } from 'react';
import { computeLayout, guideLayout, PAPERS, squaresPerPage, type Orientation, type PaperId } from '../export/paper';
import { mapBounds } from '../model/geometry';
import { recenterPages, setPageGuide, setTool, useStore } from '../model/store';

const SHORT: Record<PaperId, string> = { a4: 'A4', a3: 'A3', letter: 'Letter', legal: 'Legal' };
const PAPER_IDS = Object.keys(PAPERS) as PaperId[];
/** Whole squares as-is, borderless fractions to one decimal (8.27 → 8.3). */
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Current guide layout plus the smallest paper the map would fit on in one sheet. */
export function useGuideStatus() {
  const doc = useStore((s) => s.doc);
  const guide = useStore((s) => s.pageGuide);
  return useMemo(() => {
    if (!guide.paper || !doc.pageFrame) return null;
    const bounds = mapBounds(doc);
    const layout = guideLayout(bounds, guide.paper, doc.pageFrame, guide.borderless);
    // Smallest paper (by area) that fits the map on one page when centred.
    const bySize = [...PAPER_IDS].sort((a, b) => PAPERS[a].w * PAPERS[a].h - PAPERS[b].w * PAPERS[b].h);
    const fitsOn = bounds
      ? bySize.find((p) => computeLayout(bounds, p, 'auto', 'battle', undefined, guide.borderless).pages.length === 1) ?? null
      : null;
    // Would re-centring on this paper save pages?
    const centredPages = bounds ? computeLayout(bounds, guide.paper, guide.orientation, 'battle', undefined, guide.borderless).pages.length : 1;
    const per = squaresPerPage(guide.paper, layout.orientation, guide.borderless);
    return { paper: guide.paper, layout, bounds, fitsOn, per, centredPages };
  }, [doc, guide]);
}

export function PageGuideControls() {
  const guide = useStore((s) => s.pageGuide);
  const tool = useStore((s) => s.tool);
  const status = useGuideStatus();

  return (
    <section>
      <h3>Page guide</h3>
      <select
        className="full"
        value={guide.paper ?? ''}
        onChange={(e) => setPageGuide({ paper: (e.target.value || null) as PaperId | null })}
        title="Outline the printed pages on the map (1 square = 1 inch)"
      >
        <option value="">Off</option>
        {PAPER_IDS.map((id) => (
          <option key={id} value={id}>
            {SHORT[id]}
          </option>
        ))}
      </select>
      {guide.paper && (
        <>
          <div className="seg guide-orient">
            {(['auto', 'portrait', 'landscape'] as Orientation[]).map((o) => (
              <button
                key={o}
                className={guide.orientation === o ? 'active' : ''}
                onClick={() => setPageGuide({ orientation: o })}
                title={o === 'auto' ? 'Pick the orientation with fewer pages' : o}
              >
                {o === 'auto' ? (
                  'Auto'
                ) : (
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-label={o}>
                    {o === 'portrait' ? (
                      <rect x="4" y="1.5" width="8" height="13" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    ) : (
                      <rect x="1.5" y="4" width="13" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    )}
                  </svg>
                )}
              </button>
            ))}
          </div>
          <div className="row guide-actions">
            <button
              className={'small' + (tool === 'pages' ? ' active' : '')}
              onClick={() => setTool(tool === 'pages' ? 'select' : 'pages')}
              title="Drag on the map to move the pages (P)"
            >
              ✥ Move
            </button>
            <button className="small" onClick={recenterPages} title="Centre the pages on the map">
              ⌖ Center
            </button>
          </div>
          <label className="check" title="Use the whole sheet with no margins, so pages butt together without trimming">
            <input
              type="checkbox"
              checked={guide.borderless}
              onChange={(e) => setPageGuide({ borderless: e.target.checked })}
            />
            Borderless
          </label>
          {status && <GuideStatusText status={status} />}
        </>
      )}
    </section>
  );
}

function GuideStatusText({ status }: { status: NonNullable<ReturnType<typeof useGuideStatus>> }) {
  const { layout, bounds, fitsOn, per, paper, centredPages } = status;
  const n = layout.pages.length;
  return (
    <div className={'guide-status ' + (n === 1 ? 'ok' : 'warn')}>
      <div>
        {fmt(per.x)} × {fmt(per.y)} squares per page
      </div>
      {!bounds ? (
        <div>Draw inside the frame to fit one page.</div>
      ) : n === 1 ? (
        <div>✓ Fits on 1 {SHORT[paper]} page ({layout.orientation})</div>
      ) : (
        <>
          <div>
            Needs {n} pages ({layout.cols} × {layout.rows})
          </div>
          <div className="muted">
            Map is {bounds.w} × {bounds.h} squares.
            {centredPages < n
              ? ` Press Center to use ${centredPages} page${centredPages > 1 ? 's' : ''}.`
              : fitsOn
                ? ` Fits on one ${SHORT[fitsOn]} sheet.`
                : ' Too big for one sheet of any size.'}
          </div>
        </>
      )}
    </div>
  );
}

/** Small badge on the map with the guide summary. */
export function PageGuideBadge() {
  const status = useGuideStatus();
  if (!status) return null;
  const n = status.layout.pages.length;
  return (
    <div className={'page-badge ' + (n === 1 ? 'ok' : 'warn')}>
      {SHORT[status.paper]} {status.layout.orientation} ·{' '}
      {!status.bounds ? 'empty page' : n === 1 ? 'fits on 1 page' : `${n} pages (${status.layout.cols}×${status.layout.rows})`}
    </div>
  );
}
