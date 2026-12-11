import { jsPDF } from 'jspdf';
import { getImage, loadAll } from '../assets/assetCache';
import type { Rect } from '../model/geometry';
import { safeFileName } from '../model/io';
import type { MapDoc } from '../model/types';
import { renderMap } from '../render/renderMap';
import { MM_PER_INCH, type PrintLayout } from './paper';

const TARGET_DPI = 300;
const MAX_PIXELS = 16_000_000; // stays inside every browser's canvas limit

export async function waitForAssets(doc: MapDoc) {
  await loadAll(doc.objects.filter((o) => o.kind === 'asset' && o.url).map((o) => o.url!));
}

/** Render a world rectangle to a new canvas at the given printed size. */
export function renderArea(doc: MapDoc, world: Rect, widthMm: number, heightMm: number): HTMLCanvasElement {
  const wIn = widthMm / MM_PER_INCH;
  const hIn = heightMm / MM_PER_INCH;
  const dpi = Math.min(TARGET_DPI, Math.sqrt(MAX_PIXELS / (wIn * hIn)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(wIn * dpi));
  canvas.height = Math.max(1, Math.round(hIn * dpi));
  const ctx = canvas.getContext('2d')!;
  renderMap(ctx, doc, {
    originX: world.x,
    originY: world.y,
    cellPx: canvas.width / world.w,
    widthPx: canvas.width,
    heightPx: canvas.height,
    getImage,
  });
  return canvas;
}

function cropMarks(pdf: jsPDF, x: number, y: number, w: number, h: number) {
  const gap = 1.5;
  const len = 5;
  pdf.setDrawColor(120);
  pdf.setLineWidth(0.2);
  for (const [cx, cy, sx, sy] of [
    [x, y, -1, -1],
    [x + w, y, 1, -1],
    [x + w, y + h, 1, 1],
    [x, y + h, -1, 1],
  ]) {
    pdf.line(cx + sx * gap, cy, cx + sx * (gap + len), cy);
    pdf.line(cx, cy + sy * gap, cx, cy + sy * (gap + len));
  }
}

/**
 * Write the pages to a PDF. `only` limits it to those page labels (e.g. reprinting A2 and B1);
 * pages keep their labels so they still tape together with the rest of the set.
 */
export async function exportPdf(
  doc: MapDoc,
  layout: PrintLayout,
  onProgress?: (done: number, total: number) => void,
  only?: ReadonlySet<string>,
) {
  const pages = only ? layout.pages.filter((p) => only.has(p.label)) : layout.pages;
  if (!pages.length) throw new Error('No pages selected');
  await waitForAssets(doc);
  const { pageW, pageH } = layout;
  const pdf = new jsPDF({
    unit: 'mm',
    format: [pageW, pageH],
    orientation: pageW > pageH ? 'landscape' : 'portrait',
    compress: true,
  });
  const total = pages.length;
  const setSize = layout.pages.length;
  for (let i = 0; i < total; i++) {
    const page = pages[i];
    if (i > 0) pdf.addPage([pageW, pageH], pageW > pageH ? 'landscape' : 'portrait');
    const canvas = renderArea(doc, page.world, layout.areaW, layout.areaH);
    pdf.addImage(canvas, 'PNG', layout.offsetX, layout.offsetY, layout.areaW, layout.areaH, undefined, 'FAST');

    if (layout.borderless) {
      // Full-bleed: nothing but the map, so sheets butt together edge to edge.
      onProgress?.(i + 1, total);
      await new Promise((r) => setTimeout(r));
      continue;
    }
    pdf.setFontSize(8);
    pdf.setTextColor(110);
    const footerY = pageH - 4;
    if (layout.mode === 'battle') {
      cropMarks(pdf, layout.offsetX, layout.offsetY, layout.areaW, layout.areaH);
      const n = layout.pages.indexOf(page) + 1;
      pdf.text(`${doc.name} — page ${page.label} (${n} of ${setSize}) — 1 square = 1 inch`, pageW / 2, footerY, {
        align: 'center',
      });
    } else {
      pdf.text(doc.name, pageW / 2, footerY, { align: 'center' });
    }
    onProgress?.(i + 1, total);
    await new Promise((r) => setTimeout(r)); // let the UI update between pages
  }
  pdf.save(`${safeFileName(doc.name)}.pdf`);
}
