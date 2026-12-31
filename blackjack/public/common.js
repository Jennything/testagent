import { MOVES as SKILL } from './fist-engine.js';
import { card, head, gold, belt, SEAT, SKIN } from './art.js';

export const $ = id => document.getElementById(id);
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) n[k] = v; else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...kids.flat(Infinity).filter(x => x != null && x !== false)); // strings become text nodes, never HTML
  return n;
}
export const fonts = Promise.all(['16px "Press Start 2P"', '12px Galmuri11', '8px Galmuri7'].map(f => document.fonts.load(f)));

const art = {};
const src = (key, draw) => art[key] ??= draw().toDataURL();
export const bear = (seat, hat) => el('img', { class: 'bear', alt: '', src: seat < 0 ? src('dealer', () => head(SKIN.silver)) : src('h' + seat + !!hat, () => head(SEAT[seat], hat)) });
const NAMES = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' }, SUITS = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
const seen = new Set();
// A row of cards. Only cards that were not on the table a moment ago animate in.
export function cards(list, key) {
  return el('div', { class: 'cards', style: `--n:${list.length}` }, list.map((c, i) => {
    const k = `${key}/${i}/${c}`, fresh = !seen.has(k); seen.add(k);
    return el('img', { class: fresh ? 'card fresh' : 'card', style: `--i:${i}`, src: src('c' + c, () => card(c)), alt: c === '?' ? 'Face-down card' : `${NAMES[c.slice(0, -1)] || c.slice(0, -1)} of ${SUITS[c.slice(-1)]}` });
  }));
}
export const px = (t, cls = '') => el('span', { class: 'px ' + cls }, String(t));
export const icon = (name, cls = '') => el('img', { class: `ico ${name} ${cls}`, alt: name === 'belt' ? 'Champion' : 'Gold', src: src(name, name === 'belt' ? belt : gold) });
// Up to six bars are drawn one by one; more become a number.
export const bars = n => n > 6 ? el('span', { class: 'bars' }, icon('gold'), px('x' + n)) : el('span', { class: 'bars', 'aria-label': `${n} gold` }, Array.from({ length: n }, () => icon('gold')));
export const isChamp = (v, p) => v.champ && v.champ.name.toLowerCase() === p.name.toLowerCase() && v.champ.bot === p.bot;
export const board = (rows, max, mine = '') => el('ol', { class: 'board' }, rows.length
  ? rows.slice(0, max).map((r, i) => el('li', { class: r.name === mine ? 'mine' : '' }, el('i', {}, String(i + 1)), el('span', {}, r.name), el('b', {}, `${r.wins}W ${r.kos}KO`)))
  : el('li', { class: 'none' }, '아직 기록이 없습니다 \u00b7 No results yet'));
