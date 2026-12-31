// Everything drawn for the fight: the dressed-up bears, the six stages and the fight on top of them.
import { canvas, text, ball as orb, SKIN } from './art.js';
import { W, H, GROUND, MAPS, TINT } from './fist-engine.js';
const INK = '#14161f';
// Mirror balls are costly to work out, so each turn of one is drawn once.
const orbs = new Map();
function ball(k, r, spin = 0) { const i = Math.round(spin * 8) % 50, key = r * 100 + i; if (!orbs.has(key)) orbs.set(key, orb(k, r, i / 8)); return orbs.get(key); }
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function oval(g, c, cx, cy, rx, ry) { cx = Math.round(cx); cy = Math.round(cy); g.fillStyle = c; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + .4) ** 2)))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
function outline(c, g, color = INK) {
  const { width: w, height: h } = c, a = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  g.fillStyle = color; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
}
const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function dither(g, x0, y0, w, h, ramp, f) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const v = Math.max(0, Math.min(.9999, f(x, y))) * (ramp.length - 1), i = Math.floor(v); g.fillStyle = ramp[v - i > (B[(y & 3) * 4 + (x & 3)] + .5) / 16 ? i + 1 : i]; g.fillRect(x, y, 1, 1); } }

/* ---------- the bear ---------- */
const fur = (fur, light, dark, ear) => ({ fur, light, dark, ear });
export const FUR = [fur('#ff9fd0', '#ffd3e8', '#d86ca6', '#fff'), fur('#8fe6d3', '#d6fbf0', '#55b8a4', '#fff'), fur('#b9a5f5', '#e4dbff', '#8671cf', '#ffd3ee'), fur('#ffd27a', '#fff0c4', '#d9a13f', '#fff'), fur('#c4cad6', '#f4f6fa', '#8790a2', '#6d7486'), fur('#c98f5f', '#f0cfa8', '#94613a', '#ffd3b0')];
export const HATS = ['party', 'crown', 'band', 'cap', 'ball'];
export const EYES = ['visor', 'star', 'shades', 'plain'];
export const WEAR = ['bow', 'scarf', 'belt', 'cape'];
export const LED = ['#ffe45c', '#ff7ad9', '#22e6ff', '#ff4fd0', '#22e6ff', '#7ff0cf'];
// Offsets from the feet. Bears face right; front limbs are the ones nearer the viewer.
const P = {
  idle: { h: [2, -45], b: [0, -20], af: [13, -24], ab: [15, -31], lf: [-6, -3], lb: [7, -3] },
  idle2: { h: [2, -44], b: [0, -19], af: [13, -22], ab: [15, -29], lf: [-6, -3], lb: [7, -3] },
  walk: { h: [3, -45], b: [1, -20], af: [11, -21], ab: [12, -30], lf: [6, -4], lb: [-7, -3] },
  crouch: { h: [2, -34], b: [0, -14], af: [12, -27], ab: [13, -33], lf: [-9, -3], lb: [9, -3], guard: 1 },
  wind: { h: [-1, -45], b: [-1, -20], af: [-12, -26], ab: [11, -30], lf: [-8, -3], lb: [8, -3] },
  punch: { h: [6, -44], b: [3, -20], af: [33, -30], ab: [4, -26], lf: [-9, -3], lb: [11, -3], big: 1 },
  punch2: { h: [6, -44], b: [3, -20], af: [2, -25], ab: [33, -33], lf: [-9, -3], lb: [11, -3], big: 2 },
  upper: { h: [3, -47], b: [2, -22], af: [16, -58], ab: [5, -26], lf: [-6, -3], lb: [8, -5], big: 1 },
  kick: { h: [-5, -44], b: [-1, -21], af: [-13, -27], ab: [8, -30], lf: [31, -28], lb: [0, -3], foot: 1 },
  sweep: { h: [-7, -31], b: [-3, -13], af: [-17, -10], ab: [8, -26], lf: [32, -5], lb: [-2, -3], foot: 1 },
  jump: { h: [2, -47], b: [0, -23], af: [-13, -36], ab: [15, -36], lf: [-7, -9], lb: [8, -10] },
  dive: { h: [-5, -46], b: [-2, -25], af: [-16, -37], ab: [8, -34], lf: [27, -13], lb: [8, -13], foot: 1 },
  throw: { h: [5, -44], b: [2, -20], af: [27, -28], ab: [26, -36], lf: [-10, -3], lb: [11, -3] },
  hit: { h: [-9, -42], b: [-3, -20], af: [-15, -36], ab: [7, -37], lf: [-10, -3], lb: [6, -4], hurt: 1 },
  win: { h: [0, -46], b: [0, -20], af: [-17, -54], ab: [17, -54], lf: [-7, -3], lb: [7, -3] },
};
const memo = new Map();
// A look travels as four small numbers: fur, hat, eyes, wear. -1 leaves one off.
export function fighter(l, pose = 'idle') {
  const key = l + pose; if (memo.has(key)) return memo.get(key);
  const look = { fur: l[0], hat: HATS[l[1]], eyes: EYES[l[2]] ?? 'plain', wear: WEAR[l[3]] };
  const down = pose === 'ko', p = P[down ? 'hit' : pose] || P.idle, k = FUR[look.fur], led = LED[look.fur], W = 104, H = 96, X = 46, Y = 92, [c, g] = canvas(W, H);
  const part = f => { const [a, q] = canvas(W, H); f(q); outline(a, q); g.drawImage(a, 0, 0); };
  const at = ([x, y]) => [X + x, Y + y], [bx, by] = at(p.b), [hx, hy] = at(p.h);
  const limb = (q, a, b, r, col) => { const n = 8; for (let i = 0; i <= n; i++) oval(q, col, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r, r); };
  const arm = (to, sx, col, big) => part(q => { const e = at(to); limb(q, [bx + sx, by - 9], e, 3, col); oval(q, col, e[0], e[1], big ? 7 : 5, big ? 7 : 5); oval(q, k.light, e[0] + 1, e[1] - 1, big ? 4 : 2, big ? 3 : 2); });
  const leg = (to, sx, col, big) => part(q => { const e = at(to); limb(q, [bx + sx, by + 7], [e[0], e[1] - 1], 4, col); oval(q, col, e[0] + 2, e[1], big ? 8 : 7, big ? 6 : 3); if (big) oval(q, k.light, e[0] + 4, e[1], 4, 4); });
  if (look.wear === 'cape') part(q => { for (let i = 0; i < 24; i++) rect(q, i % 5 ? '#ff2fa8' : '#d3167f', bx - 9 - i * .55, by - 12 + i, 12 + i * .2, 1); });
  arm(p.ab, 5, k.dark, p.big === 2); leg(p.lb, 5, k.dark);
  part(q => { oval(q, k.dark, bx, by, 12, 13); oval(q, k.fur, bx - 1, by - 1, 11, 12); oval(q, k.light, bx + 3, by + 2, 7, 8); });
  if (look.wear === 'belt') part(q => { rect(q, '#2b2f3d', bx - 12, by + 4, 25, 5); oval(q, '#d98f0f', bx + 3, by + 6, 6, 5); oval(q, '#ffc531', bx + 3, by + 6, 5, 4); oval(q, '#fff0a8', bx + 3, by + 5, 2, 2); });
  leg(p.lf, -5, k.fur, p.foot);
  part(q => { // head
    for (const x of [-12, 12]) { oval(q, k.fur, hx + x, hy - 10, 6, 6); oval(q, k.ear, hx + x + 1, hy - 10, 3, 3); }
    oval(q, k.dark, hx, hy + 1, 17, 13); oval(q, k.fur, hx, hy, 17, 13); oval(q, k.light, hx - 5, hy - 9, 6, 2);
    oval(q, '#f4f6fa', hx + 6, hy + 7, 8, 5); rect(q, INK, hx + 6, hy + 4, 5, 2); rect(q, INK, hx + 7, hy + 6, 3, 1);
    if (p.hurt) oval(q, INK, hx + 8, hy + 10, 2, 1); else { rect(q, INK, hx + 8, hy + 7, 1, 2); rect(q, INK, hx + 4, hy + 9, 4, 1); rect(q, INK, hx + 9, hy + 9, 3, 1); }
    rect(q, '#ff7ad9', hx - 8, hy + 5, 4, 2);
  });
  const eyes = down ? 'x' : look.eyes, q = g;
  if (eyes === 'visor') { rect(q, INK, hx - 11, hy - 5, 28, 7); rect(q, '#fff', hx - 9, hy - 4, 5, 1); for (const x of [hx - 1, hx + 11]) { if (p.hurt) { rect(q, led, x - 2, hy - 2, 5, 1); } else { rect(q, led, x, hy - 3, 1, 1); rect(q, led, x - 1, hy - 2, 3, 1); rect(q, led, x - 2, hy - 1, 2, 1); rect(q, led, x + 1, hy - 1, 2, 1); } } }
  else if (eyes === 'star') for (const x of [hx - 1, hx + 11]) { for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (Math.abs(i) ** .7 + Math.abs(j) ** .7 < 3.9) rect(q, INK, x + i, hy - 2 + j, 1, 1); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (Math.abs(i) ** .7 + Math.abs(j) ** .7 < 3.1) rect(q, '#ffc531', x + i, hy - 2 + j, 1, 1); }
  else if (eyes === 'shades') { rect(q, INK, hx - 13, hy - 5, 30, 2); for (const x of [hx - 5, hx + 7]) { rect(q, INK, x, hy - 5, 9, 6); rect(q, '#5b6274', x + 2, hy - 4, 2, 2); } }
  else for (const x of [hx - 1, hx + 11]) { if (eyes === 'x' || p.hurt) { for (let i = -2; i < 3; i++) { rect(q, INK, x + i, hy - 2 + i, 1, 1); rect(q, INK, x + i, hy - 2 - i, 1, 1); } } else { rect(q, INK, x - 1, hy - 4, 3, 5); rect(q, '#fff', x, hy - 4, 1, 2); } }
  if (look.hat === 'party') part(q => { for (let i = 0; i < 14; i++) rect(q, (i >> 1) % 2 ? led : '#fff', hx - (i >> 1), hy - 26 + i, (i >> 1) * 2 + 1, 1); rect(q, led, hx - 1, hy - 28, 3, 3); });
  if (look.hat === 'crown') part(q => { rect(q, '#ffc531', hx - 8, hy - 16, 17, 5); for (const x of [-8, -1, 6]) rect(q, '#ffc531', hx + x, hy - 21, 3, 5); rect(q, '#ff2fa8', hx, hy - 14, 2, 2); rect(q, '#fff0a8', hx - 8, hy - 16, 17, 1); });
  if (look.hat === 'band') part(q => { rect(q, '#ff2f5e', hx - 15, hy - 9, 32, 3); rect(q, '#ff2f5e', hx - 22, hy - 8, 8, 2); rect(q, '#ff2f5e', hx - 21, hy - 5, 6, 2); rect(q, '#fff', hx + 3, hy - 9, 5, 3); });
  if (look.hat === 'cap') part(q => { oval(q, '#2b2f3d', hx, hy - 11, 13, 6); rect(q, '#22e6ff', hx + 1, hy - 9, 20, 3); rect(q, '#2b2f3d', hx - 13, hy - 9, 14, 3); });
  if (look.hat === 'ball') g.drawImage(ball(SKIN.silver, 7, .6), hx - 9, hy - 28);
  if (look.wear === 'bow') part(q => { for (let i = 0; i < 5; i++) { rect(q, '#22e6ff', bx + 3 - 2 - i, by - 10 - (i >> 1), 1, 2 + i); rect(q, '#22e6ff', bx + 3 + 2 + i, by - 10 - (i >> 1), 1, 2 + i); } rect(q, '#fff', bx + 2, by - 10, 3, 3); });
  if (look.wear === 'scarf') part(q => { for (let i = 0; i < 20; i++) rect(q, (i >> 2) % 2 ? '#fff' : '#ff4fd0', bx - 9 + i, by - 12, 1, 4); for (let i = 0; i < 11; i++) rect(q, (i >> 2) % 2 ? '#fff' : '#ff4fd0', bx - 9 - i * .4, by - 9 + i, 4, 1); });
  arm(p.af, -5, k.fur, p.big === 1);
  if (p.guard) { for (let j = -24; j <= 24; j++) { const w = Math.round(7 * Math.sqrt(1 - (j / 25) ** 2)); if (j & 1) rect(g, '#22e6ff', X + 17 + w, Y - 27 + j, 2, 1); rect(g, '#bdf7ff', X + 15 + w, Y - 27 + j, 1, 1); } }
  let out = c; if (down) { const [d, e] = canvas(W, H); e.translate(X, Y); e.rotate(-Math.PI / 2); e.drawImage(c, -X + 25, -Y + 40); out = d; const id = e.getImageData(0, 0, W, H); for (let i = 3; i < id.data.length; i += 4) id.data[i] = id.data[i] > 127 ? 255 : 0; e.putImageData(id, 0, 0); }
  memo.set(key, out); return out;
}
export function put(g, look, pose, x, y, dir = 1) { const c = fighter(look, pose); g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(dir, 1); g.drawImage(c, -46, -92); g.restore(); }

