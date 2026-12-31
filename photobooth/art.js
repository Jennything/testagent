// Pixel art, drawn in code on tiny canvases and scaled up without smoothing.
export const TITLE = ['HAPPY', 'NEW YEAR'];
export const LINE = ['Teddy wants you', 'to drink more.'];
export const C = {
  green: '#0f3d33', deep: '#0a2a25', leaf: '#1b5a49', gold: '#ffc94d', foam: '#fff4d6',
  red: '#e2374b', pink: '#ff9d9d', beer: '#f5a623', beerDark: '#d17c12', ink: '#24110f',
  fur: '#b8723c', furLight: '#d8985c', furDark: '#8c4f29', muzzle: '#f3d3a4', wood: '#6b3423', woodLight: '#8f4a2e',
};

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  return [c, g];
}
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
function oval(g, c, cx, cy, rx, ry) {
  g.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.4) ** 2))));
    g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}
function outline(c, g, color) {
  const { width: w, height: h } = c, a = g.getImageData(0, 0, w, h).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  g.fillStyle = color;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
}

// Beer mug, 15 x 16. level: 0 (empty) to 4 (full, with foam).
export function mug(level = 4) {
  const [c, g] = canvas(17, 18);
  rect(g, '#cfe6dd', 11, 7, 4, 1); rect(g, '#cfe6dd', 14, 8, 1, 5); rect(g, '#cfe6dd', 11, 13, 4, 1);
  rect(g, '#7fa99c', 1, 4, 10, 13);
  const h = Math.round((level / 4) * 11);
  rect(g, C.beer, 2, 16 - h, 8, h); rect(g, C.beerDark, 8, 16 - h, 2, h);
  if (h) { rect(g, C.foam, 2, 15 - h, 8, 2); rect(g, C.foam, 4, 13, 1, h > 4 ? 1 : 0); rect(g, C.foam, 6, 10, 1, h > 7 ? 1 : 0); }
  if (level >= 4) { rect(g, C.foam, 1, 2, 10, 3); rect(g, C.foam, 2, 1, 4, 1); rect(g, C.foam, 7, 1, 3, 1); rect(g, C.foam, 1, 5, 2, 2); }
  rect(g, '#ffffff', 3, 8, 1, 6);
  outline(c, g, C.ink);
  return c;
}

// Teddy, 58 x 74. sip: mug at mouth. blink: eyes closed.
export function teddy({ sip = false, blink = false, level = 4 } = {}) {
  const [c, g] = canvas(58, 74);
  const cx = 25;
  // legs, body
  oval(g, C.furDark, cx, 56, 14, 14); oval(g, C.fur, cx - 1, 55, 13, 13); oval(g, C.furLight, cx, 58, 8, 9);
  for (const x of [cx - 11, cx + 11]) { oval(g, C.fur, x, 67, 6, 5); oval(g, C.muzzle, x, 67, 3, 3); }
  oval(g, C.furDark, cx - 14, 52, 4, 8); oval(g, C.fur, cx - 15, 51, 3, 7);
  // ears, head
  for (const x of [cx - 13, cx + 13]) { oval(g, C.fur, x, 20, 6, 6); oval(g, C.pink, x, 20, 3, 3); }
  oval(g, C.furDark, cx, 31, 17, 13); oval(g, C.fur, cx, 30, 17, 13); oval(g, C.furLight, cx - 5, 22, 6, 2);
  // party hat
  for (let i = 0; i < 14; i++) rect(g, (i >> 1) % 2 ? C.gold : C.red, cx - (i >> 1), 5 + i, (i >> 1) * 2 + 1, 1);
  rect(g, C.foam, cx - 1, 2, 3, 3); rect(g, C.foam, cx - 2, 3, 5, 1);
  // face
  oval(g, C.muzzle, cx, 36, 8, 6);
  rect(g, C.ink, cx - 2, 32, 5, 2); rect(g, C.ink, cx - 1, 34, 3, 1); rect(g, C.ink, cx, 35, 1, 3);
  rect(g, C.ink, cx - 3, 38, 3, 1); rect(g, C.ink, cx + 1, 38, 3, 1); rect(g, C.ink, cx - 4, 37, 1, 1); rect(g, C.ink, cx + 4, 37, 1, 1);
  for (const x of [cx - 10, cx + 8]) {
    if (blink || sip) { rect(g, C.ink, x, 30, 3, 1); rect(g, C.ink, x - 1, 29, 1, 1); rect(g, C.ink, x + 3, 29, 1, 1); }
    else { rect(g, C.ink, x, 27, 3, 4); rect(g, '#fff', x, 27, 1, 2); }
  }
  rect(g, C.pink, cx - 13, 33, 4, 2); rect(g, C.pink, cx + 10, 33, 4, 2);
  // bow tie
  for (let i = 0; i < 6; i++) { const h = 1 + i; rect(g, C.red, cx - 2 - i, 46 - (h >> 1), 1, h); rect(g, C.red, cx + 2 + i, 46 - (h >> 1), 1, h); }
  rect(g, C.gold, cx - 1, 45, 3, 3);
  outline(c, g, C.ink);
  // mug arm, with its own outline so it reads in front of the body
  const [a, ag] = canvas(58, 74);
  if (sip) {
    oval(ag, C.fur, 41, 48, 4, 6); oval(ag, C.fur, 40, 42, 4, 4); outline(a, ag, C.ink);
    ag.save(); ag.translate(28, 30); ag.drawImage(mug(level), 0, 0); ag.restore();
    oval(ag, C.furLight, 42, 41, 2, 2);
  } else {
    oval(ag, C.fur, 39, 52, 5, 4); oval(ag, C.fur, 43, 49, 4, 4); outline(a, ag, C.ink);
    ag.drawImage(mug(level), 40, 34); oval(ag, C.furLight, 43, 49, 2, 2);
  }
  g.drawImage(a, 0, 0);
  return c;
}

