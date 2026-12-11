/**
 * Procedurally drawn outdoor elements: trees, rocks, buildings and props, seen from above.
 * Everything is drawn in an w×h box centred on (0,0), in grid units. `seed` (the object's id)
 * varies the shape, so every tree or rock on a map looks a little different.
 */
import { hashString, mulberry32 } from './rng';

const INK = '#151515';
type Ctx = CanvasRenderingContext2D;
type Rnd = () => number;

export const NATURE_KINDS = [
  'tree',
  'pine',
  'bush',
  'rock',
  'stones',
  'log',
  'stump',
  'flowers',
  'reeds',
  'house',
  'hut',
  'tent',
  'well',
  'fence',
  'barrel',
  'crate',
  'campfire',
  'table',
] as const;
export type NatureKind = (typeof NATURE_KINDS)[number];

export const rngFor = (seed: string, salt = '') => mulberry32(hashString(seed + salt));

/** Bumpy, cloud-like outline (tree canopy, bush). */
export function lobed(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, lobes: number, seed: string, depth = 0.14) {
  const r = rngFor(seed, 'lobe');
  const off = r() * Math.PI * 2;
  const valley = (i: number) => {
    const a = off + (i / lobes) * Math.PI * 2;
    return { x: cx + Math.cos(a) * rx * (1 - depth), y: cy + Math.sin(a) * ry * (1 - depth) };
  };
  ctx.beginPath();
  const v0 = valley(0);
  ctx.moveTo(v0.x, v0.y);
  for (let i = 0; i < lobes; i++) {
    const am = off + ((i + 0.5) / lobes) * Math.PI * 2;
    const k = 1 + depth * (0.5 + r() * 0.7);
    const v = valley(i + 1);
    ctx.quadraticCurveTo(cx + Math.cos(am) * rx * k, cy + Math.sin(am) * ry * k, v.x, v.y);
  }
  ctx.closePath();
}

/** Irregular polygon (rocks, stones). Returns the vertices. */
export function rockPath(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, r: Rnd, n = 8) {
  const pts: { x: number; y: number }[] = [];
  const off = r() * Math.PI;
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.35;
    const k = 0.78 + r() * 0.22;
    pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k });
  }
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  return pts;
}

export function star(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, points: number, inner: number, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i / (points * 2)) * Math.PI * 2;
    const k = i % 2 ? inner : 1;
    const x = cx + Math.cos(a) * rx * k;
    const y = cy + Math.sin(a) * ry * k;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

export function fillStroke(ctx: Ctx, fill: string, lw = 0.05, stroke = INK) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

export function shadow(ctx: Ctx, draw: () => void, dx: number, dy: number) {
  ctx.save();
  ctx.translate(dx, dy);
  draw();
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  ctx.fill();
  ctx.restore();
}