/* ---------- the stages ---------- */
const stills = {}, flakes = Array.from({ length: 90 }, (_, i) => [hash(i, 1) * 500, hash(i, 2) * H, 14 + hash(i, 3) * 18]);
function tree(g, x, b, k = 1) { for (let t = 0; t < 3; t++) for (let j = 0; j < 14 * k; j++) rect(g, j < 4 ? '#fff' : t % 2 ? '#6fc3ae' : '#55b8a4', x - (j >> 1) - t * 2, b - 38 * k + t * 10 * k + j, (j >> 1) * 2 + 1 + t * 4, 1); rect(g, '#94613a', x - 1, b - 5, 4, 8); }
function cloud(g, x, y, w, c = '#fff', lo = '#d5dcf0') { const n = Math.max(2, Math.round(w / 22)); for (let i = 0; i < n; i++) { const r = 8 + hash(i, w) * 6 | 0, cx = x + 11 + i * (w - 22) / (n - 1); oval(g, lo, cx, y + 9, 13, r + 1); } for (let i = 0; i < n; i++) { const r = 8 + hash(i, w) * 6 | 0, cx = x + 11 + i * (w - 22) / (n - 1); oval(g, c, cx, y + 7, 13, r - 1); } rect(g, c, x, y, w, 8); }
function still(m) {
  if (stills[m]) return stills[m]; const [c, g] = canvas(W, H); rect(g, '#dfe3ea', 0, 0, W, H);
  if (m === 0) {
    dither(g, 0, 0, W, GROUND, ['#fff', '#eceef4', '#d3d8e2', '#b8c0ce'], (x, y) => y / GROUND);
    for (let y = 6; y < GROUND - 12; y += 12) for (let x = 0; x < W; x += 12) { const n = hash(x, y); if (n > .55) rect(g, n > .97 ? '#c9a7ff' : n > .94 ? '#9df0ff' : n > .8 ? '#fff' : '#c9cfda', x, y, 11, 11); }
    for (const x of [18, W - 58]) { rect(g, INK, x - 1, 184, 42, 48); rect(g, '#4a5063', x, 185, 40, 47); for (const y of [198, 219]) { oval(g, INK, x + 20, y, 9, 9); oval(g, '#8790a2', x + 20, y, 6, 6); oval(g, INK, x + 20, y, 2, 2); } }
  } else if (m === 1) {
    dither(g, 0, 0, W, H, ['#171432', '#2a2358', '#5a3f8f', '#a860b0', '#ff9fc8'], (x, y) => y / 236);
    for (let i = 0; i < 90; i++) rect(g, '#fff', hash(i, 1) * W, hash(i, 2) * 130, 1, 1);
    for (const [col, lo, sd] of [['#3a2f6b', 112, 1], ['#1d1a3c', 150, 9]]) for (let x = 0, i = 0; x < W; i++) { const w = 18 + hash(i, sd) * 24 | 0, t = lo + hash(i, sd + 1) * 46 | 0; rect(g, col, x, t, w, H - t); for (let y = t + 5; y < H; y += 7) for (let q = x + 3; q < x + w - 3; q += 6) if (hash(q, y + sd) > .58) rect(g, hash(q, y) > .5 ? '#ffe9a0' : '#9df0ff', q, y, 3, 3); x += w + 1; }
    rect(g, INK, 176, 48, 128, 44); rect(g, '#2a2358', 178, 50, 124, 40); text(g, '2027', 240, 59, { size: 24, color: '#ffe45c', shadow: '#ff2fa8', align: 'center' }); for (const x of [192, 284]) rect(g, INK, x, 92, 3, 66);
  } else if (m === 2) {
    dither(g, 0, 0, W, H, ['#bfe9ff', '#d9e6ff', '#f0dcff', '#ffe6f4'], (x, y) => y / 210);
    for (let x = 0; x < W; x++) { rect(g, '#e8f1ff', x, 142 + Math.sin(x / 41 + 2) * 18, 1, 100); rect(g, '#fff', x, 178 + Math.sin(x / 53) * 11 + Math.sin(x / 17) * 2, 1, 60); }
    for (let i = 0; i < 11; i++) tree(g, 10 + i * 46 + hash(i, 3) * 12 | 0, 212 + hash(i, 4) * 12 | 0, 1 + (i % 3) * .15);
    for (const [x, col, dk] of [[96, '#ff9fd0', '#d86ca6'], [384, '#b9a5f5', '#8671cf']]) { rect(g, INK, x - 37, 178, 74, 54); rect(g, col, x - 36, 178, 72, 54); for (let j = 0; j < 72; j += 8) rect(g, dk, x - 36 + j, 178, 1, 54); for (const q of [-28, 12]) { rect(g, INK, x + q - 1, 189, 18, 16); rect(g, '#ffe45c', x + q, 190, 16, 14); rect(g, INK, x + q + 7, 190, 2, 14); } rect(g, '#94613a', x - 7, 206, 14, 26); rect(g, '#ffe45c', x + 3, 219, 2, 2); }
    rect(g, '#8790a2', 150, 88, 260, 1);
  } else if (m === 3) {
    dither(g, 0, 0, W, GROUND, ['#4b3b6b', '#6a4d86', '#8d62a0'], (x, y) => y / GROUND);
    for (const y of [70, 100]) { rect(g, '#dfe3ea', 26, y, 428, 4); rect(g, INK, 26, y + 4, 428, 1); for (let x = 32, i = 0; x < 444; i++) { const w = 7 + hash(i, y) * 4 | 0, h = 16 + hash(i, y + 1) * 8 | 0, col = ['#22e6ff', '#ff9fd0', '#ffc531', '#7ff0cf', '#e4dbff'][hash(i, y + 2) * 5 | 0]; rect(g, INK, x - 1, y - h - 1, w + 2, h + 1); rect(g, col, x, y - h + 6, w, h - 6); rect(g, col, x + (w >> 1) - 1, y - h, 3, 7); rect(g, '#fff', x + 1, y - h + 8, 1, h - 11); x += w + 8; } }
    for (const [x, w] of [[14, 136], [330, 136]]) { rect(g, INK, x + 5, 184, w - 10, 48); rect(g, '#6d7486', x + 6, 184, w - 12, 48); for (let i = 0; i < 4; i++) { rect(g, '#8790a2', x + 12 + i * 30, 191, 24, 34); rect(g, '#5b6274', x + 12 + i * 30, 223, 24, 2); } }
    rect(g, INK, 188, 22, 104, 24); rect(g, '#2b2f3d', 190, 24, 100, 20); text(g, 'HONEY BAR', 240, 29, { size: 8, color: '#ffe45c', shadow: '#ff2fa8', align: 'center' });
  } else if (m === 4) {
    dither(g, 0, 0, W, H, ['#8fb8ff', '#b9d3ff', '#dcd6ff', '#ffd9ee', '#fff0d0'], (x, y) => y / H);
    oval(g, '#fff6c9', 392, 52, 25, 25); oval(g, '#ffe45c', 392, 52, 20, 20);
    for (let b = 0; b < 5; b++) for (let a = 0; a < 200; a++) { const t = Math.PI * a / 200, r = 186 - b * 5; for (let q = 0; q < 5; q++) rect(g, ['#ffb3d9', '#ffe1a8', '#c9f7d9', '#b9e6ff', '#d9c9ff'][b], 190 + Math.cos(t) * (r - q), 250 - Math.sin(t) * (r - q), 2, 1); }
    for (let i = 0; i < 9; i++) { g.globalAlpha = .6; cloud(g, hash(i, 11) * 460 - 20 | 0, 60 + hash(i, 12) * 190 | 0, 40 + hash(i, 13) * 50 | 0); } g.globalAlpha = 1;
  } else {
    dither(g, 0, 0, W, H, ['#d9f5ee', '#c3e6ea', '#a9cfe0', '#8fb3d3'], (x, y) => y / H);
    for (let x = 0; x < W; x += 40) rect(g, '#b6dbe3', x, 0, 2, H); for (const y of [60, 140]) { rect(g, '#7d97b8', 0, y, W, 5); for (let x = 6; x < W; x += 20) rect(g, '#a9c0d8', x, y + 1, 3, 3); }
    for (let i = 0; i < 16; i++) { const s = 16 + hash(i, 5) * 18 | 0, x = 4 + i * 30, y = GROUND - s - (i % 3 === 1 ? 0 : 2), col = ['#ff9fd0', '#ffc531', '#b9a5f5', '#8fe6d3'][i % 4]; g.globalAlpha = .75; rect(g, col, x, y, s, s); rect(g, '#fff', x + (s >> 1) - 1, y, 3, s); rect(g, '#fff', x, y + (s >> 1) - 1, s, 3); oval(g, '#fff', x + (s >> 1) - 3, y - 2, 3, 2); oval(g, '#fff', x + (s >> 1) + 3, y - 2, 3, 2); } g.globalAlpha = 1;
    for (const [x, r] of [[60, 24], [420, 24], [240, 30]]) for (let a = 0; a < 10; a++) { oval(g, '#7d97b8', x, 36, r, r); }
  }
  return stills[m] = c;
}
// One surface, drawn where it is right now.
function slab(g, m, s, t) {
  const x = Math.round(s.x), y = Math.round(s.y), w = s.w, low = !s.thin && m !== 4, h = low ? H - y : 8;
  if (m === 4) return cloud(g, x, y, w, '#fff', s.thin ? '#c9b8f0' : '#ffbfdc');
  if (s.spring) { rect(g, INK, x, y, w, H - y); rect(g, '#5b6274', x + 1, y + 6, w - 2, H - y); for (let i = 0; i < 4; i++) rect(g, '#ffc531', x + 4 + i * 9, y + 2, 5, 5); rect(g, '#ff2fa8', x, y - 3, w, 4); rect(g, '#ffb3dd', x, y - 3, w, 1); return; }
  if (s.honey) { rect(g, '#d98f0f', x, y, w, H - y); rect(g, '#ffc531', x, y, w, 9); for (let i = 0; i < w; i += 9) rect(g, '#ffc531', x + i, y + 9, 5, 4 + hash(i, 3) * 14); for (let i = 0; i < 12; i++) rect(g, '#fff0a8', x + 4 + hash(i, 8) * (w - 14), y + 2 + hash(i, 9) * 4, 6, 1); rect(g, INK, x, y, w, 1); return; }
  if (s.belt) { rect(g, INK, x, y, w, low ? H - y : 9); rect(g, '#5b6274', x + 1, y + 2, w - 2, 5); const o = ((t * 60 * s.belt) % 14 + 14) % 14; for (let i = -14 + o; i < w; i += 14) for (let j = 0; j < 5; j++) { const q = x + i + (s.belt > 0 ? (j < 3 ? j : 4 - j) : (j < 3 ? -j : j - 4)) + 3; if (q > x && q < x + w - 3) rect(g, '#ffc531', q, y + 2 + j, 3, 1); } if (low) { rect(g, '#7d97b8', x + 1, y + 9, w - 2, H); for (let i = 8; i < w; i += 18) oval(g, INK, x + i, y + 17, 4, 4); } return; }
  if (!low) {
    const c = [['#f4f6fa', '#adb4c2'], ['#aab1c0', '#5b6274'], ['#fff', '#d86ca6'], ['#e8c9a0', '#94613a'], 0, ['#ff9fd0', '#b9527f']][m]; rect(g, INK, x, y, w, 9); rect(g, c[0], x + 1, y + 1, w - 2, 4); rect(g, c[1], x + 1, y + 5, w - 2, 3);
    if (m === 0) for (let i = 2; i < w - 4; i += 8) rect(g, ['#ffb3dd', '#9df0ff', '#d5c2ff', '#fff'][((i >> 3) + (t * 3 | 0)) % 4], x + i, y + 1, 7, 4);
    if (m === 2) { for (let i = 4; i < w - 4; i += 7) rect(g, '#dff4ff', x + i, y + 8, 2, 3 + hash(i, w) * 5); if (s.go) { rect(g, INK, x + w / 2, 88, 1, y - 88); } }
    if (s.go && m === 0) for (const q of [14, w - 16]) rect(g, INK, x + q, 0, 1, y);
    return;
  }
  if (m === 0) for (let r = 0, yy = y; yy < H; r++) { const q = 7 + r * 4; for (let i = -14; i < 15; i++) { const z = 24 + r * 7; rect(g, (i + r + (t * 2 | 0)) % 2 ? ['#ffb9e2', '#aeefff', '#d5c2ff'][((i % 3) + 3) % 3] : '#f7f8fb', 240 + i * z, yy, z - 1, q - 1); } yy += q; }
  if (m === 1) { dither(g, x, y, w, h, ['#9aa2b2', '#6d7486', '#4a5063'], (a, b) => (b - y) / h); for (let i = x + 20; i < x + w; i += 26) rect(g, '#5b6274', i, y, 1, h); rect(g, '#dfe3ea', x, y, w, 3); for (let i = x ? x : x + w - 6, k = 0; k < 6; k++) rect(g, k % 2 ? '#ffe45c' : INK, i, y + 4 + k * 5, 6, 5); }
  if (m === 2) { dither(g, x, y, w, h, ['#fff', '#d6f3ff', '#a9dff5', '#8fcfe8'], (a, b) => (b - y) / h); for (let i = 0; i < 20; i++) rect(g, '#fff', hash(i, 6) * W, y + 5 + hash(i, 7) * 30, 14 + hash(i, 8) * 24, 1); }
  if (m === 3) for (let r = 0, yy = y; yy < H; r++) { const q = 8 + r * 4; for (let i = 0; i < w; i += 22) rect(g, ((x + i) / 22 + r | 0) % 2 ? '#2b2f3d' : '#eef1f6', x + i, yy, Math.min(22, w - i), q); yy += q; }
  if (m === 5) { rect(g, '#7d97b8', x, y, w, h); rect(g, '#dff4ff', x, y, w, 4); for (let i = 4; i < w - 2; i += 12) rect(g, '#5f7aa0', x + i, y + 9, 3, 3); }
  rect(g, INK, x, y, w, 1); if (x) rect(g, INK, x, y, 1, h); if (x + w < W) rect(g, INK, x + w - 1, y, 1, h);
}
const backs = {};
export function stage(g, m, t = 0, floor = MAPS[m].floor) {
  if (!backs[m]) { const [c, q] = canvas(W, H); q.drawImage(still(m), 0, 0); if (m > 1) for (const s of floor) if (!s.go && !s.belt) slab(q, m, s, 0); backs[m] = c; }
  g.drawImage(backs[m], 0, 0);
  if (m === 0) { for (let b = 0; b < 4; b++) { const a = Math.sin(t * .6 + b * 1.7) * .8; g.globalAlpha = .25; g.fillStyle = ['#ff9fd0', '#8fe9ff', '#c9a7ff', '#ffe9a0'][b]; for (let y = 76; y < GROUND; y += 2) { const x = 240 + Math.tan(a) * (y - 60), w = (y - 56) * .22; g.fillRect(Math.round(x - w), y, Math.round(w * 2), 1); } g.globalAlpha = 1; } rect(g, INK, 240, 0, 1, 46); g.drawImage(ball(SKIN.silver, 18, t * .5), 221, 42); }
  if (m === 1) for (let i = 0; i < 5; i++) { const q = t * .45 + i * .23, p = q % 1, n = Math.floor(q), x = 30 + hash(n, i) * 420, y = 46 + hash(n, i + 5) * 60, r = p * 40, col = ['#22e6ff', '#ff4fd0', '#ffe45c', '#7ff0cf', '#fff'][i]; if (p < .85) for (let a = 0; a < 18; a++) for (const f of [1, .65]) rect(g, col, x + Math.cos(a * .349) * r * f, y + Math.sin(a * .349) * r * f + p * p * 12, p < .5 ? 2 : 1, p < .5 ? 2 : 1); }
  if (m === 5) for (const [x, r, d] of [[60, 24, 1], [420, 24, -1], [240, 30, 1]]) { for (let a = 0; a < 8; a++) { const q = a * .785 + t * d; rect(g, '#5f7aa0', x + Math.cos(q) * r - 3, 36 + Math.sin(q) * r - 3, 7, 7); } oval(g, '#c3e6ea', x, 36, r / 2 | 0, r / 2 | 0); oval(g, '#5f7aa0', x, 36, 4, 4); }
  for (const s of floor) if (s.go || s.belt || m < 2) slab(g, m, s, t);
  if (m === 2) for (const [i, [x, y, v]] of flakes.entries()) rect(g, '#fff', (x + Math.sin(t + i) * 7 + t * 5) % 490, (y + t * v) % H, i % 4 ? 1 : 2, i % 4 ? 1 : 2);
}
export function spark(g, x, y, s, col = '#ffe45c') { for (let j = -s; j <= s; j++) for (let i = -s; i <= s; i++) { const d = Math.abs(i) ** .6 + Math.abs(j) ** .6; if (d < s ** .6) rect(g, d < s ** .6 * .7 ? '#fff' : col, x + i, y + j, 1, 1); } }
export function head(look) { const [c, g] = canvas(44, 44); g.drawImage(fighter(look), -26, -16); g.clearRect(0, 43, 44, 1); return c; }
export function portrait(look, pose = 'idle') { const [c, g] = canvas(104, 96); g.drawImage(fighter(look, pose), 0, 0); return c; }