// Text on the pixel grid: rendered small, then thresholded so no edge is blurred.
export function text(g, str, x, y, { size = 8, font = 'Press Start 2P', color = C.gold, shadow, align = 'left' } = {}) {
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

function star(g, x, y, c = C.gold) { rect(g, c, x, y - 2, 1, 5); rect(g, c, x - 2, y, 5, 1); }
export function wall(g, w, h, bg = C.green, dot = C.leaf) {
  rect(g, bg, 0, 0, w, h);
  g.fillStyle = dot;
  for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) g.fillRect(x, y, 1, 1);
}

// Layouts, in art pixels. Every photo hole in a layout has the same shape.
export const LAYOUTS = {
  grid: { w: 200, h: 300, cells: [[8, 8, 90, 104], [102, 8, 90, 104], [8, 116, 90, 104], [102, 116, 90, 104]] },
  strip: { w: 100, h: 300, cells: [0, 1, 2, 3].map(i => [6, 6 + i * 51, 88, 48]) },
};

// Frame colours the guest can pick from.
export const THEMES = {
  green: { bg: C.green, dot: C.leaf, border: C.gold, title: C.gold, shadow: C.red, text: C.foam, star: C.gold, star2: C.pink },
  pink: { bg: '#ffb9c4', dot: '#ffd9dd', border: C.foam, title: '#d3203c', shadow: C.foam, text: '#5a1a22', star: '#d3203c', star2: C.foam },
};