export function drawNature(ctx: Ctx, kind: NatureKind, w: number, h: number, seed: string) {
  const s = Math.min(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const r = rngFor(seed, kind);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (kind) {
    case 'tree': {
      const rx = hw * 0.92;
      const ry = hh * 0.92;
      const lobes = 9 + Math.floor(r() * 4);
      shadow(ctx, () => lobed(ctx, 0, 0, rx, ry, lobes, seed), 0.08 * s, 0.1 * s);
      lobed(ctx, 0, 0, rx, ry, lobes, seed);
      fillStroke(ctx, '#8cb868');
      // Shade and highlights give the canopy some volume.
      lobed(ctx, rx * 0.12, ry * 0.14, rx * 0.62, ry * 0.62, lobes - 2, seed + 's', 0.18);
      ctx.fillStyle = '#76a456';
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const a = Math.PI * (1.05 + r() * 0.5);
        const d = 0.35 + r() * 0.25;
        lobed(ctx, Math.cos(a) * rx * d, Math.sin(a) * ry * d, rx * 0.22, ry * 0.22, 6, seed + i, 0.2);
        ctx.fillStyle = '#a9d185';
        ctx.fill();
      }
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = r() * Math.PI * 2;
        const d = r() * 0.6;
        const px = Math.cos(a) * rx * d;
        const py = Math.sin(a) * ry * d;
        ctx.moveTo(px - 0.08 * s, py);
        ctx.quadraticCurveTo(px, py - 0.07 * s, px + 0.08 * s, py);
      }
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = '#4d7536';
      ctx.stroke();
      break;
    }
    case 'pine': {
      const rot = r() * Math.PI;
      const pts = 12 + Math.floor(r() * 5);
      shadow(ctx, () => star(ctx, 0, 0, hw * 0.95, hh * 0.95, pts, 0.72, rot), 0.08 * s, 0.1 * s);
      const layers: [number, string][] = [
        [0.95, '#55835a'],
        [0.68, '#679763'],
        [0.4, '#7aab6e'],
      ];
      layers.forEach(([k, c], i) => {
        star(ctx, 0, 0, hw * k, hh * k, pts - i * 2, 0.7, rot + i * 0.3);
        fillStroke(ctx, c, 0.035);
      });
      ctx.beginPath();
      ctx.arc(0, 0, 0.04 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#4a3420';
      ctx.fill();
      break;
    }
    case 'bush': {
      const lobes = 7 + Math.floor(r() * 3);
      shadow(ctx, () => lobed(ctx, 0, 0, hw * 0.82, hh * 0.82, lobes, seed, 0.18), 0.06 * s, 0.07 * s);
      lobed(ctx, 0, 0, hw * 0.82, hh * 0.82, lobes, seed, 0.18);
      fillStroke(ctx, '#9cc277', 0.045);
      lobed(ctx, hw * 0.1, hh * 0.12, hw * 0.45, hh * 0.45, 6, seed + 's', 0.2);
      ctx.fillStyle = '#86b062';
      ctx.fill();
      if (r() < 0.5) {
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc((r() - 0.5) * hw, (r() - 0.5) * hh, 0.035 * s, 0, Math.PI * 2);
          ctx.fillStyle = '#c0392b';
          ctx.fill();
        }
      }
      break;
    }
    case 'rock': {
      const n = 7 + Math.floor(r() * 3);
      const seedR = () => rngFor(seed, 'rock');
      shadow(ctx, () => rockPath(ctx, 0, 0, hw * 0.85, hh * 0.8, seedR(), n), 0.06 * s, 0.08 * s);
      const pts = rockPath(ctx, 0, 0, hw * 0.85, hh * 0.8, seedR(), n);
      fillStroke(ctx, '#bdb8af');
      // Lit top-left facet.
      ctx.beginPath();
      ctx.moveTo(-hw * 0.1, -hh * 0.05);
      for (const p of pts) if (p.x < 0.1 * hw && p.y < 0.1 * hh) ctx.lineTo(p.x * 0.9, p.y * 0.9);
      ctx.closePath();
      ctx.fillStyle = '#d6d2cb';
      ctx.fill();
      // Crack
      const p0 = pts[Math.floor(r() * pts.length)];
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p0.x * 0.5 + (r() - 0.5) * 0.15 * s, p0.y * 0.5 + (r() - 0.5) * 0.15 * s);
      ctx.lineTo(p0.x * 0.15, p0.y * 0.15);
      ctx.lineWidth = 0.03;
      ctx.strokeStyle = INK;
      ctx.stroke();
      break;
    }
    case 'stones': {
      const n = 4 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.35);
        const cy = (r() - 0.5) * (h - 0.35);
        const rad = (0.09 + r() * 0.1) * s;
        rockPath(ctx, cx, cy, rad, rad * (0.7 + r() * 0.3), r, 6);
        fillStroke(ctx, r() < 0.5 ? '#c4c0b8' : '#a9a49b', 0.03);
      }
      break;
    }
    case 'log': {
      const lh = h * 0.55;
      const x0 = -hw + 0.08;
      const x1 = hw - 0.08 - lh * 0.25;
      shadow(ctx, () => { ctx.beginPath(); ctx.roundRect(x0, -lh / 2, x1 - x0, lh, lh / 2); }, 0.05, 0.07);
      ctx.beginPath();
      ctx.roundRect(x0, -lh / 2, x1 - x0, lh, lh / 2);
      fillStroke(ctx, '#9a6a42');
      ctx.beginPath();
      for (let i = 0; i < Math.round(w * 3); i++) {
        const bx = x0 + 0.15 + r() * (x1 - x0 - 0.4);
        const by = (r() - 0.5) * lh * 0.6;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 0.15 + r() * 0.2, by);
      }
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = '#5e3d22';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x1, 0, lh * 0.28, lh / 2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#dcbb8c');
      ctx.beginPath();
      ctx.ellipse(x1, 0, lh * 0.14, lh * 0.25, 0, 0, Math.PI * 2);
      ctx.lineWidth = 0.02;
      ctx.stroke();
      break;
    }
    case 'stump': {
      const rx = hw * 0.62;
      const ry = hh * 0.62;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#dcbb8c';
      ctx.fill();
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = '#7d5232';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, rx + 0.045, ry + 0.045, 0, 0, Math.PI * 2);
      ctx.lineWidth = 0.035;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      for (const k of [0.6, 0.33]) {
        ctx.moveTo(rx * k, 0);
        ctx.ellipse(0, 0, rx * k, ry * k, 0, 0, Math.PI * 2);
      }
      const a = r() * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * rx * 0.2, Math.sin(a) * ry * 0.2);
      ctx.lineTo(Math.cos(a) * rx * 0.85, Math.sin(a) * ry * 0.85);
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#8a6440';
      ctx.stroke();
      break;
    }
    case 'flowers': {
      const colors = ['#e05a7a', '#f2c94c', '#ffffff', '#b07cd8', '#f0864a'];
      const n = Math.max(4, Math.round(w * h * 6));
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.arc((r() - 0.5) * (w - 0.15), (r() - 0.5) * (h - 0.15), 0.05, 0, Math.PI * 2);
        ctx.fillStyle = '#7fa65a';
        ctx.fill();
      }
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.25);
        const cy = (r() - 0.5) * (h - 0.25);
        const c = colors[Math.floor(r() * colors.length)];
        const pr = 0.04 + r() * 0.02;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr, pr * 0.8, 0, Math.PI * 2);
          ctx.fillStyle = c;
          ctx.fill();
          ctx.lineWidth = 0.008;
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, pr * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = c === '#f2c94c' ? '#b5651d' : '#f6d44a';
        ctx.fill();
      }
      break;
    }
    case 'reeds': {
      const n = Math.max(4, Math.round(w * h * 5));
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const bx = (r() - 0.5) * (w - 0.3);
        const by = (r() - 0.5) * (h - 0.3) + 0.1;
        for (let k = 0; k < 4; k++) {
          const a = -Math.PI / 2 + (r() - 0.5) * 1.3;
          const len = 0.15 + r() * 0.15;
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.5, by + Math.sin(a) * len * 0.6, bx + Math.cos(a) * len, by + Math.sin(a) * len);
        }
      }
      ctx.lineWidth = 0.03;
      ctx.strokeStyle = '#5f7f3c';
      ctx.stroke();
      break;
    }
    case 'house': {
      const x0 = -hw + 0.06;
      const y0 = -hh + 0.06;
      const rw = w - 0.12;
      const rh = h - 0.12;
      const alongX = rw >= rh; // ridge runs along the long side
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(x0, y0, rw, rh); }, 0.1, 0.12);
      // Two roof halves, one in shade.
      ctx.beginPath();
      if (alongX) ctx.rect(x0, y0, rw, rh / 2);
      else ctx.rect(x0, y0, rw / 2, rh);
      ctx.fillStyle = '#bd6b4f';
      ctx.fill();
      ctx.beginPath();
      if (alongX) ctx.rect(x0, 0, rw, rh / 2);
      else ctx.rect(0, y0, rw / 2, rh);
      ctx.fillStyle = '#9f543d';
      ctx.fill();
      // Tile rows parallel to the ridge.
      ctx.beginPath();
      const span = alongX ? rh : rw;
      for (let t = 0.16; t < span / 2 - 0.05; t += 0.16) {
        if (alongX) {
          ctx.moveTo(x0, -t); ctx.lineTo(x0 + rw, -t);
          ctx.moveTo(x0, t); ctx.lineTo(x0 + rw, t);
        } else {
          ctx.moveTo(-t, y0); ctx.lineTo(-t, y0 + rh);
          ctx.moveTo(t, y0); ctx.lineTo(t, y0 + rh);
        }
      }
      ctx.lineWidth = 0.018;
      ctx.strokeStyle = 'rgba(40,15,5,0.4)';
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(x0, y0, rw, rh);
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      if (alongX) { ctx.moveTo(x0, 0); ctx.lineTo(x0 + rw, 0); }
      else { ctx.moveTo(0, y0); ctx.lineTo(0, y0 + rh); }
      ctx.lineWidth = 0.06;
      ctx.stroke();
      // Chimney
      const cs = 0.28;
      const cx = alongX ? x0 + rw * (0.2 + r() * 0.6) : rw * 0.22;
      const cy = alongX ? -rh * 0.22 : y0 + rh * (0.2 + r() * 0.6);
      ctx.beginPath();
      ctx.rect(cx - cs / 2, cy - cs / 2, cs, cs);
      fillStroke(ctx, '#8f8a84', 0.035);
      break;
    }
    case 'hut': {
      const rx = hw * 0.9;
      const ry = hh * 0.9;
      shadow(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); }, 0.08, 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#d2aa63';
      ctx.fill();
      ctx.beginPath();
      const n = 28;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.08;
        ctx.moveTo(Math.cos(a) * rx * 0.2, Math.sin(a) * ry * 0.2);
        ctx.lineTo(Math.cos(a) * rx * 0.98, Math.sin(a) * ry * 0.98);
      }
      ctx.moveTo(rx * 0.6, 0);
      ctx.ellipse(0, 0, rx * 0.6, ry * 0.6, 0, 0, Math.PI * 2);
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#94702f';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.12, ry * 0.12, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#3a2b1b', 0.03);
      break;
    }
    case 'tent': {
      const x0 = -hw + 0.18;
      const y0 = -hh + 0.18;
      const tw = w - 0.36;
      const th = h - 0.36;
      // Guy ropes and stakes
      ctx.beginPath();
      for (const [cx, cy, dx, dy] of [
        [x0, y0, -1, -1], [x0 + tw, y0, 1, -1], [x0 + tw, y0 + th, 1, 1], [x0, y0 + th, -1, 1],
      ]) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + dx * 0.13, cy + dy * 0.13);
      }
      ctx.lineWidth = 0.015;
      ctx.strokeStyle = '#5a4a32';
      ctx.stroke();
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(x0, y0, tw, th); }, 0.07, 0.09);
      ctx.beginPath();
      ctx.rect(x0, y0, tw, th / 2);
      ctx.fillStyle = '#e4d8ae';
      ctx.fill();
      ctx.beginPath();
      ctx.rect(x0, 0, tw, th / 2);
      ctx.fillStyle = '#cbbd8f';
      ctx.fill();
      ctx.beginPath();
      ctx.rect(x0, y0, tw, th);
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + tw, 0);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = INK;
      ctx.stroke();
      break;
    }
    case 'well': {
      const ro = 0.45 * s;
      const ri = 0.27 * s;
      shadow(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, ro, 0, Math.PI * 2); }, 0.05, 0.07);
      ctx.beginPath();
      ctx.arc(0, 0, ro, 0, Math.PI * 2);
      fillStroke(ctx, '#bfbab1');
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.2;
        ctx.moveTo(Math.cos(a) * ri, Math.sin(a) * ri);
        ctx.lineTo(Math.cos(a) * ro, Math.sin(a) * ro);
      }
      ctx.lineWidth = 0.02;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, ri, 0, Math.PI * 2);
      fillStroke(ctx, '#3e5d78', 0.04);
      ctx.beginPath();
      ctx.arc(-ri * 0.3, -ri * 0.3, ri * 0.25, Math.PI, Math.PI * 1.5);
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#9cc3e0';
      ctx.stroke();
      // Crossbeam with the winch posts
      ctx.beginPath();
      ctx.rect(-ro - 0.04, -0.05, ro * 2 + 0.08, 0.1);
      fillStroke(ctx, '#8a5a35', 0.03);
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.rect(sx * (ro + 0.04) - 0.06, -0.08, 0.12, 0.16);
        fillStroke(ctx, '#6b4426', 0.03);
      }
      break;
    }
    case 'fence': {
      ctx.beginPath();
      ctx.moveTo(-hw + 0.06, 0);
      ctx.lineTo(hw - 0.06, 0);
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = '#a07246';
      ctx.stroke();
      const n = Math.max(1, Math.round((w - 0.12) / 0.5));
      for (let i = 0; i <= n; i++) {
        const px = -hw + 0.06 + ((w - 0.12) * i) / n;
        ctx.beginPath();
        ctx.rect(px - 0.07, -0.07, 0.14, 0.14);
        fillStroke(ctx, '#6e4526', 0.025);
      }
      break;
    }
    case 'barrel': {
      const rx = hw * 0.75;
      const ry = hh * 0.75;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#b27c4a');
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.lineWidth = 0.035;
      ctx.strokeStyle = '#5e3d22';
      ctx.stroke();
      ctx.beginPath();
      for (const k of [-0.4, 0, 0.4]) {
        const half = Math.sqrt(1 - k * k) * ry * 0.74;
        ctx.moveTo(k * rx * 0.78, -half);
        ctx.lineTo(k * rx * 0.78, half);
      }
      ctx.lineWidth = 0.015;
      ctx.stroke();
      break;
    }
    case 'crate': {
      const x0 = -hw + 0.14;
      const y0 = -hh + 0.14;
      const cw = w - 0.28;
      const ch = h - 0.28;
      ctx.beginPath();
      ctx.rect(x0, y0, cw, ch);
      fillStroke(ctx, '#cda36b');
      ctx.beginPath();
      ctx.moveTo(x0 + 0.06, y0 + 0.06);
      ctx.lineTo(x0 + cw - 0.06, y0 + ch - 0.06);
      ctx.moveTo(x0 + cw - 0.06, y0 + 0.06);
      ctx.lineTo(x0 + 0.06, y0 + ch - 0.06);
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = '#9b7245';
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(x0 + 0.06, y0 + 0.06, cw - 0.12, ch - 0.12);
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = INK;
      ctx.stroke();
      break;
    }
    case 'campfire': {
      const ring = 0.36 * s;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        rockPath(ctx, Math.cos(a) * ring, Math.sin(a) * ring, 0.08 * s, 0.07 * s, r, 6);
        fillStroke(ctx, '#a9a49b', 0.025);
      }
      for (const a of [0.5, -0.6]) {
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.rect(-0.25 * s, -0.04 * s, 0.5 * s, 0.08 * s);
        fillStroke(ctx, '#7a4e2c', 0.02);
        ctx.restore();
      }
      star(ctx, 0, 0, 0.22 * s, 0.22 * s, 7, 0.5, r());
      fillStroke(ctx, '#f08a24', 0.025);
      star(ctx, 0, 0, 0.11 * s, 0.11 * s, 5, 0.5, r());
      ctx.fillStyle = '#ffd94d';
      ctx.fill();
      break;
    }
    case 'table': {
      const x0 = -hw + 0.1;
      const y0 = -hh + 0.15;
      const tw = w - 0.2;
      const th = h - 0.3;
      shadow(ctx, () => { ctx.beginPath(); ctx.roundRect(x0, y0, tw, th, 0.05); }, 0.05, 0.07);
      ctx.beginPath();
      ctx.roundRect(x0, y0, tw, th, 0.05);
      fillStroke(ctx, '#bb8c5b');
      ctx.beginPath();
      const along = tw >= th;
      const n = 3;
      for (let i = 1; i < n; i++) {
        if (along) { ctx.moveTo(x0 + 0.03, y0 + (th * i) / n); ctx.lineTo(x0 + tw - 0.03, y0 + (th * i) / n); }
        else { ctx.moveTo(x0 + (tw * i) / n, y0 + 0.03); ctx.lineTo(x0 + (tw * i) / n, y0 + th - 0.03); }
      }
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#7d5634';
      ctx.stroke();
      break;
    }
  }
}
