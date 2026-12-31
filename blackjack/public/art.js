// Pixel art, drawn in code on tiny canvases and scaled up without smoothing.
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  return [c, g];
}
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function oval(g, c, cx, cy, rx, ry) { g.fillStyle = c; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + .4) ** 2)))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
function outline(c, g, color) {
  const { width: w, height: h } = c, a = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  g.fillStyle = color;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
}
function dither(g, x0, y0, w, h, ramp, f) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const v = Math.max(0, Math.min(.9999, f(x, y))) * (ramp.length - 1), i = Math.floor(v);
    g.fillStyle = ramp[v - i > (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16 ? i + 1 : i]; g.fillRect(x, y, 1, 1);
  }
}

// Text on the pixel grid: rendered small, then thresholded so no edge is blurred.
export function text(g, str, x, y, { size = 8, font = 'Press Start 2P', color = '#14161f', shadow, align = 'left' } = {}) {
  const [m, mg] = canvas(g.canvas.width, size + 6);
  mg.font = `${size}px "${font}"`; mg.textBaseline = 'alphabetic'; mg.fillStyle = '#fff';
  const w = Math.round(mg.measureText(str).width);
  mg.fillText(str, 1, size);
  const x0 = Math.round(align === 'center' ? x - w / 2 : x) - 1;
  const d = mg.getImageData(0, 0, m.width, m.height).data;
  const paint = (c, o) => { g.fillStyle = c; for (let j = 0; j < m.height; j++) for (let i = 0; i < m.width; i++) if (d[(j * m.width + i) * 4 + 3] > 110) g.fillRect(x0 + i + o, y + j + o, 1, 1); };
  if (shadow) paint(shadow, size > 8 ? 2 : 1);
  paint(color, 0);
}

export const SKIN = {
  silver: {
    ink: '#14161f', fur: '#a9b0bf', furLight: '#dde2ea', furDark: '#6d7486', muzzle: '#f4f6fa', ear: '#7f8798', cheek: '#ff7ad9',
    hat: ['#f4f6fa', '#6d7486'], bow: '#22e6ff', knot: '#fff', visor: '#14161f', led: '#22e6ff', drink: '#22e6ff', drinkDark: '#12a8c9', foam: '#fff', glass: '#8b93a5', handle: '#eef1f6',
    ball: ['#343948', '#5b6274', '#868ea0', '#adb4c2', '#d3d8e1', '#f3f5f9', '#ffffff'], glint: ['#c9a7ff', '#7fe9ff'],
    title: '#14161f', split: ['#22e6ff', '#ff4fd0'], text: '#14161f', border: ['#14161f', '#ffffff'], star: '#ffffff', starInk: '#5b6274',
  },
};

