import { describe, expect, it } from 'vitest';
import { centredFrame, computeLayout, guideLayout, MARGIN_MM, MM_PER_INCH, squaresPerPage } from '../src/export/paper';

describe('computeLayout — battle map', () => {
  it('fits a small map on one A4 page at exactly 1 inch per square', () => {
    const l = computeLayout({ x: 0, y: 0, w: 6, h: 8 }, 'a4', 'portrait', 'battle');
    expect(l.pages).toHaveLength(1);
    expect(l.cellMm).toBe(MM_PER_INCH);
    // A4 portrait printable 190×277mm -> 7×10 whole squares
    expect(l.areaW).toBeCloseTo(7 * 25.4);
    expect(l.areaH).toBeCloseTo(10 * 25.4);
    expect(l.offsetX).toBeGreaterThanOrEqual(MARGIN_MM);
  });

  it('tiles a large map across pages and covers it fully', () => {
    const b = { x: -3, y: 2, w: 20, h: 15 };
    const l = computeLayout(b, 'letter', 'portrait', 'battle');
    // Letter portrait printable 195.9×259.4mm -> 7×10 squares/page
    expect(l.cols).toBe(3);
    expect(l.rows).toBe(2);
    expect(l.pages.map((p) => p.label)).toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
    const first = l.pages[0].world;
    const last = l.pages[l.pages.length - 1].world;
    expect(first.x).toBeLessThanOrEqual(b.x);
    expect(first.y).toBeLessThanOrEqual(b.y);
    expect(last.x + last.w).toBeGreaterThanOrEqual(b.x + b.w);
    expect(last.y + last.h).toBeGreaterThanOrEqual(b.y + b.h);
  });

  it('auto orientation picks the one with fewer pages', () => {
    const wide = { x: 0, y: 0, w: 20, h: 7 }; // portrait: 3 pages, landscape: 2
    const l = computeLayout(wide, 'a4', 'auto', 'battle');
    expect(l.orientation).toBe('landscape');
    expect(l.pages).toHaveLength(2);
  });

  it('uses each paper size correctly', () => {
    const b = { x: 0, y: 0, w: 1, h: 1 };
    expect(computeLayout(b, 'a3', 'portrait', 'battle')).toMatchObject({ pageW: 297, pageH: 420 });
    expect(computeLayout(b, 'legal', 'landscape', 'battle')).toMatchObject({ pageW: 355.6, pageH: 215.9 });
  });
});

describe('computeLayout — fit to page', () => {
  it('scales the map to the printable area on one page', () => {
    const l = computeLayout({ x: 0, y: 0, w: 40, h: 20 }, 'a4', 'auto', 'fit');
    expect(l.pages).toHaveLength(1);
    expect(l.orientation).toBe('landscape');
    expect(l.areaW).toBeLessThanOrEqual(297 - 2 * MARGIN_MM + 1e-9);
    expect(l.areaH).toBeLessThanOrEqual(210 - 2 * MARGIN_MM + 1e-9);
    expect(l.cellMm).toBeCloseTo((297 - 2 * MARGIN_MM) / 40);
  });
});

