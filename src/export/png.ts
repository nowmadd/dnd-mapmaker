import { mapBounds } from '../model/geometry';
import { downloadBlob, safeFileName } from '../model/io';
import type { MapDoc } from '../model/types';
import { renderArea, waitForAssets } from './pdf';
import { MM_PER_INCH } from './paper';

/** One PNG of the whole map at `pxPerSquare` (reduced automatically for very large maps). */
export async function exportPng(doc: MapDoc, pxPerSquare = 100) {
  const b = mapBounds(doc);
  if (!b) throw new Error('The map is empty');
  await waitForAssets(doc);
  // renderArea works in mm at up to 300 DPI; pick a size that gives pxPerSquare.
  const inchPerSquare = pxPerSquare / 300;
  const canvas = renderArea(doc, b, b.w * inchPerSquare * MM_PER_INCH, b.h * inchPerSquare * MM_PER_INCH);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Could not create the image');
  downloadBlob(blob, `${safeFileName(doc.name)}.png`);
}
