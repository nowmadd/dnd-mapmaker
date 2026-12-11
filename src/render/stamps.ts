import type { StampKind } from '../model/types';
import { drawNature, NATURE_KINDS, type NatureKind } from './nature';
import { hashString, mulberry32 } from './rng';
import { drawTabletop, TABLETOP_KINDS, type TabletopKind } from './tabletop';
import { drawExtra, EXTRA_KINDS, type ExtraKind } from './extras';
import { drawWinter, WINTER_KINDS, type WinterKind } from './winter';

const NATURE = new Set<string>(NATURE_KINDS);
const TABLETOP = new Set<string>(TABLETOP_KINDS);
const EXTRA = new Set<string>(EXTRA_KINDS);
const WINTER = new Set<string>(WINTER_KINDS);

const INK = '#151515';

/**
 * Draw a built-in symbol centred at (0,0) in an w×h box, in grid units.
 * The caller has already translated/rotated the context.
 */
export function drawStamp(ctx: CanvasRenderingContext2D, kind: StampKind, w: number, h: number, seed = '') {
  if (NATURE.has(kind)) {
    drawNature(ctx, kind as NatureKind, w, h, seed);
    return;
  }
  if (TABLETOP.has(kind)) {
    drawTabletop(ctx, kind as TabletopKind, w, h, seed);
    return;
  }
  if (EXTRA.has(kind)) {
    drawExtra(ctx, kind as ExtraKind, w, h, seed);
    return;
  }
  if (WINTER.has(kind)) {
    drawWinter(ctx, kind as WinterKind, w, h, seed);
    return;
  }
  const s = Math.min(w, h);
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#fff';
  ctx.lineWidth = 0.05;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (kind) {
    case 'door':
    case 'doubleDoor': {
      const dw = w - 0.2;
      const dh = Math.min(0.3, h);
      ctx.beginPath();
      ctx.rect(-dw / 2, -dh / 2, dw, dh);
      ctx.fill();
      ctx.stroke();
      if (kind === 'doubleDoor') {
        ctx.beginPath();
        ctx.moveTo(0, -dh / 2);
        ctx.lineTo(0, dh / 2);
        ctx.stroke();
      }
      break;
    }
    case 'secretDoor': {
      ctx.save();
      ctx.scale(0.01, 0.01); // draw text at 100× so tiny font sizes aren't clamped
      ctx.font = `bold ${Math.round(55 * Math.min(1, w))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#fff';
      ctx.strokeText('S', 0, 3);
      ctx.fillStyle = INK;
      ctx.fillText('S', 0, 3);
      ctx.restore();
      break;
    }
    case 'stairs': {
      const iw = w - 0.1;
      const ih = h - 0.1;
      ctx.beginPath();
      ctx.rect(-iw / 2, -ih / 2, iw, ih);
      ctx.fill();
      ctx.stroke();
      // Steps get narrower towards the top to show the way down.
      const steps = Math.max(3, Math.round(ih * 5));
      ctx.beginPath();
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const py = -ih / 2 + ih * t;
        const inset = (1 - t) * iw * 0.18;
        ctx.moveTo(-iw / 2 + inset, py);
        ctx.lineTo(iw / 2 - inset, py);
      }
      ctx.lineWidth = 0.035;
      ctx.stroke();
      break;
    }
    case 'pillar': {
      ctx.beginPath();
      ctx.ellipse(0, 0, (w / 2) * 0.7, (h / 2) * 0.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#5a5a5a';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'trap': {
      const iw = w - 0.3;
      const ih = h - 0.3;
      ctx.beginPath();
      ctx.setLineDash([0.08, 0.06]);
      ctx.rect(-iw / 2, -ih / 2, iw, ih);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(-iw / 2, -ih / 2);
      ctx.lineTo(iw / 2, ih / 2);
      ctx.moveTo(iw / 2, -ih / 2);
      ctx.lineTo(-iw / 2, ih / 2);
      ctx.lineWidth = 0.035;
      ctx.stroke();
      break;
    }
    case 'chest': {
      const cw = w * 0.7;
      const ch = h * 0.45;
      ctx.beginPath();
      ctx.rect(-cw / 2, -ch / 2, cw, ch);
      ctx.fillStyle = '#c9a46a';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-cw / 2, -ch / 2 + ch * 0.35);
      ctx.lineTo(cw / 2, -ch / 2 + ch * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-0.05 * s, -ch / 2 + ch * 0.25, 0.1 * s, 0.14 * s);
      ctx.fillStyle = INK;
      ctx.fill();
      break;
    }
    case 'statue': {
      const bw = w - 0.24;
      const bh = h - 0.24;
      ctx.beginPath();
      ctx.rect(-bw / 2, -bh / 2, bw, bh);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, bw * 0.3, bh * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#9a9a9a';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'rubble': {
      const r = mulberry32(hashString(seed || 'rubble'));
      const n = Math.max(5, Math.round(w * h * 7));
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.2);
        const cy = (r() - 0.5) * (h - 0.2);
        const rad = 0.05 + r() * 0.09 * s;
        const sides = 4 + Math.floor(r() * 3);
        ctx.beginPath();
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * Math.PI * 2 + r() * 0.5;
          const rr = rad * (0.7 + r() * 0.4);
          const px = cx + Math.cos(a) * rr;
          const py = cy + Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = r() < 0.5 ? '#8b8b8b' : '#b0b0b0';
        ctx.fill();
        ctx.lineWidth = 0.03;
        ctx.stroke();
      }
      break;
    }
  }
}
