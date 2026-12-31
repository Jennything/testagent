// Pixel art, drawn in code on tiny canvases and scaled up without smoothing.
export const TITLE = ['HAPPY', 'NEW YEAR'];
export const LINE = ['Teddy wants you', 'to drink more.'];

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

// Layouts, in art pixels. Every photo hole in a layout has the same shape.
export const LAYOUTS = {
  grid: { w: 200, h: 300, cells: [[8, 8, 90, 104], [102, 8, 90, 104], [8, 116, 90, 104], [102, 116, 90, 104]] },
  strip: { w: 100, h: 300, cells: [0, 1, 2, 3].map(i => [6, 6 + i * 51, 88, 48]) },
};

// Frame styles the guest can pick from.
export const SKIN = {
  silver: {
    ink: '#14161f', fur: '#a9b0bf', furLight: '#dde2ea', furDark: '#6d7486', muzzle: '#f4f6fa', ear: '#7f8798', cheek: '#ff7ad9',
    hat: ['#f4f6fa', '#6d7486'], bow: '#22e6ff', knot: '#fff', visor: '#14161f', led: '#22e6ff', drink: '#22e6ff', drinkDark: '#12a8c9', foam: '#fff', glass: '#8b93a5', handle: '#eef1f6',
    ball: ['#343948', '#5b6274', '#868ea0', '#adb4c2', '#d3d8e1', '#f3f5f9', '#ffffff'], glint: ['#c9a7ff', '#7fe9ff'],
    title: '#14161f', split: ['#22e6ff', '#ff4fd0'], text: '#14161f', border: ['#14161f', '#ffffff'], star: '#ffffff', starInk: '#5b6274',
  },
  pastel: {
    ink: '#4a4270', fur: '#d9cdf2', furLight: '#f5effc', furDark: '#ab9ed6', muzzle: '#fffafd', ear: '#ffc6e0', cheek: '#ff9fcb',
    hat: ['#ffd3e8', '#b9ecea'], bow: '#ffa9d2', knot: '#fff', visor: '#4a4270', led: '#a8fff0', drink: '#ffb3d9', drinkDark: '#e892c4', foam: '#fff', glass: '#bcd9ea', handle: '#ffffff',
    ball: ['#8f86ba', '#aaa2d2', '#c3bfe6', '#c8def0', '#d8f0ee', '#f6e6f6', '#ffffff'], glint: ['#ffc6e0', '#b5f3ea'],
    title: '#4a4270', split: ['#8ff0e2', '#ffa3d3'], text: '#4a4270', border: ['#8f86ba', '#ffffff'], star: '#ffffff', starInk: '#aaa2d2',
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
export function teddy(k, { sip = false, blink = false, level = 4 } = {}) {
  const [c, g] = canvas(58, 74), cx = 25;
  oval(g, k.furDark, cx, 56, 14, 14); oval(g, k.fur, cx - 1, 55, 13, 13); oval(g, k.furLight, cx, 58, 8, 9);
  for (const x of [cx - 11, cx + 11]) { oval(g, k.fur, x, 67, 6, 5); oval(g, k.muzzle, x, 67, 3, 3); }
  oval(g, k.furDark, cx - 14, 52, 4, 8); oval(g, k.fur, cx - 15, 51, 3, 7);
  for (const x of [cx - 13, cx + 13]) { oval(g, k.fur, x, 20, 6, 6); oval(g, k.ear, x, 20, 3, 3); }
  oval(g, k.furDark, cx, 31, 17, 13); oval(g, k.fur, cx, 30, 17, 13); oval(g, k.furLight, cx - 5, 21, 7, 2); rect(g, '#fff', cx - 9, 21, 4, 1);
  for (let i = 0; i < 14; i++) rect(g, k.hat[(i >> 1) % 2], cx - (i >> 1), 5 + i, (i >> 1) * 2 + 1, 1);
  rect(g, k.led, cx, 1, 1, 5); rect(g, k.led, cx - 2, 3, 5, 1);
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
const PASTEL = ['#ffd6ea', '#ecd6fa', '#d3d9fb', '#c9ecf3', '#d3f6ea', '#fff3dc', '#ffd6ea'];
function backdrop(g, name, w, h, t = 0) {
  if (name === 'silver') { // mirror tiles, like the inside of the ball
    const s = 7;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      const n = hash(x / s, y / s), wave = .5 + .5 * Math.sin((x + y * .7) / 34 + t), v = wave * .55 + n * .45;
      const c = ['#8f97a7', '#a4abba', '#b9c0cc', '#cbd1da', '#dde1e8', '#eff1f5'][Math.min(5, Math.floor(v * 6))];
      rect(g, '#929aaa', x, y, s, s); rect(g, c, x, y, s - 1, s - 1); rect(g, '#ffffff', x, y, n > .6 ? s - 1 : 2, 1); if (n > .93) rect(g, '#ffffff', x, y, s - 1, s - 1);
    }
  } else {
    dither(g, 0, 0, w, h, PASTEL, (x, y) => { const v = (x * .55 + y + 14 * Math.sin(x / 22 + t)) / 230; return v - Math.floor(v); });
    for (let i = 0; i < w * h / 260; i++) rect(g, '#ffffff', Math.floor(hash(i, 1) * w), Math.floor(hash(i, 2) * h), 2, 1); // ball light on the wall
  }
}
function floor(g, name, w, y, h) {
  if (name === 'silver') { dither(g, 0, y, w, h, ['#ffffff', '#dde1e8', '#b9c0cc', '#cbd1da'], (a, b) => (b - y) / Math.max(h, 14)); rect(g, '#14161f', 0, y, w, 1); rect(g, '#22e6ff', 0, y + 1, w, 1); }
  else { rect(g, '#c9c1ea', 0, y, w, h); rect(g, '#ffffff', 0, y, w, 1); for (let i = -30; i <= 30; i++) for (let j = 1; j < h; j++) rect(g, '#d9d2f4', Math.round(w / 2 + i * (7 + j * .9)), y + j, 1, 1); for (let j = 3, d = 2; j < h; j += d, d += 1) rect(g, '#ece7fb', 0, y + j, w, 1); }
}
function glitch(g, k, s, x, y, o = {}) {
  const size = o.size || 16, d = 1;
  text(g, s, x - d, y, { ...o, size, color: k.split[0] }); text(g, s, x + d + (size > 8), y + (size > 8), { ...o, size, color: k.split[1] }); text(g, s, x, y, { ...o, size, color: k.title });
}
function frame(name, layout) {
  const L = LAYOUTS[layout], k = SKIN[name], [c, g] = canvas(L.w, L.h), grid = layout === 'grid', top = grid ? 224 : 210;
  backdrop(g, name, L.w, L.h);
  // calm footer so the copy stays readable
  if (name === 'silver') { dither(g, 0, top, L.w, L.h - top, ['#ffffff', '#eceff4', '#d5dae3', '#bcc3cf'], (x, y) => (y - top) / 74 + Math.sin(x / 26) * .12); rect(g, '#14161f', 0, top, L.w, 1); rect(g, '#ffffff', 0, top + 1, L.w, 1); }
  for (const [x, y, w, h] of L.cells) {
    rect(g, k.border[0], x - 2, y, w + 4, h); rect(g, k.border[0], x, y - 2, w, h + 4); rect(g, k.border[1], x - 1, y + 1, w + 2, h - 2); rect(g, k.border[1], x + 1, y - 1, w - 2, h + 2);
    g.clearRect(x, y + 2, w, h - 4); g.clearRect(x + 2, y, w - 4, h); g.clearRect(x + 1, y + 1, w - 2, h - 2);
  }
  const year = String(new Date(Date.now() + 45 * 864e5).getFullYear()); // late December already shows the new year
  if (grid) {
    rect(g, k.ink, 100, 0, 1, 100); g.drawImage(ball(k, 16), 83, 97); sparkle(g, k, 113, 101, 7); sparkle(g, k, 87, 127, 4);
    floor(g, name, 200, 290, 10); g.drawImage(teddy(k), 3, 219);
    glitch(g, k, TITLE[0], 66, 230); glitch(g, k, TITLE[1], 66, 248);
    text(g, year, 158, 235, { size: 8, color: k.text });
    LINE.forEach((s, i) => text(g, s, 66, 264 + i * 12, { size: 12, font: 'Galmuri11', color: k.text }));
    sparkle(g, k, 187, 277, 6); sparkle(g, k, 175, 283, 3);
  } else {
    rect(g, k.ink, 88, 0, 1, 6); g.drawImage(ball(k, 9), 78, 5); sparkle(g, k, 78, 22, 4); sparkle(g, k, 9, 157, 5);
    g.drawImage(teddy(k), 0, 212); floor(g, name, 100, 274, 26);
    ['HAPPY', 'NEW', 'YEAR'].forEach((s, i) => glitch(g, k, s, 57, 216 + i * 11, { size: 8 }));
    text(g, year, 63, 260, { size: 8, color: k.text });
    LINE.forEach((s, i) => text(g, s, 50, 279 + i * 10, { size: 8, font: 'Galmuri7', color: k.text, align: 'center' }));
  }
  return c;
}

// Photos at full resolution, pixel frame on top. k = output pixels per art pixel.
export function compose(shots, layout, theme, k = 12) {
  const L = LAYOUTS[layout], [c, g] = canvas(L.w * k, L.h * k);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  L.cells.forEach(([x, y, w, h], i) => g.drawImage(shots[i], x * k, y * k, w * k, h * k));
  g.imageSmoothingEnabled = false;
  g.drawImage(frame(theme, layout), 0, 0, c.width, c.height);
  return c;
}

// Attract screen. The still parts are cached; only teddy, the balls and the sparkles are redrawn.
let still;
export function bar(g, w, h, t) {
  const k = SKIN.silver, counter = Math.round(h * 0.74), cx = w >> 1;
  if (still?.width !== w || still.height !== h) {
    const [c, q] = canvas(w, h);
    backdrop(q, 'silver', w, h); floor(q, 'silver', w, counter, h - counter);
    still = c;
  }
  g.drawImage(still, 0, 0);
  for (let i = 0; i < 26; i++) { // light thrown by the mirror balls
    const x = (hash(i, 1) * w + t * 5) % w, y = hash(i, 2) * counter;
    if (y < counter - 2) rect(g, ['#ffffff', '#7fe9ff', '#ffffff', '#ffb0ea'][i % 4], Math.floor(x), Math.floor(y), 3, 2);
  }
  const big = Math.min(22, Math.round(w * 0.14)), small = Math.round(big * 0.73);
  for (const [x, y, r, d] of [[Math.round(w * 0.12), Math.round(h * 0.46), big, 1], [Math.round(w * 0.87), Math.round(h * 0.5), small, -1]]) {
    rect(g, k.ink, x, 0, 1, y - r);
    g.drawImage(ball(k, r, d * t * 0.35), x - r - 1, y - r - 1);
    const tw = (Math.sin(t * 2 + r) + 1) / 2;
    sparkle(g, k, x + r - 4, y - r + 5, Math.round(r * (0.25 + 0.25 * tw))); sparkle(g, k, x - r + 3, y + r - 5, Math.round(r * (0.35 - 0.2 * tw)));
  }
  const p = t % 6, sip = p > 3.6 && p < 5.2, dy = sip ? 1 : 0;
  const b = teddy(k, { sip, blink: p > 2 && p < 2.2, level: p > 4.4 && p < 5.2 ? 2 : p >= 5.2 ? 1 : 4 });
  g.drawImage(b, 0, 0, 58, 62 - dy, cx - 26, counter - 62 + dy, 58, 62 - dy);
}
// Plain brushed silver behind the shooting and result screens. It also lights the guests' faces.
export function plain(g, w, h) { dither(g, 0, 0, w, h, ['#ffffff', '#eceff4', '#dde1e8', '#c6ccd7'], (x, y) => y / h); }
