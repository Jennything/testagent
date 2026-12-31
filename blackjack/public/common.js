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
// The one-word state of a seat, as everyone may see it.
export function state(v, i) {
  const p = v.seats[i];
  if (p.out) return ['K.O.', 'bad']; if (p.bust) return ['BUST', 'bad']; if (p.fold) return ['FOLD', 'bad'];
  if (v.phase === 'reveal') return p.win ? [`+${p.win}`, 'win'] : ['LOSE', ''];
  if (choosing(v).includes(i)) return ['선택 중', 'go']; if (v.phase === 'pick') return ['READY', ''];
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
  [() => cards(['?', '8H'], 'r1'), 'DEAL', '골드바 5개로 시작. 매 판 참가비를 내고 카드 2장을 골라 1장만 공개!', 'Start with 5 gold. Pay in, pick 2 cards, show one.'],
  [() => cards(['KS', '7D', '9C'], 'r2'), 'HIT/STAND', '차례대로 한 장 더 고르거나 멈춰요. 21을 넘으면 이번 판 탈락!', 'Pick a card or stop. Over 21 and you lose the round.'],
  [() => bars(3), 'BET', '한 바퀴 돌면 골드바를 더 걸거나, 따라가거나, 포기해요.', 'After each lap: raise, call or fold.'],
  [() => cards(['KS', 'AH'], 'r4'), 'SHOWDOWN', '모두 멈추면 동시에 공개. 21에 가장 가까운 사람이 전부 가져가요.', 'All cards flip. Closest to 21 takes all the gold.'],
  [() => icon('belt', 'large'), 'K.O.', '골드바가 0이면 K.O. 끝까지 남으면 챔피언 벨트!', 'No gold, you are K.O. Last one standing wins the belt!'],
];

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
      this.timer = setTimeout(loop, document.hidden ? 1000 : p === 'over' || (p === 'lobby' && !this.last.startAt) ? idle : busy);
    };
    loop();
  }
  stop() { this.stopped = true; clearTimeout(this.timer); }
  left(at) { return Math.max(0, at - Date.now() - this.skew); }
}
let lock;
export async function awake() { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', awake);
