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