describe('page frame (guide)', () => {
  it('centres one page on the origin for an empty map', () => {
    const f = centredFrame(null, 'a3', 'portrait');
    expect(f).toEqual({ x: -5, y: -7, orientation: 'portrait' });
    const l = guideLayout(null, 'a3', f);
    expect(l.pages).toHaveLength(1);
    expect(l.pages[0].world).toEqual({ x: -5, y: -7, w: 10, h: 15 });
  });

  it('stays put while the map grows inside it', () => {
    const frame = centredFrame({ x: 0, y: 0, w: 4, h: 4 }, 'a4', 'portrait');
    const small = guideLayout({ x: 0, y: 0, w: 4, h: 4 }, 'a4', frame);
    const bigger = guideLayout({ x: 0, y: 0, w: 6, h: 7 }, 'a4', frame);
    expect(bigger.pages[0].world).toEqual(small.pages[0].world);
  });

  it('adds pages on the fixed grid when the map leaves the frame', () => {
    const frame = { x: 0, y: 0, orientation: 'portrait' as const }; // A4 portrait = 7 × 10 squares
    const l = guideLayout({ x: -2, y: 1, w: 12, h: 5 }, 'a4', frame);
    expect(l.pages.map((p) => p.world.x)).toEqual([-7, 0, 7]);
    expect(l.pages.every((p) => p.world.y === 0)).toBe(true);
  });

  it('resolves auto orientation when centring', () => {
    expect(centredFrame({ x: 0, y: 0, w: 20, h: 7 }, 'a4', 'auto').orientation).toBe('landscape');
  });

  it('knows how many squares each paper holds', () => {
    expect(squaresPerPage('a4', 'portrait')).toEqual({ x: 7, y: 10 });
    expect(squaresPerPage('a3', 'landscape')).toEqual({ x: 15, y: 10 });
    expect(squaresPerPage('letter', 'portrait')).toEqual({ x: 7, y: 10 });
    expect(squaresPerPage('legal', 'portrait')).toEqual({ x: 7, y: 13 });
  });
});

describe('borderless', () => {
  it('uses the full sheet at 1 inch per square', () => {
    const per = squaresPerPage('a4', 'portrait', true);
    expect(per.x).toBeCloseTo(210 / 25.4);
    expect(per.y).toBeCloseTo(297 / 25.4);
    const l = computeLayout({ x: 0, y: 0, w: 8, h: 11 }, 'a4', 'portrait', 'battle', undefined, true);
    expect(l.borderless).toBe(true);
    expect(l.pages).toHaveLength(1);
    expect(l.offsetX).toBeCloseTo(0);
    expect(l.offsetY).toBeCloseTo(0);
    expect(l.areaW).toBeCloseTo(210);
    expect(l.areaH).toBeCloseTo(297);
  });

  it('fits more on a page than with margins', () => {
    const b = { x: 0, y: 0, w: 8, h: 11 };
    expect(computeLayout(b, 'a4', 'portrait', 'battle').pages.length).toBeGreaterThan(1);
    expect(computeLayout(b, 'a4', 'portrait', 'battle', undefined, true).pages).toHaveLength(1);
  });

  it('tiles pages edge to edge with no gaps and covers the map', () => {
    const b = { x: -3, y: 2, w: 30, h: 20 };
    const l = computeLayout(b, 'letter', 'landscape', 'battle', undefined, true);
    const per = squaresPerPage('letter', 'landscape', true);
    const xs = l.pages.slice(0, l.cols).map((p) => p.world.x);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(per.x);
    const first = l.pages[0].world;
    const last = l.pages[l.pages.length - 1].world;
    expect(first.x).toBeLessThanOrEqual(b.x);
    expect(first.y).toBeLessThanOrEqual(b.y);
    expect(last.x + last.w).toBeGreaterThanOrEqual(b.x + b.w - 1e-9);
    expect(last.y + last.h).toBeGreaterThanOrEqual(b.y + b.h - 1e-9);
  });

  it('fit mode fills the sheet with no margin', () => {
    const l = computeLayout({ x: 0, y: 0, w: 21, h: 29.7 }, 'a4', 'portrait', 'fit', undefined, true);
    expect(l.areaW).toBeCloseTo(210);
    expect(l.areaH).toBeCloseTo(297);
  });

  it('keeps the guide and centred frame consistent', () => {
    const b = { x: 0, y: 0, w: 12, h: 9 };
    const f = centredFrame(b, 'a3', 'auto', true);
    const g = guideLayout(b, 'a3', f, true);
    expect(g.pages).toHaveLength(computeLayout(b, 'a3', 'auto', 'battle', undefined, true).pages.length);
  });
});
