/**
 * Winter and Christmas elements: snowy versions of the nature stamps, decorations and props.
 * Same conventions as nature.ts: drawn top-down in a w×h box centred on (0,0), in grid units,
 * with `seed` (the object's id) varying the details.
 */
import { drawNature, fillStroke, lobed, rngFor, rockPath, shadow, star } from './nature';
import { circle, flame, line, rect } from './tabletop';

const INK = '#151515';
const SNOW = '#fbfdff';
const SNOW_SHADE = '#d3e1ec';
const ICE_LINE = '#8fb2c9';
const BULBS = ['#e23b3b', '#f2c230', '#2f9e55', '#3a7be0', '#e86fc1'];
type Ctx = CanvasRenderingContext2D;
type Rnd = () => number;

export const WINTER_KINDS = [
  'christmasTree',
  'christmasLights',
  'presents',
  'wreath',
  'candyCane',
  'snowman',
  'sleigh',
  'fireplace',
  'gingerbreadHouse',
  'snowyTree',
  'snowyPine',
  'snowyBush',
  'snowyRock',
  'snowyHouse',
  'snowdrift',
  'snowballs',
  'frozenPond',
  'igloo',
  'snowflakes',
] as const;
export type WinterKind = (typeof WINTER_KINDS)[number];

/** Rotate so x runs along the longer side; fn gets the half length and half width. */
function alongLong(ctx: Ctx, w: number, h: number, fn: (L: number, W: number) => void) {
  ctx.save();
  if (h > w) ctx.rotate(Math.PI / 2);
  fn(Math.max(w, h) / 2, Math.min(w, h) / 2);
  ctx.restore();
}

/**
 * Snow lying on a shape: white clumps (with a blue-grey underside) clipped to `path`, heaviest
 * towards the top-left, then the outline redrawn so the shape stays crisp.
 */
function snowOn(ctx: Ctx, path: () => void, hw: number, hh: number, seed: string, amount = 0.7, lw = 0.05) {
  const r = rngFor(seed, 'snow');
  const clumps: [number, number, number][] = [[-0.3, -0.32, amount]];
  for (let i = 0; i < 3; i++) {
    const a = Math.PI * (0.9 + r() * 0.9); // smaller clumps on the upper-left side
    const d = 0.4 + r() * 0.3;
    clumps.push([Math.cos(a) * d, Math.sin(a) * d, (0.16 + r() * 0.12) * (amount / 0.7)]);
  }
  ctx.save();
  path();
  ctx.clip();
  for (const [shade, dx] of [[true, 0.05], [false, 0]] as const)
    clumps.forEach(([cx, cy, k], i) => {
      lobed(ctx, cx * hw + dx, cy * hh + dx, hw * k, hh * k, 8, `${seed}c${i}`, 0.22);
      ctx.fillStyle = shade ? SNOW_SHADE : SNOW;
      ctx.fill();
    });
  ctx.restore();
  path();
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** Scatter `n` points inside an ellipse (for ornaments, flakes…). */
function inEllipse(r: Rnd, rx: number, ry: number) {
  const a = r() * Math.PI * 2;
  const d = Math.sqrt(r());
  return { x: Math.cos(a) * rx * d, y: Math.sin(a) * ry * d };
}

function bow(ctx: Ctx, x: number, y: number, k: number, color: string) {
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sx * k * 1.2, y - k * 0.9, x + sx * k * 1.1, y);
    ctx.quadraticCurveTo(x + sx * k * 1.2, y + k * 0.9, x, y);
    fillStroke(ctx, color, 0.025);
  }
  circle(ctx, x, y, k * 0.3, k * 0.3, color, 0.025);
}

function snowflake(ctx: Ctx, x: number, y: number, k: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI) / 3;
    const dx = Math.cos(a) * k;
    const dy = Math.sin(a) * k;
    ctx.moveTo(x - dx, y - dy);
    ctx.lineTo(x + dx, y + dy);
  }
}

