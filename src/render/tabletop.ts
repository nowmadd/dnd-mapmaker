/**
 * More procedurally drawn tabletop elements: dungeon dressing, furniture, props and a few
 * extra nature pieces, seen from above. Same conventions as nature.ts: drawn in a w×h box
 * centred on (0,0) in grid units, varied by `seed`.
 */
import { fillStroke, lobed, rngFor, rockPath, shadow, star } from './nature';

const INK = '#151515';
type Ctx = CanvasRenderingContext2D;

export const TABLETOP_KINDS = [
  // dungeon
  'altar',
  'sarcophagus',
  'throne',
  'brazier',
  'pit',
  'web',
  'bones',
  'magicCircle',
  'treasure',
  'ladder',
  'cage',
  'fountain',
  'weaponRack',
  'lever',
  // furniture & props
  'bookshelf',
  'bed',
  'chair',
  'bench',
  'rug',
  'cauldron',
  'anvil',
  'sacks',
  'candles',
  'hayBale',
  'cart',
  'boat',
  // nature & outdoors
  'mushrooms',
  'deadTree',
  'crystals',
  'lilyPads',
  'bridge',
] as const;
export type TabletopKind = (typeof TABLETOP_KINDS)[number];

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, lw = 0.05) {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  fillStroke(ctx, fill, lw);
}

export function circle(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string | null, lw = 0.05, stroke = INK) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function line(ctx: Ctx, pts: number[], lw: number, color = INK) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 4) {
    ctx.moveTo(pts[i], pts[i + 1]);
    ctx.lineTo(pts[i + 2], pts[i + 3]);
  }
  ctx.lineWidth = lw;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function flame(ctx: Ctx, x: number, y: number, r: number, rot = 0) {
  star(ctx, x, y, r, r, 6, 0.5, rot);
  fillStroke(ctx, '#f08a24', 0.02);
  star(ctx, x, y, r * 0.5, r * 0.5, 5, 0.5, rot + 0.4);
  ctx.fillStyle = '#ffd94d';
  ctx.fill();
}

