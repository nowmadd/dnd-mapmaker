/**
 * Third batch of procedural elements: dungeon hazards, graveyard, biomes, town buildings,
 * furniture and creature tokens. Same conventions as nature.ts / tabletop.ts.
 */
import { fillStroke, lobed, rngFor, rockPath, shadow, star } from './nature';
import { circle, flame, line, rect } from './tabletop';

const INK = '#151515';
type Ctx = CanvasRenderingContext2D;

export const EXTRA_KINDS = [
  // dungeon
  'portcullis',
  'spikes',
  'stalagmites',
  'chains',
  'torch',
  'grate',
  'pressurePlate',
  'teleporter',
  'tombstone',
  'grave',
  'chestOpen',
  // nature
  'palm',
  'cactus',
  'hedge',
  'crops',
  'caveEntrance',
  'standingStone',
  'puddle',
  // buildings
  'tower',
  'windmill',
  'marketStall',
  'dock',
  'signpost',
  // props
  'desk',
  'wardrobe',
  'lantern',
  'potionShelf',
  // tokens
  'tokenHero',
  'tokenMonster',
  'tokenNpc',
] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];

/** Do something along the longer side: rotates the context so x runs along it. */
function alongLong(ctx: Ctx, w: number, h: number, fn: (L: number, W: number) => void) {
  ctx.save();
  if (h > w) ctx.rotate(Math.PI / 2);
  fn(Math.max(w, h) / 2, Math.min(w, h) / 2);
  ctx.restore();
}

function token(ctx: Ctx, w: number, h: number, ring: string, fill: string, glyph: 'sword' | 'claw' | 'dot') {
  const rx = w / 2 - 0.08;
  const ry = h / 2 - 0.08;
  shadow(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); }, 0.04, 0.06);
  circle(ctx, 0, 0, rx, ry, ring, 0.04);
  circle(ctx, 0, 0, rx * 0.8, ry * 0.8, fill, 0.03);
  const k = Math.min(rx, ry) * 0.5;
  if (glyph === 'sword') {
    line(ctx, [-k * 0.7, k * 0.7, k * 0.7, -k * 0.7], 0.06, '#fff');
    line(ctx, [-k * 0.55, k * 0.15, -k * 0.15, k * 0.55], 0.06, '#fff');
  } else if (glyph === 'claw') {
    for (const dx of [-0.35, 0, 0.35]) line(ctx, [dx * k - k * 0.2, -k * 0.7, dx * k + k * 0.2, k * 0.7], 0.05, '#fff');
  } else {
    circle(ctx, 0, -k * 0.25, k * 0.32, k * 0.32, '#fff', 0);
    ctx.beginPath();
    ctx.ellipse(0, k * 0.55, k * 0.6, k * 0.35, 0, Math.PI, 0);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
}