// Mug, 17 x 18. level: 0 (empty) to 4 (full, with foam).
export function mug(k, level = 4) {
  const [c, g] = canvas(17, 18);
  rect(g, k.handle, 11, 7, 4, 1); rect(g, k.handle, 14, 8, 1, 5); rect(g, k.handle, 11, 13, 4, 1); rect(g, k.glass, 1, 4, 10, 13);
  const h = Math.round(level / 4 * 11);
  rect(g, k.drink, 2, 16 - h, 8, h); rect(g, k.drinkDark, 8, 16 - h, 2, h);
  if (level >= 4) { rect(g, k.foam, 1, 2, 10, 3); rect(g, k.foam, 2, 1, 4, 1); rect(g, k.foam, 7, 1, 3, 1); rect(g, k.foam, 1, 5, 2, 2); }
  rect(g, '#fff', 3, 8, 1, 6); outline(c, g, k.ink); return c;
}
// Teddy, 58 x 74. sip: mug at mouth. blink: visor LEDs off.
export function teddy(k, { sip = false, blink = false, level = 4, hat = true } = {}) {
  const [c, g] = canvas(58, 74), cx = 25;
  oval(g, k.furDark, cx, 56, 14, 14); oval(g, k.fur, cx - 1, 55, 13, 13); oval(g, k.furLight, cx, 58, 8, 9);
  for (const x of [cx - 11, cx + 11]) { oval(g, k.fur, x, 67, 6, 5); oval(g, k.muzzle, x, 67, 3, 3); }
  oval(g, k.furDark, cx - 14, 52, 4, 8); oval(g, k.fur, cx - 15, 51, 3, 7);
  for (const x of [cx - 13, cx + 13]) { oval(g, k.fur, x, 20, 6, 6); oval(g, k.ear, x, 20, 3, 3); }
  oval(g, k.furDark, cx, 31, 17, 13); oval(g, k.fur, cx, 30, 17, 13); oval(g, k.furLight, cx - 5, 21, 7, 2); rect(g, '#fff', cx - 9, 21, 4, 1);
  if (hat) for (let i = 0; i < 14; i++) rect(g, k.hat[(i >> 1) % 2], cx - (i >> 1), 5 + i, (i >> 1) * 2 + 1, 1);
  if (hat) { rect(g, k.led, cx, 1, 1, 5); rect(g, k.led, cx - 2, 3, 5, 1); }
  oval(g, k.muzzle, cx, 37, 8, 5);
  rect(g, k.ink, cx - 2, 34, 5, 2); rect(g, k.ink, cx - 1, 36, 3, 1); rect(g, k.ink, cx, 37, 1, 2);
  rect(g, k.ink, cx - 3, 39, 3, 1); rect(g, k.ink, cx + 1, 39, 3, 1); rect(g, k.ink, cx - 4, 38, 1, 1); rect(g, k.ink, cx + 4, 38, 1, 1);
  // visor with LED eyes
  rect(g, k.visor, cx - 16, 25, 33, 7); rect(g, k.visor, cx - 14, 24, 29, 9); rect(g, '#fff', cx - 13, 25, 6, 1); rect(g, '#fff', cx - 5, 25, 1, 1);
  if (!blink) for (const x of [cx - 8, cx + 8]) { rect(g, k.led, x, 27, 1, 1); rect(g, k.led, x - 1, 28, 3, 1); rect(g, k.led, x - 2, 29, 2, 1); rect(g, k.led, x + 1, 29, 2, 1); rect(g, k.visor, x, 29, 1, 1); }
  rect(g, k.cheek, cx - 14, 35, 4, 2); rect(g, k.cheek, cx + 11, 35, 4, 2);
  for (let i = 0; i < 6; i++) { const h = 1 + i; rect(g, k.bow, cx - 2 - i, 46 - (h >> 1), 1, h); rect(g, k.bow, cx + 2 + i, 46 - (h >> 1), 1, h); }
  rect(g, k.knot, cx - 1, 45, 3, 3); outline(c, g, k.ink);
  const [a, ag] = canvas(58, 74);
  if (sip) { oval(ag, k.fur, 41, 48, 4, 6); oval(ag, k.fur, 40, 42, 4, 4); outline(a, ag, k.ink); ag.drawImage(mug(k, level), 28, 33); oval(ag, k.furLight, 42, 44, 2, 2); }
  else { oval(ag, k.fur, 39, 52, 5, 4); oval(ag, k.fur, 43, 49, 4, 4); outline(a, ag, k.ink); ag.drawImage(mug(k, level), 40, 34); oval(ag, k.furLight, 43, 49, 2, 2); }
  g.drawImage(a, 0, 0); return c;
}
// Mirror ball. Tiles follow latitude and longitude, so changing spin turns it.
export function ball(k, r, spin = 0) {
  const n = r * 2 + 3, [c, g] = canvas(n, n), o = r + 1, rows = Math.max(3, Math.round(r / 2.3)), step = Math.PI / 2 / rows;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (x * x + y * y > (r + .3) ** 2) continue;
    const nx = x / (r + .5), ny = y / (r + .5), nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const lat = Math.asin(ny) / step, row = Math.floor(lat), cl = Math.cos((row + .5) * step), cols = Math.max(4, Math.round(4 * rows * cl));
    const lon = (Math.atan2(nx, nz) + spin) / (2 * Math.PI) * cols, col = Math.floor(lon), h = hash(row, ((col % cols) + cols) % cols);
    const light = -.45 * nx - .5 * ny + .72 * nz;
    let v = light * .75 + (h - .5) * .6 + .12;
    const i = Math.max(0, Math.min(6, Math.round(v * 6)));
    g.fillStyle = h > .9 && light > .1 ? k.glint[0] : h < .1 && light > .1 ? k.glint[1] : k.ball[i];
    g.fillRect(o + x, o + y, 1, 1);
  }
  outline(c, g, k.ink); return c;
}
function sparkle(g, k, x, y, s) {
  const [c, q] = canvas(s * 2 + 3, s * 2 + 3);
  for (let j = -s; j <= s; j++) for (let i = -s; i <= s; i++) if (Math.abs(i) ** .62 + Math.abs(j) ** .62 <= s ** .62 + .1) rect(q, k.star, s + 1 + i, s + 1 + j, 1, 1);
  outline(c, q, k.starInk); g.drawImage(c, x - s - 1, y - s - 1);
}
// One bear per seat.
const seat = (fur, furLight, furDark, ear, led) => ({ ...SKIN.silver, fur, furLight, furDark, ear, led, hat: ['#ffffff', led] });
export const SEAT = [
  seat('#ff9fd0', '#ffd3e8', '#d86ca6', '#ffffff', '#ffe45c'), seat('#8fe6d3', '#d6fbf0', '#55b8a4', '#ffffff', '#ff7ad9'),
  seat('#b9a5f5', '#e4dbff', '#8671cf', '#ffd3ee', '#22e6ff'), seat('#ffd27a', '#fff0c4', '#d9a13f', '#ffffff', '#ff4fd0'),
];
export function head(k, hat = true) {
  const [c, g] = canvas(44, 46);
  g.drawImage(teddy(k, { hat }), -3, 0); // crop at the chin
  g.clearRect(40, 33, 4, 13); // the mug
  return c;
}

