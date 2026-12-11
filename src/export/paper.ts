import type { Rect } from '../model/geometry';

export type PaperId = 'a4' | 'a3' | 'letter' | 'legal';
export type Orientation = 'auto' | 'portrait' | 'landscape';
export type ScaleMode = 'battle' | 'fit';

/** Portrait sizes in millimetres. */
export const PAPERS: Record<PaperId, { label: string; w: number; h: number }> = {
  a4: { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
  a3: { label: 'A3 (297 × 420 mm)', w: 297, h: 420 },
  letter: { label: 'US Letter (8.5 × 11 in)', w: 215.9, h: 279.4 },
  legal: { label: 'US Legal (8.5 × 14 in)', w: 215.9, h: 355.6 },
};

export const MM_PER_INCH = 25.4;
export const MARGIN_MM = 10;

export interface PageTile {
  label: string;
  /** Area of the map (grid units) printed on this page. */
  world: Rect;
}

export interface PrintLayout {
  pageW: number; // mm, already oriented
  pageH: number;
  orientation: 'portrait' | 'landscape';
  mode: ScaleMode;
  /** Printed size of one grid square in mm. */
  cellMm: number;
  cols: number;
  rows: number;
  pages: PageTile[];
  /** Where the printed map area starts on every page (mm from top-left). */
  offsetX: number;
  offsetY: number;
  /** Size of the printed map area on each page, mm. */
  areaW: number;
  areaH: number;
  /** No margins, crop marks or footer: the map runs to the edge of the sheet. */
  borderless: boolean;
}

/** Page margin: 10 mm normally, none when printing borderless. */
export const marginFor = (borderless: boolean) => (borderless ? 0 : MARGIN_MM);

const rowLabel = (i: number) => {
  let s = '';
  i += 1;
  while (i > 0) {
    const m = (i - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i = Math.floor((i - 1) / 26);
  }
  return s;
};

/** A fixed point the battle-map pages are tiled from (grid units), so pages don't shift as the map changes. */
export interface PageOrigin {
  x: number;
  y: number;
}

const floorDiv = (a: number, b: number) => Math.floor(a / b);

function layoutFor(
  bounds: Rect,
  paper: PaperId,
  orient: 'portrait' | 'landscape',
  mode: ScaleMode,
  origin?: PageOrigin,
  borderless = false,
): PrintLayout {
  const p = PAPERS[paper];
  const pageW = orient === 'portrait' ? p.w : p.h;
  const pageH = orient === 'portrait' ? p.h : p.w;
  const printW = pageW - 2 * marginFor(borderless);
  const printH = pageH - 2 * marginFor(borderless);

  if (mode === 'fit') {
    const cellMm = Math.min(printW / bounds.w, printH / bounds.h);
    const areaW = bounds.w * cellMm;
    const areaH = bounds.h * cellMm;
    return {
      pageW, pageH, orientation: orient, mode, cellMm, cols: 1, rows: 1,
      pages: [{ label: 'A1', world: bounds }],
      offsetX: (pageW - areaW) / 2,
      offsetY: (pageH - areaH) / 2,
      areaW, areaH, borderless,
    };
  }

  // Battle map: exactly 1 inch per square. With margins each page holds whole squares; borderless
  // pages use the full sheet (a fraction of a square at the edges) so sheets butt together untrimmed.
  const cellMm = MM_PER_INCH;
  const { x: perX, y: perY } = squaresPerPage(paper, orient, borderless);
  let cols: number, rows: number, startX: number, startY: number;
  if (origin) {
    // Fixed page grid anchored at `origin`: only the pages the map touches are printed.
    startX = origin.x + floorDiv(bounds.x - origin.x, perX) * perX;
    startY = origin.y + floorDiv(bounds.y - origin.y, perY) * perY;
    cols = Math.max(1, Math.ceil((bounds.x + bounds.w - startX) / perX));
    rows = Math.max(1, Math.ceil((bounds.y + bounds.h - startY) / perY));
  } else {
    // Centre the map within the full tiled area.
    cols = Math.max(1, Math.ceil(bounds.w / perX));
    rows = Math.max(1, Math.ceil(bounds.h / perY));
    startX = bounds.x - Math.floor((cols * perX - bounds.w) / 2);
    startY = bounds.y - Math.floor((rows * perY - bounds.h) / 2);
  }
  const pages: PageTile[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      pages.push({
        label: `${rowLabel(r)}${c + 1}`,
        world: { x: startX + c * perX, y: startY + r * perY, w: perX, h: perY },
      });
  const areaW = perX * cellMm;
  const areaH = perY * cellMm;
  return {
    pageW, pageH, orientation: orient, mode, cellMm, cols, rows, pages,
    offsetX: (pageW - areaW) / 2,
    offsetY: (pageH - areaH) / 2,
    areaW, areaH, borderless,
  };
}

/**
 * Work out page layout. "auto" picks the orientation with fewer pages (battle) or bigger squares (fit).
 * `origin` (battle mode only) pins the page grid in place; without it pages are centred on the map.
 */
export function computeLayout(
  bounds: Rect,
  paper: PaperId,
  orientation: Orientation,
  mode: ScaleMode,
  origin?: PageOrigin,
  borderless = false,
): PrintLayout {
  if (orientation !== 'auto') return layoutFor(bounds, paper, orientation, mode, origin, borderless);
  const p = layoutFor(bounds, paper, 'portrait', mode, origin, borderless);
  const l = layoutFor(bounds, paper, 'landscape', mode, origin, borderless);
  if (mode === 'fit') return l.cellMm > p.cellMm + 1e-9 ? l : p;
  return l.pages.length < p.pages.length ? l : p;
}

/**
 * Where to pin the page grid so the map sits centred on its pages (or one page centred on the
 * origin for an empty map). Also resolves "auto" to a real orientation, so the frame stays still
 * afterwards instead of flipping as the map grows.
 */
export function centredFrame(
  bounds: Rect | null,
  paper: PaperId,
  orientation: Orientation,
  borderless = false,
): PageOrigin & { orientation: 'portrait' | 'landscape' } {
  if (bounds) {
    const l = computeLayout(bounds, paper, orientation, 'battle', undefined, borderless);
    return { x: l.pages[0].world.x, y: l.pages[0].world.y, orientation: l.orientation };
  }
  const o = orientation === 'auto' ? 'portrait' : orientation;
  const per = squaresPerPage(paper, o, borderless);
  return { x: -Math.floor(per.x / 2), y: -Math.floor(per.y / 2), orientation: o };
}

/**
 * Page outlines for the editor's page guide at 1 inch per square, using the same layout as the
 * PDF export so the guide shows exactly what will print. With an empty map, shows the one page at
 * the frame so there's something to draw in.
 */
export function guideLayout(
  bounds: Rect | null,
  paper: PaperId,
  frame: PageOrigin & { orientation: 'portrait' | 'landscape' },
  borderless = false,
): PrintLayout {
  const per = squaresPerPage(paper, frame.orientation, borderless);
  return computeLayout(
    bounds ?? { x: frame.x, y: frame.y, w: per.x, h: per.y },
    paper,
    frame.orientation,
    'battle',
    frame,
    borderless,
  );
}

/**
 * Squares on one page at 1 inch per square: whole squares inside the margins (A3 portrait → 10 × 15),
 * or the full sheet when borderless (A4 portrait → 8.27 × 11.69).
 */
export function squaresPerPage(paper: PaperId, orientation: 'portrait' | 'landscape', borderless = false) {
  const p = PAPERS[paper];
  const w = (orientation === 'portrait' ? p.w : p.h) - 2 * marginFor(borderless);
  const h = (orientation === 'portrait' ? p.h : p.w) - 2 * marginFor(borderless);
  if (borderless) return { x: w / MM_PER_INCH, y: h / MM_PER_INCH };
  return { x: Math.max(1, Math.floor(w / MM_PER_INCH)), y: Math.max(1, Math.floor(h / MM_PER_INCH)) };
}