export function drawTabletop(ctx: Ctx, kind: TabletopKind, w: number, h: number, seed: string) {
  const s = Math.min(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const r = rngFor(seed, kind);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);

  switch (kind) {
    // ---------------- dungeon ----------------
    case 'altar': {
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(-hw + 0.1, -hh + 0.15, w - 0.2, h - 0.3); }, 0.06, 0.08);
      rect(ctx, -hw + 0.1, -hh + 0.15, w - 0.2, h - 0.3, '#cfcac1');
      ctx.beginPath();
      ctx.rect(-hw + 0.2, -hh + 0.25, w - 0.4, h - 0.5);
      ctx.lineWidth = 0.025;
      ctx.stroke();
      // Cloth runner and candles
      rect(ctx, -0.18 * s, -hh + 0.15, 0.36 * s, h - 0.3, '#7b2d3b', 0.03);
      for (const sx of [-1, 1]) {
        const cx = sx * (hw - 0.32);
        circle(ctx, cx, 0, 0.08, 0.08, '#f3ead2', 0.025);
        circle(ctx, cx, 0, 0.03, 0.03, '#f6b733', 0);
      }
      break;
    }
    case 'sarcophagus': {
      // Wider at the shoulders, along the long side.
      const L = Math.max(w, h) / 2 - 0.08;
      const W = Math.min(w, h) / 2 - 0.1;
      ctx.save();
      if (w > h) ctx.rotate(-Math.PI / 2);
      const shape = () => {
        ctx.beginPath();
        ctx.moveTo(-W * 0.75, -L);
        ctx.lineTo(W * 0.75, -L);
        ctx.lineTo(W, -L * 0.45);
        ctx.lineTo(W * 0.7, L);
        ctx.lineTo(-W * 0.7, L);
        ctx.lineTo(-W, -L * 0.45);
        ctx.closePath();
      };
      shadow(ctx, shape, 0.06, 0.08);
      shape();
      fillStroke(ctx, '#bab3a7');
      ctx.save();
      ctx.scale(0.78, 0.85);
      shape();
      ctx.restore();
      ctx.lineWidth = 0.025;
      ctx.stroke();
      line(ctx, [0, -L * 0.55, 0, L * 0.4, -W * 0.35, -L * 0.2, W * 0.35, -L * 0.2], 0.04);
      ctx.restore();
      break;
    }
    case 'throne': {
      const tw = w * 0.75;
      const th = h * 0.75;
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(-tw / 2, -th / 2, tw, th); }, 0.06, 0.08);
      rect(ctx, -tw / 2, -th / 2, tw, th, '#c9a23c'); // gilded frame
      rect(ctx, -tw / 2, -th / 2, tw, th * 0.25, '#a8841f', 0.04); // high back
      rect(ctx, -tw / 2 + tw * 0.18, -th / 2 + th * 0.3, tw * 0.64, th * 0.62, '#8e2f36', 0.03); // cushion
      circle(ctx, 0, -th / 2 + th * 0.12, 0.05 * s, 0.05 * s, '#5bb0d9', 0.02);
      break;
    }
    case 'brazier': {
      const rx = hw * 0.6;
      const ry = hh * 0.6;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        circle(ctx, Math.cos(a) * rx * 1.15, Math.sin(a) * ry * 1.15, 0.05, 0.05, '#3a3a3a', 0.02);
      }
      circle(ctx, 0, 0, rx, ry, '#4a4a4a', 0.05);
      circle(ctx, 0, 0, rx * 0.75, ry * 0.75, '#7a2a12', 0.02);
      for (let i = 0; i < 6; i++) circle(ctx, (r() - 0.5) * rx, (r() - 0.5) * ry, 0.05 * s, 0.05 * s, '#e0611f', 0);
      flame(ctx, 0, 0, Math.min(rx, ry) * 0.55, r());
      break;
    }
    case 'pit': {
      const n = 9;
      const rim = () => rngFor(seed, 'pit');
      rockPath(ctx, 0, 0, hw * 0.9, hh * 0.9, rim(), n);
      fillStroke(ctx, '#6b655c', 0.05);
      rockPath(ctx, 0, 0, hw * 0.7, hh * 0.7, rim(), n);
      ctx.fillStyle = '#2a2724';
      ctx.fill();
      circle(ctx, 0, 0, hw * 0.4, hh * 0.4, '#0d0c0b', 0);
      break;
    }
    case 'web': {
      const spokes = 8;
      ctx.beginPath();
      const ang = (i: number) => (i / spokes) * Math.PI * 2 + 0.2;
      for (let i = 0; i < spokes; i++) {
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang(i)) * hw * 0.95, Math.sin(ang(i)) * hh * 0.95);
      }
      for (const k of [0.25, 0.48, 0.7, 0.9]) {
        for (let i = 0; i <= spokes; i++) {
          const x = Math.cos(ang(i)) * hw * k;
          const y = Math.sin(ang(i)) * hh * k;
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
      }
      ctx.lineWidth = 0.018;
      ctx.strokeStyle = '#8a8a8a';
      ctx.stroke();
      break;
    }
    case 'bones': {
      const bone = (x: number, y: number, len: number, a: number) => {
        const dx = (Math.cos(a) * len) / 2;
        const dy = (Math.sin(a) * len) / 2;
        line(ctx, [x - dx, y - dy, x + dx, y + dy], 0.09);
        line(ctx, [x - dx, y - dy, x + dx, y + dy], 0.05, '#eee6d2');
        for (const k of [-1, 1]) circle(ctx, x + k * dx, y + k * dy, 0.045, 0.045, '#eee6d2', 0.02);
      };
      for (let i = 0; i < 3; i++) bone((r() - 0.5) * (w - 0.4), (r() - 0.5) * (h - 0.4), 0.3 + r() * 0.15, r() * Math.PI);
      const sx = (r() - 0.5) * (w - 0.5);
      const sy = (r() - 0.5) * (h - 0.5);
      circle(ctx, sx, sy, 0.15, 0.13, '#f1eadb', 0.03);
      circle(ctx, sx - 0.05, sy - 0.01, 0.035, 0.035, '#222', 0);
      circle(ctx, sx + 0.05, sy - 0.01, 0.035, 0.035, '#222', 0);
      break;
    }
    case 'magicCircle': {
      const rx = hw * 0.92;
      const ry = hh * 0.92;
      const glow = '#6f4fb0';
      circle(ctx, 0, 0, rx, ry, 'rgba(140,100,220,0.08)', 0.04, glow);
      circle(ctx, 0, 0, rx * 0.82, ry * 0.82, null, 0.03, glow);
      // Pentagram
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const a = -Math.PI / 2 + ((i * 2) / 5) * Math.PI * 2;
        const x = Math.cos(a) * rx * 0.82;
        const y = Math.sin(a) * ry * 0.82;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.lineWidth = 0.03;
      ctx.strokeStyle = glow;
      ctx.stroke();
      // Runes between the rings
      ctx.beginPath();
      const n = Math.max(10, Math.round(s * 9));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const cx = Math.cos(a) * rx * 0.91;
        const cy = Math.sin(a) * ry * 0.91;
        const t = 0.035;
        const k = Math.floor(r() * 3);
        if (k === 0) { ctx.moveTo(cx - t, cy - t); ctx.lineTo(cx + t, cy + t); ctx.moveTo(cx + t, cy - t); ctx.lineTo(cx - t, cy + t); }
        else if (k === 1) { ctx.moveTo(cx, cy - t); ctx.lineTo(cx, cy + t); ctx.moveTo(cx - t, cy); ctx.lineTo(cx + t, cy - t); }
        else { ctx.moveTo(cx - t, cy + t); ctx.lineTo(cx, cy - t); ctx.lineTo(cx + t, cy + t); }
      }
      ctx.lineWidth = 0.018;
      ctx.stroke();
      break;
    }
    case 'treasure': {
      const n = Math.round(14 * w * h) + 6;
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 0.8;
        circle(ctx, Math.cos(a) * hw * d, Math.sin(a) * hh * d, 0.07, 0.07, r() < 0.5 ? '#e8c34c' : '#d4a92e', 0.018, '#8a6a12');
      }
      for (let i = 0; i < 2; i++) {
        const gx = (r() - 0.5) * hw;
        const gy = (r() - 0.5) * hh;
        star(ctx, gx, gy, 0.08, 0.08, 4, 0.55, r());
        fillStroke(ctx, i ? '#3fa36b' : '#c0392b', 0.02);
      }
      break;
    }
    case 'ladder': {
      // Rails run along the long side.
      const along = h >= w;
      const L = (along ? h : w) / 2 - 0.05;
      const W = (along ? w : h) / 2 * 0.55;
      ctx.save();
      if (!along) ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      const rungs = Math.max(3, Math.round(L * 2 * 3));
      for (let i = 0; i <= rungs; i++) {
        const y = -L + ((2 * L) / rungs) * i;
        ctx.moveTo(-W, y);
        ctx.lineTo(W, y);
      }
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = '#8a5a35';
      ctx.stroke();
      line(ctx, [-W, -L, -W, L, W, -L, W, L], 0.09);
      line(ctx, [-W, -L, -W, L, W, -L, W, L], 0.05, '#a87446');
      ctx.restore();
      break;
    }
    case 'cage': {
      const x0 = -hw + 0.08;
      const y0 = -hh + 0.08;
      rect(ctx, x0, y0, w - 0.16, h - 0.16, 'rgba(60,60,60,0.12)', 0.06);
      ctx.beginPath();
      const n = Math.max(3, Math.round(w * 4));
      for (let i = 1; i < n; i++) {
        const x = x0 + ((w - 0.16) * i) / n;
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y0 + h - 0.16);
      }
      ctx.lineWidth = 0.03;
      ctx.strokeStyle = '#3a3a3a';
      ctx.stroke();
      break;
    }
    case 'fountain': {
      const rx = hw * 0.92;
      const ry = hh * 0.92;
      shadow(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); }, 0.06, 0.08);
      circle(ctx, 0, 0, rx, ry, '#c9c4bb', 0.05);
      circle(ctx, 0, 0, rx * 0.82, ry * 0.82, '#8fc1e3', 0.04);
      ctx.beginPath();
      for (const k of [0.35, 0.58]) {
        ctx.moveTo(rx * k, 0);
        ctx.ellipse(0, 0, rx * k, ry * k, 0, 0, Math.PI * 2);
      }
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#5f97bf';
      ctx.stroke();
      circle(ctx, 0, 0, rx * 0.18, ry * 0.18, '#d9d5cd', 0.04);
      break;
    }
    case 'weaponRack': {
      const along = w >= h;
      ctx.save();
      if (!along) ctx.rotate(Math.PI / 2);
      const L = (along ? w : h) / 2 - 0.05;
      const W = (along ? h : w) / 2;
      rect(ctx, -L, -W * 0.25, 2 * L, W * 0.5, '#8a5a35', 0.04);
      const n = Math.max(2, Math.round(L * 2 * 2));
      for (let i = 0; i < n; i++) {
        const x = -L + 0.2 + ((2 * L - 0.4) * i) / Math.max(1, n - 1);
        const sword = i % 2 === 0;
        line(ctx, [x, -W * 0.9, x, W * 0.9], 0.06);
        line(ctx, [x, -W * 0.9, x, W * 0.9], 0.03, sword ? '#c8ccd2' : '#a07246');
        if (sword) line(ctx, [x - 0.09, W * 0.45, x + 0.09, W * 0.45], 0.04, '#6b5c2e');
        else {
          star(ctx, x, -W * 0.75, 0.07, 0.07, 3, 0.4, -Math.PI / 2);
          fillStroke(ctx, '#c8ccd2', 0.02);
        }
      }
      ctx.restore();
      break;
    }
    case 'lever': {
      rect(ctx, -0.22 * s, -0.12 * s, 0.44 * s, 0.24 * s, '#7d7d7d', 0.04);
      line(ctx, [0, 0, 0.18 * s, -0.32 * s], 0.06);
      line(ctx, [0, 0, 0.18 * s, -0.32 * s], 0.03, '#a07246');
      circle(ctx, 0.18 * s, -0.32 * s, 0.06 * s, 0.06 * s, '#c0392b', 0.025);
      break;
    }

    // ---------------- furniture & props ----------------
    case 'bookshelf': {
      const along = w >= h;
      ctx.save();
      if (!along) ctx.rotate(Math.PI / 2);
      const L = (along ? w : h) / 2 - 0.03;
      const W = (along ? h : w) / 2 - 0.03;
      rect(ctx, -L, -W, 2 * L, 2 * W, '#7a4e2c', 0.05);
      const colors = ['#8e2f36', '#2f5d8e', '#3f7a46', '#b08a3c', '#5b3f7a', '#6b4a2d'];
      let x = -L + 0.06;
      while (x < L - 0.08) {
        const bw = 0.05 + r() * 0.06;
        ctx.beginPath();
        ctx.rect(x, -W + 0.06, Math.min(bw, L - 0.06 - x), 2 * W - 0.12);
        ctx.fillStyle = colors[Math.floor(r() * colors.length)];
        ctx.fill();
        ctx.lineWidth = 0.01;
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.stroke();
        x += bw + 0.012;
      }
      ctx.restore();
      break;
    }
    case 'bed': {
      const along = h >= w; // pillow at the top of the long side
      ctx.save();
      if (!along) ctx.rotate(-Math.PI / 2);
      const L = (along ? h : w) / 2 - 0.06;
      const W = (along ? w : h) / 2 - 0.1;
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(-W, -L, 2 * W, 2 * L); }, 0.05, 0.07);
      rect(ctx, -W, -L, 2 * W, 2 * L, '#8a5a35', 0.05);
      rect(ctx, -W + 0.06, -L + 0.06, 2 * W - 0.12, 2 * L - 0.12, '#f4f0e6', 0.02);
      ctx.beginPath();
      ctx.roundRect(-W + 0.12, -L + 0.12, 2 * W - 0.24, 0.3, 0.08);
      fillStroke(ctx, '#ffffff', 0.025);
      const blanket = ['#3f6b9e', '#8e2f36', '#4f7a46', '#7a5ea8'][Math.floor(r() * 4)];
      rect(ctx, -W + 0.06, -L + 0.55, 2 * W - 0.12, 2 * L - 0.61, blanket, 0.03);
      line(ctx, [-W + 0.06, -L + 0.7, W - 0.06, -L + 0.7], 0.02, 'rgba(255,255,255,0.6)');
      ctx.restore();
      break;
    }
    case 'chair': {
      const cw = w * 0.5;
      const ch = h * 0.5;
      rect(ctx, -cw / 2, -ch / 2 + ch * 0.1, cw, ch * 0.9, '#b98a5a', 0.04);
      rect(ctx, -cw / 2, -ch / 2 - 0.02, cw, ch * 0.22, '#8a5a35', 0.04);
      break;
    }
    case 'bench': {
      const x0 = -hw + 0.06;
      const y0 = -hh + Math.max(0.04, hh * 0.3);
      const bw = w - 0.12;
      const bh = h - 2 * Math.max(0.04, hh * 0.3);
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(x0, y0, bw, bh); }, 0.04, 0.06);
      rect(ctx, x0, y0, bw, bh, '#b98a5a', 0.045);
      line(ctx, [x0 + 0.03, 0, x0 + bw - 0.03, 0], 0.015, '#7d5634');
      break;
    }
    case 'rug': {
      const x0 = -hw + 0.05;
      const y0 = -hh + 0.05;
      const rw = w - 0.1;
      const rh = h - 0.1;
      const base = ['#9b3535', '#2f5d8e', '#6b4a8e', '#3f7a5a'][Math.floor(r() * 4)];
      rect(ctx, x0, y0, rw, rh, base, 0.03);
      ctx.beginPath();
      ctx.rect(x0 + 0.1, y0 + 0.1, rw - 0.2, rh - 0.2);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = '#d9b45a';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, y0 + 0.25);
      ctx.lineTo(x0 + rw - 0.25, 0);
      ctx.lineTo(0, y0 + rh - 0.25);
      ctx.lineTo(x0 + 0.25, 0);
      ctx.closePath();
      ctx.lineWidth = 0.035;
      ctx.stroke();
      // Fringe on the short ends
      ctx.beginPath();
      const horiz = rw >= rh;
      const n = Math.round((horiz ? rh : rw) * 8);
      for (let i = 0; i <= n; i++) {
        if (horiz) {
          const y = y0 + (rh * i) / n;
          ctx.moveTo(x0, y); ctx.lineTo(x0 - 0.05, y);
          ctx.moveTo(x0 + rw, y); ctx.lineTo(x0 + rw + 0.05, y);
        } else {
          const x = x0 + (rw * i) / n;
          ctx.moveTo(x, y0); ctx.lineTo(x, y0 - 0.05);
          ctx.moveTo(x, y0 + rh); ctx.lineTo(x, y0 + rh + 0.05);
        }
      }
      ctx.lineWidth = 0.015;
      ctx.strokeStyle = '#d9b45a';
      ctx.stroke();
      break;
    }
    case 'cauldron': {
      const rx = hw * 0.72;
      const ry = hh * 0.72;
      circle(ctx, 0, 0, rx, ry, '#2d2d2d', 0.05);
      circle(ctx, 0, 0, rx * 0.78, ry * 0.78, '#6fb35a', 0.025);
      for (let i = 0; i < 5; i++) {
        const br = (0.03 + r() * 0.04) * s;
        circle(ctx, (r() - 0.5) * rx, (r() - 0.5) * ry, br, br, '#a6dc8a', 0.012, '#3f7a2e');
      }
      for (const sx of [-1, 1]) line(ctx, [sx * rx * 0.9, 0, sx * rx * 1.15, 0], 0.05, '#2d2d2d');
      break;
    }
    case 'anvil': {
      const k = s * 0.85;
      ctx.beginPath();
      ctx.moveTo(-0.45 * k, 0); // horn tip
      ctx.lineTo(-0.15 * k, -0.15 * k);
      ctx.lineTo(0.4 * k, -0.15 * k);
      ctx.lineTo(0.4 * k, 0.15 * k);
      ctx.lineTo(-0.15 * k, 0.15 * k);
      ctx.closePath();
      shadow(ctx, () => ctx.rect(-0.45 * k, -0.15 * k, 0.85 * k, 0.3 * k), 0.04, 0.06);
      ctx.beginPath();
      ctx.moveTo(-0.45 * k, 0);
      ctx.lineTo(-0.15 * k, -0.15 * k);
      ctx.lineTo(0.4 * k, -0.15 * k);
      ctx.lineTo(0.4 * k, 0.15 * k);
      ctx.lineTo(-0.15 * k, 0.15 * k);
      ctx.closePath();
      fillStroke(ctx, '#6f7276', 0.04);
      ctx.beginPath();
      ctx.rect(0.2 * k, -0.05 * k, 0.08 * k, 0.1 * k);
      ctx.fillStyle = '#3d3f42';
      ctx.fill();
      break;
    }
    case 'sacks': {
      const n = 2 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.55);
        const cy = (r() - 0.5) * (h - 0.55);
        const rad = (0.2 + r() * 0.08) * s;
        lobed(ctx, cx, cy, rad, rad * 0.9, 6, seed + i, 0.1);
        fillStroke(ctx, '#d8c49a', 0.04);
        circle(ctx, cx, cy - rad * 0.35, 0.04, 0.03, '#8a6a3a', 0.015);
      }
      break;
    }
    case 'candles': {
      const n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.35);
        const cy = (r() - 0.5) * (h - 0.35);
        circle(ctx, cx, cy, 0.14, 0.14, 'rgba(255,210,90,0.18)', 0);
        circle(ctx, cx, cy, 0.06, 0.06, '#f6efdc', 0.02);
        circle(ctx, cx, cy, 0.022, 0.022, '#f39c12', 0);
      }
      break;
    }
    case 'hayBale': {
      const bw = w - 0.2;
      const bh = h - 0.3;
      shadow(ctx, () => { ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 0.08); }, 0.04, 0.06);
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 0.08);
      fillStroke(ctx, '#e1c56a', 0.04);
      ctx.beginPath();
      for (let i = 0; i < Math.round(bw * bh * 30); i++) {
        const x = (r() - 0.5) * (bw - 0.1);
        const y = (r() - 0.5) * (bh - 0.1);
        const a = (r() - 0.5) * 0.6;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * 0.1, y + Math.sin(a) * 0.1);
      }
      ctx.lineWidth = 0.012;
      ctx.strokeStyle = '#b8973c';
      ctx.stroke();
      line(ctx, [-bw / 4, -bh / 2, -bw / 4, bh / 2, bw / 4, -bh / 2, bw / 4, bh / 2], 0.025, '#7a5a2a');
      break;
    }
    case 'cart': {
      const along = h >= w;
      ctx.save();
      if (!along) ctx.rotate(-Math.PI / 2);
      const L = (along ? h : w) / 2;
      const W = (along ? w : h) / 2;
      const bedTop = -L + L * 0.55;
      // Shafts to the front
      line(ctx, [-W * 0.35, bedTop, -W * 0.25, -L + 0.05, W * 0.35, bedTop, W * 0.25, -L + 0.05], 0.05, '#7a4e2c');
      // Wheels
      for (const sx of [-1, 1]) for (const sy of [0.15, 0.75]) rect(ctx, sx * (W - 0.12) - 0.07, bedTop + (L * 2 - (bedTop + L)) * sy - 0.2, 0.14, 0.4, '#3a2b1b', 0.03);
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(-W + 0.2, bedTop, 2 * W - 0.4, L - bedTop - 0.05); }, 0.05, 0.07);
      rect(ctx, -W + 0.2, bedTop, 2 * W - 0.4, L - bedTop - 0.05, '#b98a5a', 0.05);
      ctx.beginPath();
      for (let y = bedTop + 0.25; y < L - 0.1; y += 0.25) {
        ctx.moveTo(-W + 0.22, y);
        ctx.lineTo(W - 0.22, y);
      }
      ctx.lineWidth = 0.018;
      ctx.strokeStyle = '#7d5634';
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'boat': {
      const along = h >= w;
      ctx.save();
      if (!along) ctx.rotate(-Math.PI / 2);
      const L = (along ? h : w) / 2 - 0.05;
      const W = (along ? w : h) / 2 - 0.12;
      const hull = () => {
        ctx.beginPath();
        ctx.moveTo(0, -L);
        ctx.quadraticCurveTo(W * 1.2, -L * 0.3, W, L * 0.85);
        ctx.lineTo(-W, L * 0.85);
        ctx.quadraticCurveTo(-W * 1.2, -L * 0.3, 0, -L);
        ctx.closePath();
      };
      shadow(ctx, hull, 0.05, 0.08);
      hull();
      fillStroke(ctx, '#9a6a42', 0.05);
      ctx.save();
      ctx.scale(0.8, 0.88);
      hull();
      ctx.restore();
      ctx.fillStyle = '#c49a6c';
      ctx.fill();
      line(ctx, [-W * 0.75, -L * 0.15, W * 0.75, -L * 0.15, -W * 0.8, L * 0.4, W * 0.8, L * 0.4], 0.05, '#7a4e2c');
      // Oars
      line(ctx, [-W * 0.7, L * 0.1, -W * 1.6, L * 0.3, W * 0.7, L * 0.1, W * 1.6, L * 0.3], 0.03, '#7a4e2c');
      ctx.restore();
      break;
    }

    // ---------------- nature & outdoors ----------------
    case 'mushrooms': {
      const n = 3 + Math.floor(r() * 3);
      const red = r() < 0.5;
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.35);
        const cy = (r() - 0.5) * (h - 0.35);
        const rad = (0.08 + r() * 0.08) * s;
        circle(ctx, cx, cy, rad, rad, red ? '#c0392b' : '#a7794a', 0.025);
        for (let d = 0; d < 3; d++) {
          const a = r() * Math.PI * 2;
          circle(ctx, cx + Math.cos(a) * rad * 0.5, cy + Math.sin(a) * rad * 0.5, rad * 0.16, rad * 0.16, '#fff6e6', 0);
        }
      }
      break;
    }
    case 'deadTree': {
      const branch = (x: number, y: number, a: number, len: number, lw: number, depth: number) => {
        const x2 = x + Math.cos(a) * len;
        const y2 = y + Math.sin(a) * len;
        line(ctx, [x, y, x2, y2], lw + 0.03);
        line(ctx, [x, y, x2, y2], lw, '#6e4a2c');
        if (depth > 0) {
          branch(x2, y2, a - 0.35 - r() * 0.3, len * 0.62, lw * 0.65, depth - 1);
          branch(x2, y2, a + 0.35 + r() * 0.3, len * 0.62, lw * 0.65, depth - 1);
        }
      };
      const n = 5 + Math.floor(r() * 2);
      const reach = Math.min(hw, hh) * 0.5;
      for (let i = 0; i < n; i++) branch(0, 0, (i / n) * Math.PI * 2 + r() * 0.4, reach, 0.07 * s, 2);
      circle(ctx, 0, 0, 0.12 * s, 0.12 * s, '#5e3d22', 0.035);
      break;
    }
    case 'crystals': {
      const colors = r() < 0.5 ? ['#9fd3f0', '#6fb5e0'] : ['#c7a6f0', '#9c78d8'];
      const n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.4);
        const cy = (r() - 0.5) * (h - 0.4);
        const len = (0.16 + r() * 0.14) * s;
        const wid = len * 0.45;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(r() * Math.PI);
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.lineTo(wid, -len * 0.4);
        ctx.lineTo(wid, len * 0.6);
        ctx.lineTo(0, len);
        ctx.lineTo(-wid, len * 0.6);
        ctx.lineTo(-wid, -len * 0.4);
        ctx.closePath();
        fillStroke(ctx, colors[i % 2], 0.025, '#2d3a55');
        line(ctx, [0, -len, 0, len], 0.012, 'rgba(255,255,255,0.8)');
        ctx.restore();
      }
      break;
    }
    case 'lilyPads': {
      const n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.35);
        const cy = (r() - 0.5) * (h - 0.35);
        const rad = (0.1 + r() * 0.08) * s;
        const a = r() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rad, a + 0.35, a + Math.PI * 2 - 0.35);
        ctx.closePath();
        fillStroke(ctx, '#6fa556', 0.02, '#3f6b30');
        if (i === 0 && r() < 0.6) circle(ctx, cx + rad * 0.2, cy, rad * 0.35, rad * 0.35, '#f2a7c3', 0.012);
      }
      break;
    }
    case 'bridge': {
      const along = w >= h;
      ctx.save();
      if (!along) ctx.rotate(Math.PI / 2);
      const L = (along ? w : h) / 2;
      const W = (along ? h : w) / 2 - 0.05;
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(-L, -W, 2 * L, 2 * W); }, 0.05, 0.08);
      ctx.beginPath();
      const planks = Math.max(4, Math.round(L * 2 * 4));
      for (let i = 0; i < planks; i++) {
        const x = -L + ((2 * L) / planks) * i;
        const jitter = (r() - 0.5) * 0.04;
        ctx.rect(x + 0.01, -W + 0.08 + jitter, (2 * L) / planks - 0.02, 2 * W - 0.16);
      }
      ctx.fillStyle = '#b88a58';
      ctx.fill();
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#5e3d22';
      ctx.stroke();
      // Rails
      line(ctx, [-L, -W + 0.05, L, -W + 0.05, -L, W - 0.05, L, W - 0.05], 0.09);
      line(ctx, [-L, -W + 0.05, L, -W + 0.05, -L, W - 0.05, L, W - 0.05], 0.05, '#7a4e2c');
      ctx.restore();
      break;
    }
  }
}