const SUIT = {
  H: ['0110110', '1111111', '1111111', '1111111', '0111110', '0011100', '0001000'],
  D: ['0001000', '0011100', '0111110', '1111111', '0111110', '0011100', '0001000'],
  S: ['0001000', '0011100', '0111110', '1111111', '1111111', '0101010', '0011100'],
  C: ['0011100', '0011100', '1111111', '1111111', '1101011', '0001000', '0011100'],
};
const pip = (g, s, x, y, k, c) => SUIT[s].forEach((row, j) => [...row].forEach((b, i) => b === '1' && rect(g, c, x + i * k, y + j * k, k, k)));
const COURT = { J: SEAT[1], Q: SEAT[0], K: SEAT[3] };

// Card, 44 x 60. '?' is face down.
export function card(id) {
  const [c, g] = canvas(44, 60), ink = '#14161f';
  rect(g, ink, 1, 0, 42, 60); rect(g, ink, 0, 1, 44, 58); rect(g, '#ffffff', 1, 2, 42, 56); rect(g, '#ffffff', 2, 1, 40, 58);
  if (id === '?') {
    for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) { const n = hash(x + 3, y + 5); rect(g, n > .85 ? '#c9a7ff' : n < .12 ? '#7fe9ff' : ['#8f97a7', '#adb4c2', '#cbd1da', '#eff1f5'][Math.floor(n * 4)], 4 + x * 6, 3 + y * 6, 5, 5); }
    sparkle(g, SKIN.silver, 22, 30, 10);
    return c;
  }
  const r = id.slice(0, -1), s = id.slice(-1), col = 'HD'.includes(s) ? '#e0218a' : ink;
  if (COURT[r]) {
    rect(g, 'HD'.includes(s) ? '#ffe3f2' : '#dff8fc', 2, 34, 40, 24);
    const h = head(COURT[r], false); g.drawImage(h, 0, 12, 44, 34, 0, 25, 44, 34);
    rect(g, ink, 0, 1, 1, 58); rect(g, ink, 43, 1, 1, 58); rect(g, ink, 1, 59, 42, 1);
    if (r === 'K') { rect(g, ink, 14, 21, 17, 8); rect(g, '#ffc94d', 15, 24, 15, 4); for (const x of [15, 21, 27]) rect(g, '#ffc94d', x, 21, 3, 4); rect(g, '#ff4fd0', 22, 25, 1, 2); }
    if (r === 'Q') sparkle(g, { star: '#22e6ff', starInk: ink }, 22, 25, 5);
    if (r === 'J') { rect(g, ink, 13, 25, 19, 4); rect(g, '#ff4fd0', 14, 26, 17, 2); }
  } else pip(g, s, 12, 27, 3, col);
  text(g, r, 4, 4, { size: 16, color: col });
  if (r !== '10') pip(g, s, 32, 6, 1, col);
  return c;
}