function frame(layout, theme) {
  const T = THEMES[theme];
  const L = LAYOUTS[layout], [c, g] = canvas(L.w, L.h);
  wall(g, L.w, L.h, T.bg, T.dot);
  for (const [x, y, w, h] of L.cells) {
    rect(g, T.border, x - 1, y + 1, w + 2, h - 2); rect(g, T.border, x + 1, y - 1, w - 2, h + 2);
    g.clearRect(x, y + 2, w, h - 4); g.clearRect(x + 2, y, w - 4, h); g.clearRect(x + 1, y + 1, w - 2, h - 2);
  }
  const year = String(new Date(Date.now() + 45 * 864e5).getFullYear()); // late December already prints the new year
  if (layout === 'grid') {
    rect(g, C.woodLight, 0, 289, 200, 2); rect(g, C.wood, 0, 291, 200, 9);
    g.drawImage(teddy(), 5, 218);
    text(g, TITLE[0], 66, 226, { size: 16, color: T.title, shadow: T.shadow }); text(g, TITLE[1], 66, 244, { size: 16, color: T.title, shadow: T.shadow });
    LINE.forEach((t, i) => text(g, t, 66, 261 + i * 12, { size: 12, font: 'Galmuri11', color: T.text }));
    text(g, year, 158, 230, { size: 8, color: T.text });
    star(g, 152, 228, T.star); star(g, 193, 227, T.star2);
  } else {
    g.drawImage(teddy(), 0, 211);
    rect(g, C.woodLight, 0, 273, 100, 3); rect(g, C.wood, 0, 276, 100, 24);
    [TITLE[0], ...TITLE[1].split(' ')].forEach((t, i) => text(g, t, 57, 214 + i * 11, { size: 8, color: T.title, shadow: T.shadow }));
    text(g, year, 63, 258, { size: 8, color: T.text });
    LINE.forEach((t, i) => text(g, t, 50, 278 + i * 10, { size: 8, font: 'Galmuri7', color: C.foam, align: 'center' }));
  }
  return c;
}

// Photos at full resolution, pixel frame on top. k = output pixels per art pixel.
export function compose(shots, layout, theme, k = 12) {
  const L = LAYOUTS[layout], [c, g] = canvas(L.w * k, L.h * k);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  L.cells.forEach(([x, y, w, h], i) => g.drawImage(shots[i], x * k, y * k, w * k, h * k));
  g.imageSmoothingEnabled = false;
  g.drawImage(frame(layout, theme), 0, 0, c.width, c.height);
  return c;
}
// A 4x6 in sheet. Strips print two-up, to cut down the middle.
export function sheet(art, layout) {
  if (layout === 'grid') return art;
  const [c, g] = canvas(art.width * 2, art.height);
  g.drawImage(art, 0, 0); g.drawImage(art, art.width, 0);
  return c;
}

// Attract screen: teddy behind the bar.
const BOTTLES = [C.red, C.beer, '#5fb58e', C.pink, '#4a86c5', C.foam];
export function bar(g, w, h, t) {
  wall(g, w, h);
  const counter = Math.round(h * 0.74), cx = w >> 1;
  for (const y of [counter - 24, counter - 62]) {
    if (y - 28 < h * 0.32) continue; // leave room for the title
    for (let i = 0, x = 6; x < w - 8; i++, x += 13) {
      if (Math.abs(x + 4 - cx) < 38) continue;
      const tall = 12 + ((i * 7 + y) % 3) * 4, c = BOTTLES[(i * 5 + y) % BOTTLES.length];
      rect(g, c, x, y - tall, 8, tall); rect(g, c, x + 2, y - tall - 6, 4, 6); rect(g, C.ink, x + 2, y - tall - 7, 4, 2);
      rect(g, C.foam, x, y - tall + 5, 8, 4); rect(g, 'rgba(255,255,255,.45)', x + 1, y - tall + 1, 1, tall - 3);
    }
    rect(g, C.woodLight, 0, y, cx - 34, 2); rect(g, C.wood, 0, y + 2, cx - 34, 2);
    rect(g, C.woodLight, cx + 34, y, w, 2); rect(g, C.wood, cx + 34, y + 2, w, 2);
  }
  const p = t % 6, sip = p > 3.6 && p < 5.2;
  const b = teddy({ sip, blink: p > 2 && p < 2.15, level: p > 4.4 && p < 5.2 ? 2 : p >= 5.2 ? 1 : 4 });
  g.drawImage(b, cx - 26, counter - 62 + (sip ? 1 : 0));
  rect(g, C.woodLight, 0, counter, w, 4); rect(g, C.wood, 0, counter + 4, w, h);
  g.fillStyle = '#582819'; for (let x = 10; x < w; x += 26) g.fillRect(x, counter + 4, 1, h);
  for (let i = 0; i < 34; i++) {
    const x = (i * 47 + Math.round(Math.sin(t + i) * 3)) % w, y = Math.floor((i * 31 + t * (7 + (i % 4) * 3)) % counter);
    rect(g, [C.gold, C.red, C.pink, C.foam][i % 4], x, y, 2, i % 3 ? 1 : 2);
  }
}