export function drawWinter(ctx: Ctx, kind: WinterKind, w: number, h: number, seed: string) {
  const s = Math.min(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const r = rngFor(seed, kind);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);

  switch (kind) {
    // ---------------- Christmas ----------------
    case 'christmasTree': {
      const rot = r() * Math.PI;
      const pts = 12 + Math.floor(r() * 4);
      shadow(ctx, () => star(ctx, 0, 0, hw * 0.95, hh * 0.95, pts, 0.72, rot), 0.08 * s, 0.1 * s);
      const layers: [number, string][] = [
        [0.95, '#2f6b3f'],
        [0.7, '#3c7f4b'],
        [0.45, '#4b9358'],
      ];
      layers.forEach(([k, c], i) => {
        star(ctx, 0, 0, hw * k, hh * k, pts - i * 2, 0.7, rot + i * 0.3);
        fillStroke(ctx, c, 0.035);
      });
      // Gold garland spiralling in to the top.
      ctx.beginPath();
      for (let t = 0; t <= 1.001; t += 0.02) {
        const a = rot + t * Math.PI * 5;
        const d = 0.82 - t * 0.72;
        const x = Math.cos(a) * hw * d;
        const y = Math.sin(a) * hh * d;
        if (t) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.lineWidth = 0.035;
      ctx.strokeStyle = '#e8c04a';
      ctx.setLineDash([0.07, 0.05]);
      ctx.stroke();
      ctx.setLineDash([]);
      // Baubles
      const n = Math.round(9 * s * s);
      for (let i = 0; i < n; i++) {
        const p = inEllipse(r, hw * 0.78, hh * 0.78);
        const k = 0.045 + r() * 0.03;
        circle(ctx, p.x, p.y, k, k, BULBS[Math.floor(r() * BULBS.length)], 0.018);
        circle(ctx, p.x - k * 0.35, p.y - k * 0.35, k * 0.3, k * 0.3, 'rgba(255,255,255,0.8)', 0);
      }
      // Star on top (the centre, seen from above).
      star(ctx, 0, 0, 0.16 * s, 0.16 * s, 5, 0.45, -Math.PI / 2);
      fillStroke(ctx, '#f6cf3a', 0.03);
      break;
    }
    case 'christmasLights': {
      alongLong(ctx, w, h, (L, W) => {
        const n = Math.max(3, Math.round(L * 2 * 3));
        const amp = Math.min(W * 0.45, 0.12);
        const yAt = (x: number) => Math.sin(((x + L) / (2 * L)) * Math.PI * (n / 2)) * amp;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const x = -L + 0.08 + ((2 * L - 0.16) * i) / 60;
          if (i) ctx.lineTo(x, yAt(x));
          else ctx.moveTo(x, yAt(x));
        }
        ctx.lineWidth = 0.025;
        ctx.strokeStyle = '#2d3a2d';
        ctx.stroke();
        const start = Math.floor(r() * BULBS.length);
        for (let i = 0; i < n; i++) {
          const x = -L + 0.08 + ((2 * L - 0.16) * (i + 0.5)) / n;
          const y = yAt(x);
          const c = BULBS[(start + i) % BULBS.length];
          // Soft glow, then the bulb.
          ctx.beginPath();
          ctx.arc(x, y, 0.12, 0, Math.PI * 2);
          ctx.globalAlpha = 0.25;
          ctx.fillStyle = c;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.ellipse(x, y, 0.045, 0.065, 0, 0, Math.PI * 2);
          fillStroke(ctx, c, 0.018);
        }
      });
      break;
    }
    case 'presents': {
      const n = 2 + Math.floor(r() * 3);
      const colors = ['#d23c3c', '#2f8f55', '#3a6fd0', '#e0b43a', '#9b59b6'];
      for (let i = 0; i < n; i++) {
        const bw = (0.28 + r() * 0.2) * s;
        const bh = (0.28 + r() * 0.2) * s;
        const cx = (r() - 0.5) * (w - bw - 0.15);
        const cy = (r() - 0.5) * (h - bh - 0.15);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((r() - 0.5) * 0.8);
        shadow(ctx, () => { ctx.beginPath(); ctx.rect(-bw / 2, -bh / 2, bw, bh); }, 0.03, 0.04);
        const box = colors[Math.floor(r() * colors.length)];
        rect(ctx, -bw / 2, -bh / 2, bw, bh, box, 0.03);
        const ribbon = box === '#e0b43a' ? '#d23c3c' : '#f3d36b';
        ctx.fillStyle = ribbon;
        ctx.fillRect(-bw / 2, -bw * 0.06, bw, bw * 0.12);
        ctx.fillRect(-bw * 0.06, -bh / 2, bw * 0.12, bh);
        bow(ctx, 0, 0, Math.min(bw, bh) * 0.18, ribbon);
        ctx.restore();
      }
      break;
    }
    case 'wreath': {
      const R = s * 0.4;
      shadow(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, R + 0.06 * s, 0, Math.PI * 2); }, 0.04, 0.05);
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.lineWidth = 0.22 * s;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.18 * s;
      ctx.strokeStyle = '#2f6b3f';
      ctx.stroke();
      // Needle tufts and berries around the ring.
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.2;
        const x = Math.cos(a) * R;
        const y = Math.sin(a) * R;
        star(ctx, x, y, 0.08 * s, 0.08 * s, 5, 0.5, a);
        ctx.fillStyle = i % 2 ? '#3f8a52' : '#285e37';
        ctx.fill();
        if (r() < 0.45) circle(ctx, x + 0.03 * s, y, 0.03 * s, 0.03 * s, '#d42f2f', 0.012);
      }
      bow(ctx, 0, R, 0.1 * s, '#d42f2f');
      break;
    }
    case 'candyCane': {
      ctx.save();
      ctx.rotate((r() - 0.5) * 0.6);
      const k = s * 0.8;
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(-0.12 * k, 0.5 * k);
        ctx.lineTo(-0.12 * k, -0.2 * k);
        ctx.arc(0.08 * k, -0.2 * k, 0.2 * k, Math.PI, 0);
        ctx.lineTo(0.28 * k, -0.08 * k);
      };
      path();
      ctx.lineWidth = 0.16 * k;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 0.11 * k;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.setLineDash([0.06 * k, 0.06 * k]);
      ctx.strokeStyle = '#d93636';
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      break;
    }
    case 'snowman': {
      const k = s;
      const tilt = (r() - 0.5) * 0.6;
      ctx.save();
      ctx.rotate(tilt);
      shadow(ctx, () => { ctx.beginPath(); ctx.arc(0, 0.12 * k, 0.4 * k, 0, Math.PI * 2); }, 0.06, 0.07);
      // Stick arms
      line(ctx, [-0.2 * k, -0.02 * k, -0.47 * k, -0.18 * k, 0.2 * k, -0.02 * k, 0.47 * k, -0.2 * k], 0.035, '#6b4a2b');
      circle(ctx, 0, 0.12 * k, 0.36 * k, 0.36 * k, SNOW, 0.04);
      circle(ctx, 0.06 * k, 0.18 * k, 0.24 * k, 0.24 * k, SNOW_SHADE, 0);
      circle(ctx, 0, 0.12 * k, 0.36 * k, 0.36 * k, null, 0.04);
      circle(ctx, 0, -0.06 * k, 0.25 * k, 0.25 * k, SNOW, 0.035);
      for (const y of [-0.1, 0.02]) circle(ctx, 0, y * k, 0.025 * k, 0.025 * k, INK, 0);
      // Scarf, head, carrot nose.
      circle(ctx, 0, -0.22 * k, 0.19 * k, 0.19 * k, '#d23c3c', 0.03);
      circle(ctx, 0, -0.24 * k, 0.16 * k, 0.16 * k, SNOW, 0.03);
      ctx.beginPath();
      ctx.moveTo(-0.025 * k, -0.24 * k);
      ctx.lineTo(0.025 * k, -0.24 * k);
      ctx.lineTo(0, -0.44 * k);
      ctx.closePath();
      fillStroke(ctx, '#f08a24', 0.015);
      ctx.restore();
      break;
    }
    case 'sleigh': {
      alongLong(ctx, w, h, (L, W) => {
        const bw = W * 0.8;
        shadow(ctx, () => { ctx.beginPath(); ctx.roundRect(-L * 0.75, -bw, L * 1.5, bw * 2, 0.15); }, 0.08, 0.1);
        // Runners curling up at the front (+x).
        for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-L * 0.85, sy * W * 0.85);
          ctx.lineTo(L * 0.7, sy * W * 0.85);
          ctx.arc(L * 0.7, sy * W * 0.6, W * 0.25, Math.PI / 2 * sy, -Math.PI / 2 * sy, sy > 0);
          ctx.lineWidth = 0.06;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.lineWidth = 0.035;
          ctx.strokeStyle = '#d9b44a';
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.roundRect(-L * 0.75, -bw, L * 1.4, bw * 2, [0.12, 0.35 * W, 0.35 * W, 0.12]);
        fillStroke(ctx, '#c8312f', 0.05);
        // Seat and gold trim.
        rect(ctx, -L * 0.05, -bw * 0.8, L * 0.25, bw * 1.6, '#7e1f1e', 0.03);
        ctx.beginPath();
        ctx.roundRect(-L * 0.68, -bw * 0.85, L * 1.25, bw * 1.7, 0.1);
        ctx.lineWidth = 0.025;
        ctx.strokeStyle = '#e8c04a';
        ctx.stroke();
        // Sack of presents in the back.
        lobed(ctx, -L * 0.42, 0, L * 0.24, bw * 0.7, 6, seed + 'sack', 0.15);
        fillStroke(ctx, '#a9824f', 0.035);
        for (const [dx, dy, c] of [[-0.5, -0.3, '#2f8f55'], [-0.32, 0.25, '#3a6fd0']] as const)
          rect(ctx, L * dx - 0.07, bw * dy - 0.07, 0.14, 0.14, c, 0.02);
      });
      break;
    }
    case 'fireplace': {
      alongLong(ctx, w, h, (L, W) => {
        const fw = W * 1.7;
        rect(ctx, -L + 0.05, -W + 0.05, 2 * L - 0.1, fw, '#a9a39a', 0.05);
        // Stone courses
        ctx.beginPath();
        for (let y = -W + 0.05 + 0.2; y < -W + 0.05 + fw - 0.05; y += 0.2) {
          ctx.moveTo(-L + 0.05, y);
          ctx.lineTo(L - 0.05, y);
        }
        for (let x = -L + 0.3; x < L - 0.1; x += 0.35) {
          ctx.moveTo(x, -W + 0.05);
          ctx.lineTo(x, -W + 0.25);
        }
        ctx.lineWidth = 0.015;
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.stroke();
        // Firebox with flames
        const bx = L * 0.45;
        rect(ctx, -bx, -W * 0.25, 2 * bx, W * 0.95, '#2b2420', 0.04);
        for (let i = 0; i < 3; i++) flame(ctx, (i - 1) * bx * 0.5, W * 0.25, 0.11 * s, r() * 2);
        // Stockings hung along the mantel edge.
        const n = Math.max(2, Math.round(L * 2));
        for (let i = 0; i < n; i++) {
          const x = -L + 0.2 + ((2 * L - 0.4) * (i + 0.5)) / n;
          const y = W - 0.08;
          ctx.beginPath();
          ctx.moveTo(x - 0.06, y - 0.18);
          ctx.lineTo(x + 0.06, y - 0.18);
          ctx.lineTo(x + 0.06, y - 0.02);
          ctx.quadraticCurveTo(x + 0.06, y + 0.08, x + 0.16, y + 0.06);
          ctx.lineTo(x + 0.15, y - 0.02);
          ctx.lineTo(x + 0.08, y);
          ctx.lineTo(x - 0.06, y - 0.02);
          ctx.closePath();
          fillStroke(ctx, i % 2 ? '#2f8f55' : '#d23c3c', 0.02);
          rect(ctx, x - 0.07, y - 0.22, 0.14, 0.06, '#fff', 0.015);
        }
      });
      break;
    }
    case 'gingerbreadHouse': {
      const x0 = -hw + 0.1;
      const y0 = -hh + 0.1;
      const rw = w - 0.2;
      const rh = h - 0.2;
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(x0, y0, rw, rh); }, 0.08, 0.1);
      ctx.beginPath();
      ctx.rect(x0, y0, rw, rh / 2);
      ctx.fillStyle = '#b8743d';
      ctx.fill();
      ctx.beginPath();
      ctx.rect(x0, 0, rw, rh / 2);
      ctx.fillStyle = '#9c5f2e';
      ctx.fill();
      // Icing: scalloped eaves and ridge.
      ctx.beginPath();
      const sc = Math.max(4, Math.round(rw * 5));
      for (const ey of [y0 + 0.06, y0 + rh - 0.06]) {
        for (let i = 0; i < sc; i++) {
          const x = x0 + (rw * (i + 0.5)) / sc;
          ctx.moveTo(x + rw / sc / 2, ey);
          ctx.arc(x, ey, rw / sc / 2, 0, Math.PI, ey > 0);
        }
      }
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + rw, 0);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(x0, y0, rw, rh);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Gumdrops
      for (let i = 0; i < Math.round(8 * s); i++) {
        const x = x0 + 0.15 + r() * (rw - 0.3);
        const y = (r() < 0.5 ? -1 : 1) * (0.12 + r() * (rh / 2 - 0.28));
        circle(ctx, x, y, 0.05, 0.05, BULBS[Math.floor(r() * BULBS.length)], 0.015);
      }
      break;
    }

    // ---------------- snowy nature ----------------
    case 'snowyTree': {
      drawNature(ctx, 'tree', w, h, seed);
      const t = rngFor(seed, 'tree');
      const lobes = 9 + Math.floor(t() * 4);
      snowOn(ctx, () => lobed(ctx, 0, 0, hw * 0.92, hh * 0.92, lobes, seed), hw, hh, seed, 0.55);
      break;
    }
    case 'snowyPine': {
      const rot = r() * Math.PI;
      const pts = 12 + Math.floor(r() * 5);
      shadow(ctx, () => star(ctx, 0, 0, hw * 0.95, hh * 0.95, pts, 0.72, rot), 0.08 * s, 0.1 * s);
      const layers: [number, string][] = [
        [0.95, '#4f7d5a'],
        [0.68, '#5f8f63'],
        [0.4, '#71a26c'],
      ];
      layers.forEach(([k, c], i) => {
        const path = () => star(ctx, 0, 0, hw * k, hh * k, pts - i * 2, 0.7, rot + i * 0.3);
        path();
        ctx.fillStyle = c;
        ctx.fill();
        // Snow on every tier, leaving green showing along the lower-right edge.
        ctx.save();
        path();
        ctx.clip();
        star(ctx, -0.07 * s * k, -0.08 * s * k, hw * k * 0.85, hh * k * 0.85, pts - i * 2, 0.62, rot + i * 0.3);
        ctx.fillStyle = SNOW_SHADE;
        ctx.fill();
        star(ctx, -0.1 * s * k, -0.11 * s * k, hw * k * 0.75, hh * k * 0.75, pts - i * 2, 0.6, rot + i * 0.3);
        ctx.fillStyle = SNOW;
        ctx.fill();
        ctx.restore();
        path();
        ctx.lineWidth = 0.035;
        ctx.strokeStyle = INK;
        ctx.stroke();
      });
      circle(ctx, 0, 0, 0.04 * s, 0.04 * s, '#4a3420', 0);
      break;
    }
    case 'snowyBush': {
      drawNature(ctx, 'bush', w, h, seed);
      const t = rngFor(seed, 'bush');
      const lobes = 7 + Math.floor(t() * 3);
      snowOn(ctx, () => lobed(ctx, 0, 0, hw * 0.82, hh * 0.82, lobes, seed, 0.18), hw, hh, seed, 0.5, 0.045);
      break;
    }
    case 'snowyRock': {
      drawNature(ctx, 'rock', w, h, seed);
      const t = rngFor(seed, 'rock');
      const n = 7 + Math.floor(t() * 3);
      snowOn(ctx, () => rockPath(ctx, 0, 0, hw * 0.85, hh * 0.8, rngFor(seed, 'rock'), n), hw, hh, seed, 0.5);
      break;
    }
    case 'snowyHouse': {
      drawNature(ctx, 'house', w, h, seed);
      const x0 = -hw + 0.06;
      const y0 = -hh + 0.06;
      const rw = w - 0.12;
      const rh = h - 0.12;
      const alongX = rw >= rh;
      // Snow covers the roof, stopping just short of the eaves with a wavy edge.
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, rw, rh);
      ctx.clip();
      for (const [half, fill] of [[-1, SNOW], [1, '#e1eaf2']] as const) {
        ctx.beginPath();
        const inset = 0.22; // red tiles show along the eaves
        const n = Math.max(6, Math.round((alongX ? rw : rh) * 4));
        if (alongX) {
          const edge = half * (rh / 2 - inset);
          ctx.moveTo(x0, 0);
          ctx.lineTo(x0, edge);
          for (let i = 0; i < n; i++) {
            const xa = x0 + (rw * (i + 0.5)) / n;
            const xb = x0 + (rw * (i + 1)) / n;
            ctx.quadraticCurveTo(xa, edge + half * (0.05 + r() * 0.04), xb, edge);
          }
          ctx.lineTo(x0 + rw, 0);
        } else {
          const edge = half * (rw / 2 - inset);
          ctx.moveTo(0, y0);
          ctx.lineTo(edge, y0);
          for (let i = 0; i < n; i++) {
            const ya = y0 + (rh * (i + 0.5)) / n;
            const yb = y0 + (rh * (i + 1)) / n;
            ctx.quadraticCurveTo(edge + half * (0.05 + r() * 0.04), ya, edge, yb);
          }
          ctx.lineTo(0, y0 + rh);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 0.02;
        ctx.strokeStyle = ICE_LINE;
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.rect(x0, y0, rw, rh);
      if (alongX) { ctx.moveTo(x0, 0); ctx.lineTo(x0 + rw, 0); }
      else { ctx.moveTo(0, y0); ctx.lineTo(0, y0 + rh); }
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Chimney (same spot as the plain house), capped with snow.
      const t = rngFor(seed, 'house');
      const cs = 0.28;
      const cx = alongX ? x0 + rw * (0.2 + t() * 0.6) : rw * 0.22;
      const cy = alongX ? -rh * 0.22 : y0 + rh * (0.2 + t() * 0.6);
      rect(ctx, cx - cs / 2, cy - cs / 2, cs, cs, '#8f8a84', 0.035);
      circle(ctx, cx - 0.02, cy - 0.02, cs * 0.32, cs * 0.28, SNOW, 0.015);
      break;
    }
    case 'snowdrift': {
      const lobes = 7 + Math.floor(r() * 3);
      lobed(ctx, 0.04, 0.05, hw * 0.9, hh * 0.85, lobes, seed, 0.2);
      ctx.fillStyle = 'rgba(80,110,140,0.12)';
      ctx.fill();
      lobed(ctx, 0, 0, hw * 0.9, hh * 0.85, lobes, seed, 0.2);
      fillStroke(ctx, SNOW, 0.03, ICE_LINE);
      lobed(ctx, hw * 0.15, hh * 0.18, hw * 0.5, hh * 0.45, 6, seed + 's', 0.25);
      ctx.fillStyle = SNOW_SHADE;
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const p = inEllipse(r, hw * 0.55, hh * 0.5);
        ctx.moveTo(p.x - 0.12 * s, p.y);
        ctx.quadraticCurveTo(p.x, p.y - 0.06 * s, p.x + 0.12 * s, p.y);
      }
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = ICE_LINE;
      ctx.stroke();
      break;
    }
    case 'snowballs': {
      const n = 3 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const k = (0.08 + r() * 0.07) * s;
        const x = (r() - 0.5) * (w - 0.4);
        const y = (r() - 0.5) * (h - 0.4);
        circle(ctx, x + 0.03, y + 0.04, k, k, 'rgba(0,0,0,0.12)', 0);
        circle(ctx, x, y, k, k, SNOW, 0.025);
        circle(ctx, x + k * 0.25, y + k * 0.25, k * 0.55, k * 0.55, SNOW_SHADE, 0);
        circle(ctx, x, y, k, k, null, 0.025);
      }
      break;
    }
    case 'frozenPond': {
      const lobes = 7 + Math.floor(r() * 3);
      lobed(ctx, 0, 0, hw * 0.95, hh * 0.92, lobes, seed, 0.12);
      fillStroke(ctx, SNOW, 0.03, ICE_LINE);
      const ice = () => lobed(ctx, 0, 0, hw * 0.82, hh * 0.78, lobes, seed + 'i', 0.12);
      ice();
      fillStroke(ctx, '#c9e4f1', 0.04);
      ctx.save();
      ice();
      ctx.clip();
      lobed(ctx, -hw * 0.2, -hh * 0.2, hw * 0.45, hh * 0.4, 6, seed + 'h', 0.2);
      ctx.fillStyle = '#e4f3fa';
      ctx.fill();
      // Cracks radiating from a point.
      const ox = (r() - 0.5) * hw * 0.6;
      const oy = (r() - 0.5) * hh * 0.6;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        let x = ox;
        let y = oy;
        let a = r() * Math.PI * 2;
        ctx.moveTo(x, y);
        for (let j = 0; j < 4; j++) {
          a += (r() - 0.5) * 0.8;
          x += Math.cos(a) * 0.25 * s;
          y += Math.sin(a) * 0.25 * s;
          ctx.lineTo(x, y);
        }
      }
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#6f9ab5';
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'igloo': {
      const R = s * 0.4;
      // Entrance tunnel towards +y.
      shadow(ctx, () => { ctx.beginPath(); ctx.arc(0, -0.04, R, 0, Math.PI * 2); ctx.rect(-R * 0.35, 0, R * 0.7, R * 1.2); }, 0.06, 0.08);
      rect(ctx, -R * 0.35, R * 0.4, R * 0.7, R * 0.75, SNOW, 0.04);
      rect(ctx, -R * 0.2, R * 0.95, R * 0.4, R * 0.2, '#2b3440', 0.02);
      circle(ctx, 0, -0.04, R, R, SNOW, 0.05);
      circle(ctx, R * 0.15, R * 0.11, R * 0.75, R * 0.75, SNOW_SHADE, 0);
      circle(ctx, -R * 0.08, -R * 0.12, R * 0.6, R * 0.6, SNOW, 0);
      // Ice blocks: rings with staggered joints.
      ctx.beginPath();
      for (let ring = 1; ring <= 3; ring++) {
        const rr = (R * ring) / 3.4;
        ctx.moveTo(rr, -0.04);
        ctx.arc(0, -0.04, rr, 0, Math.PI * 2);
        if (ring === 1) continue; // the top cap is one block
        const n = 4 + ring * 3;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + ring * 0.4;
          const r0 = (R * (ring - 1)) / 3.4;
          ctx.moveTo(Math.cos(a) * r0, -0.04 + Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * rr, -0.04 + Math.sin(a) * rr);
        }
      }
      ctx.lineWidth = 0.018;
      ctx.strokeStyle = ICE_LINE;
      ctx.stroke();
      circle(ctx, 0, -0.04, R, R, null, 0.05);
      break;
    }
    case 'snowflakes': {
      const n = Math.round(w * h * 5);
      ctx.lineWidth = 0.018;
      ctx.strokeStyle = '#5f86a3';
      for (let i = 0; i < n; i++) {
        const x = (r() - 0.5) * (w - 0.15);
        const y = (r() - 0.5) * (h - 0.15);
        if (r() < 0.4) {
          snowflake(ctx, x, y, 0.06 + r() * 0.05, r());
          ctx.lineWidth = 0.022;
          ctx.stroke();
        } else circle(ctx, x, y, 0.035, 0.035, SNOW, 0.016, '#5f86a3');
      }
      break;
    }
  }
}