export function gold() {
  const [c, g] = canvas(16, 11);
  for (let i = 0; i < 3; i++) rect(g, '#fff0a8', 5 - i, 1 + i, 7 + i * 2, 1);
  rect(g, '#ffc531', 2, 4, 12, 4); rect(g, '#ffdf6b', 3, 4, 10, 1); rect(g, '#d98f0f', 2, 8, 12, 1); rect(g, '#d98f0f', 6, 6, 4, 1);
  outline(c, g, '#14161f'); return c;
}
export function belt() {
  const [c, g] = canvas(34, 18), ink = '#14161f';
  rect(g, '#2b2f3d', 1, 6, 32, 6); rect(g, '#4a5063', 1, 6, 32, 1);
  for (const x of [5, 25]) { rect(g, '#ffc531', x, 5, 4, 8); rect(g, '#fff0a8', x, 5, 4, 1); rect(g, '#d98f0f', x, 12, 4, 1); }
  oval(g, '#d98f0f', 17, 9, 7, 7); oval(g, '#ffc531', 17, 8, 7, 6); oval(g, '#ffdf6b', 17, 8, 5, 4);
  sparkle(g, { star: '#ffffff', starInk: '#d98f0f' }, 17, 8, 3);
  outline(c, g, ink); return c;
}

// Room: smooth silver. Mirror tiles stay on the top trim and the balls.
let still, stillKey;
export function room(g, w, h, t = 0, balls = []) {
  const key = w + 'x' + h;
  if (key !== stillKey) {
    const [c, q] = canvas(w, h);
    dither(q, 0, 0, w, h, ['#ffffff', '#f3f5f9', '#e6e9ef', '#d9dde6'], (x, y) => y / h * .9);
    for (let x = 0; x < w; x += 7) { const n = hash(x, 4); rect(q, n > .75 ? '#ffffff' : n > .5 ? '#dde1e8' : n > .25 ? '#b9c0cc' : '#9aa2b2', x, 0, 6, 4); }
    rect(q, '#14161f', 0, 5, w, 1); still = c; stillKey = key;
  }
  g.drawImage(still, 0, 0);
  for (const [x, y, r, d] of balls) {
    rect(g, '#14161f', x, 5, 1, Math.max(0, y - r - 5)); g.drawImage(ball(SKIN.silver, r, d * t * .35), x - r - 1, y - r - 1);
    const tw = (Math.sin(t * 2 + r) + 1) / 2; sparkle(g, SKIN.silver, x + Math.round(r * .8), y - Math.round(r * .75), Math.max(2, Math.round(r * (.22 + .22 * tw))));
  }
}