export function drawExtra(ctx: Ctx, kind: ExtraKind, w: number, h: number, seed: string) {
  const s = Math.min(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const r = rngFor(seed, kind);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);

  switch (kind) {
    // ---------------- dungeon ----------------
    case 'portcullis': {
      // Sits on a wall edge like a door: iron grid across the gap.
      const dw = w - 0.1;
      const dh = Math.min(0.3, h);
      rect(ctx, -dw / 2, -dh / 2, dw, dh, '#d8d8d8', 0.05);
      ctx.beginPath();
      const n = Math.max(3, Math.round(dw * 6));
      for (let i = 1; i < n; i++) {
        const x = -dw / 2 + (dw * i) / n;
        ctx.moveTo(x, -dh / 2);
        ctx.lineTo(x, dh / 2);
      }
      ctx.moveTo(-dw / 2, 0);
      ctx.lineTo(dw / 2, 0);
      ctx.lineWidth = 0.035;
      ctx.strokeStyle = '#3a3a3a';
      ctx.stroke();
      break;
    }
    case 'spikes': {
      rect(ctx, -hw + 0.08, -hh + 0.08, w - 0.16, h - 0.16, '#9a958d', 0.04);
      const nx = Math.max(2, Math.round(w * 3));
      const ny = Math.max(2, Math.round(h * 3));
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          const cx = -hw + 0.08 + ((w - 0.16) * (i + 0.5)) / nx;
          const cy = -hh + 0.08 + ((h - 0.16) * (j + 0.5)) / ny;
          star(ctx, cx, cy, 0.09, 0.09, 4, 0.35, Math.PI / 4);
          fillStroke(ctx, '#e3e3e3', 0.02);
        }
      break;
    }
    case 'stalagmites': {
      const n = 3 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const cx = (r() - 0.5) * (w - 0.4);
        const cy = (r() - 0.5) * (h - 0.4);
        const rad = (0.1 + r() * 0.12) * s;
        circle(ctx, cx + 0.04, cy + 0.05, rad, rad, 'rgba(0,0,0,0.13)', 0);
        circle(ctx, cx, cy, rad, rad, '#a8a299', 0.035);
        circle(ctx, cx - rad * 0.15, cy - rad * 0.15, rad * 0.55, rad * 0.55, '#c4bfb6', 0);
        circle(ctx, cx - rad * 0.25, cy - rad * 0.25, rad * 0.18, rad * 0.18, '#e2ded7', 0);
      }
      break;
    }
    case 'chains': {
      const links = Math.max(4, Math.round(Math.max(w, h) * 5));
      alongLong(ctx, w, h, (L) => {
        for (let i = 0; i < links; i++) {
          const x = -L + 0.1 + ((2 * L - 0.2) * (i + 0.5)) / links;
          const vertical = i % 2 === 1;
          circle(ctx, x, 0, vertical ? 0.03 : 0.09, vertical ? 0.08 : 0.05, null, 0.035, '#555');
        }
        circle(ctx, -L + 0.08, 0, 0.07, 0.07, '#444', 0.03);
      });
      break;
    }
    case 'torch': {
      circle(ctx, 0, 0, 0.3 * s, 0.3 * s, 'rgba(255,190,70,0.22)', 0);
      rect(ctx, -0.05 * s, -0.02 * s, 0.1 * s, 0.25 * s, '#7a4e2c', 0.025);
      flame(ctx, 0, -0.08 * s, 0.13 * s, r());
      break;
    }
    case 'grate': {
      const gw = w - 0.2;
      const gh = h - 0.2;
      rect(ctx, -gw / 2, -gh / 2, gw, gh, '#2a2a2a', 0.05);
      ctx.beginPath();
      const n = Math.max(3, Math.round(gw * 5));
      for (let i = 1; i < n; i++) {
        const x = -gw / 2 + (gw * i) / n;
        ctx.moveTo(x, -gh / 2);
        ctx.lineTo(x, gh / 2);
      }
      ctx.lineWidth = 0.04;
      ctx.strokeStyle = '#8a8a8a';
      ctx.stroke();
      break;
    }
    case 'pressurePlate': {
      const pw = w - 0.3;
      const ph = h - 0.3;
      rect(ctx, -pw / 2, -ph / 2, pw, ph, '#bdb8af', 0.035);
      ctx.beginPath();
      ctx.rect(-pw / 2 + 0.06, -ph / 2 + 0.06, pw - 0.12, ph - 0.12);
      ctx.setLineDash([0.05, 0.04]);
      ctx.lineWidth = 0.02;
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'teleporter': {
      const rx = hw * 0.9;
      const ry = hh * 0.9;
      circle(ctx, 0, 0, rx, ry, 'rgba(70,160,230,0.15)', 0.04, '#2f7fc1');
      circle(ctx, 0, 0, rx * 0.65, ry * 0.65, null, 0.025, '#2f7fc1');
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a0 = (i / 3) * Math.PI * 2;
        for (let t = 0; t <= 20; t++) {
          const a = a0 + t * 0.12;
          const k = 0.1 + (t / 20) * 0.55;
          const x = Math.cos(a) * rx * k;
          const y = Math.sin(a) * ry * k;
          if (t) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
      }
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = '#4fb0e8';
      ctx.stroke();
      break;
    }
    case 'tombstone': {
      const tw = w * 0.55;
      const th = h * 0.3;
      shadow(ctx, () => { ctx.beginPath(); ctx.roundRect(-tw / 2, -th / 2, tw, th, [th / 2, th / 2, 0.02, 0.02]); }, 0.04, 0.06);
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -th / 2, tw, th, [th / 2, th / 2, 0.02, 0.02]);
      fillStroke(ctx, '#bdb8af', 0.04);
      line(ctx, [-tw * 0.25, 0, tw * 0.25, 0], 0.02, '#6d685f');
      break;
    }
    case 'grave': {
      // Headstone at the top of the long side, a mound of earth below.
      const along = h >= w;
      ctx.save();
      if (!along) ctx.rotate(-Math.PI / 2);
      const L = (along ? h : w) / 2;
      const W = (along ? w : h) / 2;
      ctx.beginPath();
      ctx.roundRect(-W * 0.7, -L + 0.45, W * 1.4, 2 * L - 0.55, 0.2);
      fillStroke(ctx, '#9b7d58', 0.035);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const x = (r() - 0.5) * W * 1.1;
        const y = -L + 0.6 + r() * (2 * L - 0.85);
        ctx.moveTo(x + 0.025, y);
        ctx.arc(x, y, 0.025, 0, Math.PI * 2);
      }
      ctx.fillStyle = '#6e5538';
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-W * 0.55, -L + 0.08, W * 1.1, 0.28, [0.14, 0.14, 0.02, 0.02]);
      fillStroke(ctx, '#bdb8af', 0.04);
      ctx.restore();
      break;
    }
    case 'chestOpen': {
      const cw = w * 0.7;
      const ch = h * 0.4;
      rect(ctx, -cw / 2, -ch / 2 - ch * 0.55, cw, ch * 0.55, '#a5824f', 0.04); // lid, flipped back
      rect(ctx, -cw / 2, -ch / 2, cw, ch, '#c9a46a', 0.05);
      rect(ctx, -cw / 2 + 0.06, -ch / 2 + 0.06, cw - 0.12, ch - 0.12, '#5a3e22', 0.02);
      for (let i = 0; i < 7; i++)
        circle(ctx, (r() - 0.5) * (cw - 0.2), (r() - 0.5) * (ch - 0.2), 0.045, 0.045, '#e8c34c', 0.012, '#8a6a12');
      break;
    }

    // ---------------- nature ----------------
    case 'palm': {
      const fronds = 6 + Math.floor(r() * 3);
      const rad = Math.min(hw, hh) * 0.95;
      const off = r() * Math.PI;
      for (let i = 0; i < fronds; i++) {
        const a = off + (i / fronds) * Math.PI * 2;
        const tipX = Math.cos(a) * rad;
        const tipY = Math.sin(a) * rad;
        const nx = -Math.sin(a) * rad * 0.22;
        const ny = Math.cos(a) * rad * 0.22;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(tipX * 0.5 + nx, tipY * 0.5 + ny, tipX, tipY);
        ctx.quadraticCurveTo(tipX * 0.5 - nx, tipY * 0.5 - ny, 0, 0);
        fillStroke(ctx, i % 2 ? '#6fa04d' : '#82b35c', 0.03, '#3d6128');
        line(ctx, [0, 0, tipX * 0.92, tipY * 0.92], 0.015, '#3d6128');
      }
      circle(ctx, 0, 0, 0.09 * s, 0.09 * s, '#7a5a35', 0.025);
      break;
    }
    case 'cactus': {
      const arm = (x: number, y: number, len: number, a: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.roundRect(-0.08 * s, -len, 0.16 * s, len, 0.08 * s);
        fillStroke(ctx, '#6c9a4f', 0.03, '#2f4f20');
        ctx.restore();
      };
      circle(ctx, 0, 0, 0.17 * s, 0.17 * s, '#7aaa5a', 0.035, '#2f4f20');
      arm(0, 0, 0.35 * s, -0.4 - r() * 0.3);
      arm(0, 0, 0.3 * s, 2.3 + r() * 0.4);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * 0.1 * s, Math.sin(a) * 0.1 * s);
        ctx.lineTo(Math.cos(a) * 0.15 * s, Math.sin(a) * 0.15 * s);
      }
      ctx.lineWidth = 0.012;
      ctx.strokeStyle = '#f2ecd0';
      ctx.stroke();
      break;
    }
    case 'hedge': {
      alongLong(ctx, w, h, (L, W) => {
        const n = Math.max(2, Math.round(L * 2.5));
        for (let i = 0; i < n; i++) {
          const cx = -L + W * 0.8 + ((2 * L - W * 1.6) * i) / Math.max(1, n - 1);
          lobed(ctx, cx, 0, W * 0.9, W * 0.85, 7, seed + i, 0.16);
          fillStroke(ctx, i % 2 ? '#6e9e4e' : '#7cab58', 0.035, '#355a24');
        }
      });
      break;
    }
    case 'crops': {
      rect(ctx, -hw + 0.04, -hh + 0.04, w - 0.08, h - 0.08, '#c9a873', 0.02);
      const rows = Math.max(2, Math.round(h * 3));
      for (let j = 0; j < rows; j++) {
        const y = -hh + 0.04 + ((h - 0.08) * (j + 0.5)) / rows;
        line(ctx, [-hw + 0.08, y, hw - 0.08, y], 0.035, '#8a6b3d');
        const plants = Math.max(2, Math.round(w * 4));
        for (let i = 0; i < plants; i++) {
          const x = -hw + 0.12 + ((w - 0.24) * (i + 0.5)) / plants;
          circle(ctx, x, y, 0.055, 0.055, r() < 0.5 ? '#7fb04f' : '#94c15e', 0.012, '#3f6b30');
        }
      }
      break;
    }
    case 'caveEntrance': {
      const rim = () => rngFor(seed, 'cave');
      rockPath(ctx, 0, 0, hw * 0.95, hh * 0.9, rim(), 10);
      fillStroke(ctx, '#8d867b', 0.05);
      ctx.save();
      ctx.translate(0, hh * 0.15);
      rockPath(ctx, 0, 0, hw * 0.62, hh * 0.55, rim(), 10);
      ctx.fillStyle = '#1b1a18';
      ctx.fill();
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * (1.1 + r() * 0.8);
        rockPath(ctx, Math.cos(a) * hw * 0.8, Math.sin(a) * hh * 0.75, 0.12 * s, 0.1 * s, r, 6);
        fillStroke(ctx, '#aaa398', 0.025);
      }
      break;
    }
    case 'standingStone': {
      const stone = () => rngFor(seed, 'menhir');
      shadow(ctx, () => rockPath(ctx, 0, 0, hw * 0.45, hh * 0.7, stone(), 6), 0.06, 0.1);
      rockPath(ctx, 0, 0, hw * 0.45, hh * 0.7, stone(), 6);
      fillStroke(ctx, '#a39d93', 0.05);
      ctx.beginPath();
      ctx.moveTo(-hw * 0.15, -hh * 0.3);
      ctx.lineTo(hw * 0.05, -hh * 0.1);
      ctx.lineTo(-hw * 0.05, hh * 0.2);
      ctx.lineWidth = 0.03;
      ctx.strokeStyle = '#6a5ea8'; // faint carved rune
      ctx.stroke();
      break;
    }
    case 'puddle': {
      lobed(ctx, 0, 0, hw * 0.85, hh * 0.7, 6, seed, 0.12);
      fillStroke(ctx, '#9cc6e4', 0.025, '#5f97bf');
      ctx.beginPath();
      ctx.ellipse(-hw * 0.2, -hh * 0.15, hw * 0.2, hh * 0.08, -0.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fill();
      break;
    }

    // ---------------- buildings ----------------
    case 'tower': {
      const rx = hw * 0.92;
      const ry = hh * 0.92;
      shadow(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); }, 0.1, 0.12);
      circle(ctx, 0, 0, rx, ry, '#b9b3a8', 0.06);
      // Crenellations around the top
      const n = Math.max(8, Math.round(s * 7));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        ctx.save();
        ctx.translate(Math.cos(a) * rx * 0.86, Math.sin(a) * ry * 0.86);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.rect(-0.07, -0.1, 0.14, 0.2);
        fillStroke(ctx, '#cfcac1', 0.025);
        ctx.restore();
      }
      circle(ctx, 0, 0, rx * 0.62, ry * 0.62, '#8f8a81', 0.03);
      // Stairs hatch
      rect(ctx, -0.15 * s, -0.15 * s, 0.3 * s, 0.3 * s, '#3a2b1b', 0.025);
      break;
    }
    case 'windmill': {
      const bw = w * 0.45;
      const bh = h * 0.45;
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(-bw / 2, -bh / 2, bw, bh); }, 0.08, 0.1);
      ctx.beginPath();
      ctx.rect(-bw / 2, -bh / 2, bw, bh);
      fillStroke(ctx, '#c08a5a');
      line(ctx, [-bw / 2, -bh / 2, bw / 2, bh / 2, bw / 2, -bh / 2, -bw / 2, bh / 2], 0.025, '#7a4e2c');
      // Four sails
      const sl = Math.min(hw, hh) * 0.95;
      const rot = r() * Math.PI;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate(rot + (i * Math.PI) / 2);
        ctx.beginPath();
        ctx.rect(0.05, -0.08 * s, sl - 0.05, 0.16 * s);
        fillStroke(ctx, '#efe7d2', 0.03);
        ctx.beginPath();
        for (let k = 1; k < 4; k++) {
          const x = 0.05 + ((sl - 0.05) * k) / 4;
          ctx.moveTo(x, -0.08 * s);
          ctx.lineTo(x, 0.08 * s);
        }
        ctx.lineWidth = 0.015;
        ctx.stroke();
        ctx.restore();
      }
      circle(ctx, 0, 0, 0.07 * s, 0.07 * s, '#5e3d22', 0.025);
      break;
    }
    case 'marketStall': {
      const x0 = -hw + 0.08;
      const y0 = -hh + 0.08;
      const sw = w - 0.16;
      const sh = h - 0.16;
      shadow(ctx, () => { ctx.beginPath(); ctx.rect(x0, y0, sw, sh); }, 0.07, 0.09);
      // Striped awning
      const stripes = Math.max(4, Math.round(sw * 4));
      const c = r() < 0.5 ? '#c0392b' : '#2f6fb0';
      for (let i = 0; i < stripes; i++) {
        ctx.beginPath();
        ctx.rect(x0 + (sw * i) / stripes, y0, sw / stripes + 0.002, sh);
        ctx.fillStyle = i % 2 ? '#f4efe2' : c;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.rect(x0, y0, sw, sh);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Scalloped front edge
      ctx.beginPath();
      for (let i = 0; i < stripes; i++) {
        const xa = x0 + (sw * i) / stripes;
        ctx.moveTo(xa, y0 + sh);
        ctx.quadraticCurveTo(xa + sw / stripes / 2, y0 + sh + 0.12, xa + sw / stripes, y0 + sh);
      }
      ctx.lineWidth = 0.03;
      ctx.stroke();
      break;
    }
    case 'dock': {
      alongLong(ctx, w, h, (L, W) => {
        const planks = Math.max(4, Math.round(L * 2 * 4));
        ctx.beginPath();
        for (let i = 0; i < planks; i++) {
          const x = -L + ((2 * L) / planks) * i;
          ctx.rect(x + 0.01, -W + 0.06, (2 * L) / planks - 0.02, 2 * W - 0.12);
        }
        ctx.fillStyle = '#a77c4f';
        ctx.fill();
        ctx.lineWidth = 0.02;
        ctx.strokeStyle = '#5e3d22';
        ctx.stroke();
        // Posts at the corners and along the sides
        const posts = Math.max(2, Math.round(L));
        for (let i = 0; i <= posts; i++) {
          const x = -L + 0.08 + ((2 * L - 0.16) * i) / posts;
          for (const sy of [-1, 1]) circle(ctx, x, sy * (W - 0.06), 0.07, 0.07, '#6e4526', 0.025);
        }
      });
      break;
    }
    case 'signpost': {
      circle(ctx, 0, 0, 0.07 * s, 0.07 * s, '#6e4526', 0.025);
      const arms = 2 + Math.floor(r() * 2);
      for (let i = 0; i < arms; i++) {
        const a = r() * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0.05, -0.06);
        ctx.lineTo(0.33 * s, -0.06);
        ctx.lineTo(0.4 * s, 0);
        ctx.lineTo(0.33 * s, 0.06);
        ctx.lineTo(0.05, 0.06);
        ctx.closePath();
        fillStroke(ctx, '#c49a6c', 0.025);
        ctx.restore();
      }
      break;
    }

    // ---------------- props ----------------
    case 'desk': {
      alongLong(ctx, w, h, (L, W) => {
        shadow(ctx, () => { ctx.beginPath(); ctx.rect(-L + 0.08, -W + 0.12, 2 * L - 0.16, 2 * W - 0.24); }, 0.05, 0.07);
        rect(ctx, -L + 0.08, -W + 0.12, 2 * L - 0.16, 2 * W - 0.24, '#8a5a35', 0.05);
        // Paper, quill and a candle
        ctx.save();
        ctx.rotate((r() - 0.5) * 0.4);
        rect(ctx, -0.25, -0.15, 0.32, 0.25, '#f4efe2', 0.015);
        ctx.restore();
        line(ctx, [0.25, -0.12, 0.45, 0.05], 0.02, '#eee');
        circle(ctx, L - 0.3, -W + 0.3, 0.05, 0.05, '#f6efdc', 0.015);
      });
      break;
    }
    case 'wardrobe': {
      alongLong(ctx, w, h, (L, W) => {
        shadow(ctx, () => { ctx.beginPath(); ctx.rect(-L + 0.06, -W + 0.06, 2 * L - 0.12, 2 * W - 0.12); }, 0.05, 0.07);
        rect(ctx, -L + 0.06, -W + 0.06, 2 * L - 0.12, 2 * W - 0.12, '#7a4e2c', 0.05);
        rect(ctx, -L + 0.14, -W + 0.14, 2 * L - 0.28, 2 * W - 0.28, '#94643c', 0.02);
        line(ctx, [0, -W + 0.14, 0, W - 0.14], 0.025);
      });
      break;
    }
    case 'lantern': {
      circle(ctx, 0, 0, 0.35 * s, 0.35 * s, 'rgba(255,200,80,0.2)', 0);
      rect(ctx, -0.12 * s, -0.12 * s, 0.24 * s, 0.24 * s, '#3a3a3a', 0.025);
      circle(ctx, 0, 0, 0.07 * s, 0.07 * s, '#ffd94d', 0.015, '#b5651d');
      line(ctx, [-0.12 * s, 0, 0.12 * s, 0, 0, -0.12 * s, 0, 0.12 * s], 0.015, '#3a3a3a');
      break;
    }
    case 'potionShelf': {
      alongLong(ctx, w, h, (L, W) => {
        rect(ctx, -L + 0.03, -W + 0.03, 2 * L - 0.06, 2 * W - 0.06, '#7a4e2c', 0.05);
        const colors = ['#c0392b', '#2f7fc1', '#3fa36b', '#8e44ad', '#f1c40f'];
        const n = Math.max(3, Math.round(L * 2 * 3.5));
        for (let i = 0; i < n; i++) {
          const x = -L + 0.15 + ((2 * L - 0.3) * i) / Math.max(1, n - 1);
          const rad = Math.min(0.09, W * 0.55);
          circle(ctx, x, 0, rad, rad, colors[Math.floor(r() * colors.length)], 0.02);
          circle(ctx, x - rad * 0.3, -rad * 0.3, rad * 0.25, rad * 0.25, 'rgba(255,255,255,0.7)', 0);
        }
      });
      break;
    }

    // ---------------- tokens ----------------
    case 'tokenHero':
      token(ctx, w, h, '#d9b45a', '#2f6fb0', 'sword');
      break;
    case 'tokenMonster':
      token(ctx, w, h, '#3a3a3a', '#b03a2e', 'claw');
      break;
    case 'tokenNpc':
      token(ctx, w, h, '#bdb8af', '#c79a2e', 'dot');
      break;
  }
}