/* ---------- the fight on its stage ---------- */
const words = new Map(); // damage numbers and names, drawn once each
const tag = (name, col) => { const k = 'tag' + name + col; if (!words.has(k)) { const t = word(name, '#fff', undefined, 'Galmuri11', 12), d = t.getContext('2d').getImageData(0, 0, 150, 21).data; let a = 150, b = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const x = i / 4 % 150; a = Math.min(a, x); b = Math.max(b, x); } const [c, g] = canvas(150, 20); rect(g, col, a - 5, 0, b - a + 11, 18); rect(g, INK, a - 4, 1, b - a + 9, 16); g.drawImage(t, 0, 0); words.set(k, c); } return words.get(k); };
function word(str, color, shadow, font = 'Press Start 2P', size = 8) { const k = str + color + size; if (!words.has(k)) { const [c, g] = canvas(150, size + 9); text(g, str, 75, 3, { color, shadow, font, size, align: 'center' }); words.set(k, c); } return words.get(k); }
function present(g, x, y, kind, air) {
  if (air) { oval(g, INK, x, y - 27, 12, 6); oval(g, '#ff9fd0', x, y - 27, 11, 5); oval(g, '#fff', x, y - 27, 4, 5); rect(g, INK, x - 9, y - 22, 1, 9); rect(g, INK, x + 9, y - 22, 1, 9); }
  rect(g, INK, x - 9, y - 16, 18, 16); rect(g, { heart: '#ff4fd0', star: '#ffc531', bolt: '#22e6ff' }[kind], x - 8, y - 15, 16, 14); rect(g, '#fff', x - 1, y - 15, 3, 14); rect(g, '#fff', x - 8, y - 10, 16, 3); oval(g, '#fff', x - 3, y - 17, 3, 2); oval(g, '#fff', x + 3, y - 17, 3, 2);
}
export function paint(g, f) {
  const T = f.t / 60; g.save(); if (f.shake) g.translate((Math.random() * 5 - 2) | 0, (Math.random() * 5 - 2) | 0); stage(g, f.map, T, f.floor);
  for (const q of f.gifts) if (q.t < 1050 || q.t & 4) present(g, q.x, q.y, q.kind, !q.on);
  for (const p of f.f) if (!p.out && p.on) { g.globalAlpha = .28; oval(g, INK, p.x, p.y + 1, 14, 2); g.globalAlpha = 1; }
  for (const p of [...f.f].sort((a, b) => (a.hp > 0) - (b.hp > 0))) {
    if (p.out || p.y > H + 90) continue; const led = TINT[p.i];
    if (p.safe && !p.stun && p.st !== 'super' && f.t & 4) continue;
    if (p.fast) for (let i = 1; i < 4; i++) rect(g, '#22e6ff', p.x - p.dir * (12 + i * 7), p.y - 10 - i * 13, 9, 1);
    put(g, p.look, f.pose(p), p.x, p.y, p.dir);
    if (p.st === 'rush' || p.st === 'dash') for (let i = 1; i < 5; i++) rect(g, p.st === 'rush' ? '#ffc531' : '#fff', p.x - p.dir * (14 + i * 9), p.y - 16 - i * 7, 12, 1);
    if (p.hp > 0) { const y = Math.max(17, p.y - 84), n = tag(p.name, led); g.drawImage(n, Math.round(p.x) - 75, Math.round(y) - 16); for (let i = 0; i < 5; i++) { rect(g, INK, p.x - 6 + i, y + 2 + i, 13 - i * 2, 1); if (i < 4) rect(g, led, p.x - 5 + i, y + 2 + i, 11 - i * 2, 1); } }
    if (p.st === 'super') { if (p.n < 24) for (let i = 0; i < 12; i++) { const a = i * .52 + p.n * .16, r = 50 - p.n * 1.8; rect(g, i % 2 ? '#ffe45c' : '#ff4fd0', p.x + Math.cos(a) * r, p.y - 34 + Math.sin(a) * r, 3, 3); } else for (let b = 0; b < 7; b++) { const r = (p.n - 24) * 2 - b * 4; if (r > 0) for (let a = 0; a < 20; a++) rect(g, ['#22e6ff', '#ff4fd0', '#ffe45c', '#7ff0cf', '#fff', '#c9a7ff', '#ffc531'][b], p.x + (b - 3) * 44 + Math.cos(a * .314) * r, p.y - 90 + (b % 2) * 34 + Math.sin(a * .314) * r, 3, 3); } }
  }
  for (const s of f.shots) { g.drawImage(ball(SKIN.silver, 8, s.t * .3), Math.round(s.x) - 9, Math.round(s.y) - 9); for (let i = 1; i < 4; i++) rect(g, ['#22e6ff', '#ff4fd0', '#ffe45c'][i - 1], s.x - s.d * (8 + i * 6), s.y - 4 + i * 2, 4, 2); }
  for (const h of f.hits) { const a = f.t - h.t; if (a < 8) spark(g, h.x, h.y, h.guard ? 6 : 8 + (h.d >> 1), h.guard ? '#22e6ff' : '#ffc531'); g.drawImage(h.guard ? word('GUARD', '#0b7f93', '#fff') : word(String(h.d), '#d3167f', '#fff', undefined, h.d > 9 ? 16 : 8), Math.round(h.x) - 75, Math.round(h.y - 30 - a * .7)); }
  g.restore();
}