export const champion = v => v.champ && el('div', { class: 'champ' }, icon('belt'), el('div', {}, el('strong', {}, v.champ.name + (v.champ.bot ? ' (bot)' : '')), el('small', {}, v.champ.streak ? `벨트 방어 ${v.champ.streak}회 \u00b7 ${v.champ.streak} title defense${v.champ.streak > 1 ? 's' : ''}` : '현재 챔피언 \u00b7 Champion')));
// Seats the table is waiting for, and the line that says so.
export const choosing = v => v.phase === 'pick' ? v.seats.map((p, i) => p.out || p.ready ? -1 : i).filter(i => i >= 0) : ['turn', 'bet'].includes(v.phase) ? [v.turn] : [];
export function status(v) {
  const who = choosing(v).map(i => v.seats[i].name), names = who.join(', ');
  return who.length ? [`${names} 선택 중`, who.length > 1 ? 'Choosing' : `${names} is choosing`] : [v.say.ko, v.say.en];
}
// Everyone shares one table, whatever link they came by. ?room=ABCDE opens a separate one for testing.
const asked = new URLSearchParams(location.search).get('room')?.toUpperCase();
export const ROOM = /^[A-Z]{5}$/.test(asked) ? asked : 'TEDDY';
if (ROOM === 'TEDDY' && location.search) history.replaceState(null, '', location.pathname);
/* ---------- effects ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mid = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
// Gold bars fly from one element to another, one after the other.
export function fly(from, to, n) {
  if (!from || !to || calm.matches || document.hidden) return;
  const [ax, ay] = mid(from), [bx, by] = mid(to), size = Math.max(30, innerWidth * .032);
  for (let i = 0; i < Math.min(n, 8); i++) {
    const g = icon('gold', 'flying'); g.style.cssText = `left:${ax - size / 2}px;top:${ay - size / 3}px;width:${size}px`; document.body.append(g);
    const x = bx - ax, y = by - ay;
    g.animate([{ transform: 'none' }, { transform: `translate(${x / 2}px,${y / 2 - size * 1.6}px) scale(1.7)` }, { transform: `translate(${x}px,${y}px)` }], { duration: 750, delay: i * 110, easing: 'ease-in-out', fill: 'both' }).onfinish = () => g.remove();
  }
}
// Compares two views and shows the gold that moved between them. spot(i) is where seat i keeps its gold.
export function goldMoves(old, v, spot, pot) {
  if (!old || !v.seats.length || !['pick', 'turn', 'bet', 'reveal'].includes(v.phase)) return;
  const fresh = old.round !== v.round || !old.seats.length;
  v.seats.forEach((p, i) => { const n = p.put - (fresh ? 0 : old.seats[i].put); if (n > 0) fly(spot(i), pot, n); });
  if (v.phase === 'reveal' && (fresh || old.phase !== 'reveal')) setTimeout(() => v.seats.forEach((p, i) => p.win + p.back && fly(pot, spot(i), p.win + p.back)), 500);
}
// Square pixel confetti from points on the page; rain falls from the whole top edge.
let paper = [], sheet;
export function confetti(points, rain) {
  if (calm.matches || document.hidden) return;
  const u = Math.max(5, Math.round(innerWidth / 160)), add = (x, y, vx, vy, wait) => paper.push({ x, y, vx, vy, wait, s: u * (1 + Math.random()), c: ['#22e6ff', '#ff2fa8', '#ffc531', '#c9a6ff', '#aab1c0', '#7ff0cf'][Math.random() * 6 | 0], t: Math.random() * 6 }), k = innerHeight / 700;
  for (const [x, y] of points) for (let i = 0; i < 70; i++) { const a = Math.random() * Math.PI * 2, f = (2 + Math.random() * 7) * k; add(x, y, Math.cos(a) * f, Math.sin(a) * f - 5 * k, 0); }
  if (rain) for (let i = 0; i < 220; i++) add(Math.random() * innerWidth, -20, (Math.random() - .5) * 2, (2 + Math.random() * 3) * k, Math.random() * 200);
  if (sheet) return;
  sheet = document.body.appendChild(el('canvas', { class: 'confetti', 'aria-hidden': 'true' })); sheet.width = innerWidth; sheet.height = innerHeight;
  const g = sheet.getContext('2d'); let was = performance.now();
  requestAnimationFrame(function step(now) {
    const d = Math.min(3, (now - was) / 16.7); was = now; g.clearRect(0, 0, sheet.width, sheet.height);
    for (const p of paper) {
      if ((p.wait -= d) > 0) continue;
      p.vy = Math.min(p.vy + .16 * k * d, 5 * k); p.vx *= .985; p.x += p.vx * d; p.y += p.vy * d; p.t += .12 * d;
      g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, Math.max(2, p.s * Math.abs(Math.cos(p.t))));
    }
    paper = paper.filter(p => p.y < sheet.height + 20);
    if (paper.length) requestAnimationFrame(step); else { sheet.remove(); sheet = null; }
  });
}
export const middle = mid;
export const countdown = v => el('b', { class: 'px', 'data-count': v.deadline });
export function tick(table) {
  for (const i of document.querySelectorAll('[data-at]')) i.style.width = Math.min(100, table.left(+i.dataset.at) / +i.dataset.total * 100) + '%';
  for (const i of document.querySelectorAll('[data-count]')) i.textContent = Math.max(1, Math.ceil(table.left(+i.dataset.count) / 1000));
}
// The one-word state of a seat, as everyone may see it.
export function state(v, i) {
  const p = v.seats[i];
  if (p.out) return ['K.O.', 'bad']; if (p.bust) return ['BUST', 'bad']; if (p.fold) return ['FOLD', 'bad'];
  if (v.phase === 'reveal') return p.win ? [`+${p.win}`, 'win'] : p.back ? [`반환 +${p.back}`, ''] : ['LOSE', ''];
  if (choosing(v).includes(i)) return ['선택 중', 'go']; if (v.phase === 'pick') return ['READY', ''];
  if (!p.gold) return ['ALL IN', 'win'];
  return v.phase === 'bet' && p.last ? [p.last, p.last === 'RAISE' ? 'win' : ''] : p.stand ? ['STAND', ''] : p.last ? [p.last, ''] : null;
}
export const shown = p => !p.cards.length ? '' : !p.ready ? '?' : p.open ? p.sum : `${p.sum} + ?`;
// What a lettered card counts for in this hand; an ace is 11 until that would go over 21.
export function worth(hand) {
  let sum = hand.reduce((n, c) => n + (c[0] === 'A' ? 11 : +c.slice(0, -1) || 10), 0);
  return hand.map(c => { if (c[0] === 'A') { if (sum <= 21) return 11; sum -= 10; return 1; } return /^[JQK]/.test(c) ? 10 : 0; });
}
export const FACES = ['J \u00b7 Q \u00b7 K = 10,  A = 1 또는 11', 'A = 1 or 11'];
export const RULES = [
  [() => cards(['?', '8H'], 'r1'), 'DEAL', '골드바 5개로 시작. 매 판 1개를 내고 카드 2장을 골라 1장만 공개!', 'Start with 5 gold. Pay in, pick 2 cards, show one.'],
  [() => cards(['KS', '7D', '9C'], 'r2'), 'HIT/STAND', '차례대로 한 장 더 고르거나 멈춰요. 21을 넘으면 이번 판 탈락!', 'Pick a card or stop. Over 21 and you lose the round.'],
  [() => bars(3), 'BET', '1라운드는 1개까지, 2라운드부터는 원하는 만큼! 올인도 가능해요.', 'Round 1: one gold. Then bet any amount, or go all in.'],
  [() => cards(['KS', 'AH'], 'r4'), 'SHOWDOWN', '모두 멈추면 동시에 공개. 21에 가장 가까운 사람이 전부 가져가요.', 'All cards flip. Closest to 21 takes all the gold.'],
  [() => icon('belt', 'large'), 'K.O.', '골드바가 0이면 K.O. 끝까지 남으면 챔피언 벨트!', 'No gold, you are K.O. Last one standing wins the belt!'],
];

export const MOVES = [['upper', '펀치 3번', 'PUNCH x3'], ['rush', '\u2192 \u2192 펀치', 'Forward twice, PUNCH'], ['ball', '\u2193 \u2192 펀치', 'Down, forward, PUNCH'], ['sweep', '\u2193 + 킥', 'Down + KICK'], ['dive', '점프하고 킥', 'JUMP, then KICK'], ['super', '게이지가 차면 펀치 + 킥 같이', 'Full gauge: PUNCH + KICK']].map(([m, ko, en]) => ({ pose: SKILL[m].pose, name: SKILL[m].name, ko, en }));

/* ---------- talking to the table ---------- */
export class Table {
  constructor(code, id, onView, onDown) { Object.assign(this, { code, id, onView, onDown, v: 0, skew: 0, fails: 0 }); }
  async send(body) {
    const r = await fetch('/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: this.code, id: this.id, ...body }), signal: AbortSignal.timeout(10000) })
      .catch(() => { throw new Error('No connection. Check your internet and try again.'); });
    const j = await r.json().catch(() => ({ error: 'Something went wrong. Try again.' }));
    if (!r.ok) throw new Error(j.error);
    if (j.id) this.id = j.id;
    this.take(j); return j;
  }
  take(view) { if (view.v < this.v) return; this.v = view.v; this.skew = view.now - Date.now(); this.last = view; this.onView(view); }
  async poll() {
    const r = await fetch(`/api?t=${this.code}&v=${this.v}`, { headers: this.id ? { 'x-player': this.id } : {}, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (r.status === 404) { this.stop(); this.onDown('gone'); return; }
    if (r.status === 200) this.take(await r.json()); else if (r.status !== 204) throw 0;
    if (this.fails > 2) this.onDown(''); this.fails = 0;
  }
  // busy / idle: milliseconds between checks while a game runs and while the lobby waits
  run(busy, idle) {
    const loop = async () => {
      if (this.stopped) return;
      if (!document.hidden) { try { await this.poll(); } catch { if (++this.fails === 3) this.onDown('offline'); } }
      const p = this.last?.phase;
      this.timer = setTimeout(loop, document.hidden ? 1000 : ['over', 'lobby', 'fight', 'fightover'].includes(p) ? idle : busy);
    };
    loop();
  }
  stop() { this.stopped = true; clearTimeout(this.timer); }
  left(at) { return Math.max(0, at - Date.now() - this.skew); }
}
let lock;
export async function awake() { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', awake);
