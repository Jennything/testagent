import { newFist, line, startFight, quit, inFight, viewFist } from './fist.mjs';

// Survival blackjack: guests play each other for gold bars. Pure: the clock and the random source are passed in.
export const SEATS = 4, GOLD = 5, ROUNDS = 10, OFFER = 4, DRAW = 3; // pick 2 of OFFER to start, 1 of DRAW to hit
const DODGE = 80; // how often, in percent, a bot passes over a card that would give it 21
const T = { deal: 2600, bot: 1400, turn: 30000, reveal: 5000, over: 12000 };
const BOTS = [['Pixel', 'careful'], ['Mochi', 'steady'], ['Disco', 'wild'], ['Neon', 'steady']];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const say = (s, ko, en) => { s.say = { ko, en }; };
export function newTable(code) {
  const s = { code, v: 1, phase: 'lobby', queue: [], seats: [], round: 0, first: 0, pot: 0, todo: [], bet: 0, deadline: 0, deck: [], ko: [], board: [], champ: null, fist: newFist() };
  say(s, '스캔해서 참가하세요', 'Scan to play'); return s;
}
// Tables saved before the second game existed.
export function upgrade(s) { s.fist ??= newFist(); for (const q of s.queue) q.game ??= 'bj'; return s; }
export function total(cards) {
  let sum = 0, aces = 0;
  for (const c of cards) { const r = c.slice(0, -1); if (r === 'A') { aces++; sum += 11; } else sum += +r || 10; }
  while (sum > 21 && aces) { sum -= 10; aces--; }
  return sum;
}
function shuffled(rnd) {
  const d = [];
  for (const s of 'SHDC') for (const r of RANKS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) { const j = rnd(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

/* ---------- joining ---------- */
export const clean = n => [...String(n ?? '').normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 10).join('');
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const playing = s => !['lobby', 'over', 'fight', 'fightover'].includes(s.phase); // a blackjack hand is on
const err = (ko, en) => new Error(`${ko}\n${en}`);

// game: 'bj' for Last Bear Standing, 'tk' for Teddy Fist, '' while still choosing
export function join(s, id, rawName, game = 'bj', look) {
  const name = clean(rawName);
  if (!name) throw err('닉네임을 입력하세요.', 'Enter a nickname.');
  if (s.queue.some(q => q.id === id) || (playing(s) && s.seats.some(p => p.id === id && !p.out)) || inFight(s, id)) return;
  if (s.queue.some(q => same(q.name, name)) || (playing(s) && s.seats.some(p => p.id !== id && !p.gone && same(p.name, name))) || (s.phase === 'fight' && s.fist.seats.some(p => p.id !== id && !p.gone && same(p.name, name))) || BOTS.some(b => same(b[0], name)))
    throw err('이미 쓰는 닉네임입니다.', 'That nickname is taken.');
  if (s.queue.length >= 30) throw err('대기 인원이 가득 찼습니다.', 'The line is full. Try again later.');
  s.queue.push({ id, name, game, ...(look ? { look } : {}) });
  if (s.phase === 'lobby') say(s, `${name} 입장!`, `${name} is in!`);
}
export function leave(s, id, now) {
  s.queue = s.queue.filter(q => q.id !== id); quit(s, id, now, record);
  const i = playing(s) ? s.seats.findIndex(p => p.id && p.id === id) : -1;
  if (i < 0) return;
  Object.assign(s.seats[i], { gone: true, away: true, id: '' });
  if (picking(s, s.seats[i])) autopick(s.seats[i], () => 0);
  if (s.todo[0] === i) s.deadline = now + T.bot;
}
export function start(s, id, now, rnd) {
  const me = s.queue.find(q => q.id === id);
  if (s.phase !== 'lobby' || !me?.game || !line(s, me.game).slice(0, SEATS).includes(me)) return;
  if (me.game === 'tk') startFight(s, now, rnd); else startGame(s, now, rnd);
}

/* ---------- rounds ---------- */
const auto = p => p.bot || p.away;
const alive = s => s.seats.filter(p => !p.out);
const inHand = p => !p.out && !p.fold && !p.bust;
const live = s => s.seats.filter(inHand);
// Seats in clockwise order from a given seat, keeping those that pass the test.
const around = (s, from, ok) => s.seats.map((_, i) => (from + i) % s.seats.length).filter(i => ok(s.seats[i]));

function startGame(s, now, rnd) {
  const who = line(s, 'bj').slice(0, SEATS); s.queue = s.queue.filter(q => !who.includes(q));
  s.seats = who.map(({ id, name }) => ({ id, name, bot: false }));
  for (const [name, style] of BOTS) if (s.seats.length < SEATS) s.seats.push({ id: '', name, style, bot: true });
  for (const p of s.seats) Object.assign(p, { gold: GOLD, kos: 0, out: false, away: false, misses: 0 });
  Object.assign(s, { round: 0, pot: 0, first: rnd(SEATS) });
  openRound(s, now, rnd);
}
function openRound(s, now, rnd) {
  s.round++; s.phase = 'pick'; s.ko = []; s.todo = []; s.bet = 0; s.show = false; s.deck = shuffled(rnd);
  s.first = around(s, s.first + 1, p => !p.out)[0];
  s.ante = 1;
  for (const p of s.seats) Object.assign(p, { cards: [], offer: [], ready: false, stand: false, fold: false, bust: false, win: 0, back: 0, paid: 0, put: 0, last: '' });
  for (const p of alive(s)) { p.gold -= s.ante; p.put = s.ante; s.pot += s.ante; p.offer = s.deck.splice(-OFFER); if (auto(p)) autopick(p, rnd); }
  s.deadline = now + T.deal;
  say(s, `${s.round}라운드. 각자 골드바 ${s.ante}개`, `Round ${s.round}. ${s.ante} gold each`);
}
// Guests take as long as they like to hit or stand; only betting is timed.
const untimed = s => s.phase === 'turn' && !auto(s.seats[s.todo[0]]);
function ask(s, now) { s.deadline = untimed(s) ? 0 : now + (auto(s.seats[s.todo[0]]) ? T.bot : T.turn); }
// Every guest picks two face-down cards, then which of them to show. The hidden one is always cards[0].
const picking = (s, p) => s.phase === 'pick' && !p.out && !p.ready;
function show(p, n) { if (!n) p.cards.reverse(); p.ready = true; }
function autopick(p, rnd) {
  if (!p.cards.length) {
    const [a, b, c, d] = p.offer, pairs = [[a, b], [c, d], [a, c], [b, d]];
    p.cards = (p.bot && rnd(100) < DODGE && pairs.find(x => total(x) !== 21)) || pairs[0];
  }
  p.offer = []; const [a, b] = p.cards.map(c => total([c]));
  show(p, rnd(100) < 70 ? +(b < a) : +(b >= a)); // mostly keeps the better card hidden
}
export function pick(s, id, op, n) {
  const p = s.seats.find(p => p.id && p.id === id);
  if (!p || !picking(s, p) || p.away) throw err('지금은 할 수 없습니다.', 'You cannot do that now.');
  const ok = (x, max) => Number.isInteger(x) && x >= 0 && x < max;
  if (op === 'take' && !p.cards.length && Array.isArray(n) && n.length === 2 && n[0] !== n[1] && n.every(x => ok(x, OFFER))) { p.cards = n.map(x => p.offer[x]); p.offer = []; }
  else if (op === 'show' && p.cards.length && ok(n, 2)) show(p, n);
  else throw err('잘못된 선택입니다.', 'You cannot pick that.');
  p.misses = 0;
}
function lap(s, now) {
  s.phase = 'turn'; s.todo = around(s, s.first, p => inHand(p) && !p.stand);
  if (!s.todo.length) return showdown(s, now);
  ask(s, now);
}
// The most a seat may have bet this lap: one bar in round 1, then whatever they own, as long as somebody else could match it.
function most(s, i) {
  const has = p => p.paid + p.gold;
  return Math.min(s.round === 1 ? 1 : Infinity, has(s.seats[i]), Math.max(0, ...live(s).filter(p => p !== s.seats[i]).map(has)));
}
const canBet = p => inHand(p) && p.gold > 0; // all in means no more betting, but still hitting and standing
function betting(s, now) {
  s.bet = 0;
  for (const p of s.seats) { p.paid = 0; p.last = ''; }
  if (s.seats.filter(canBet).length < 2) return lap(s, now);
  s.phase = 'bet'; s.todo = around(s, s.first, canBet); ask(s, now);
}
// Called when a decision is done: carry on, or close the lap.
function next(s, now) {
  s.todo.shift();
  s.todo = s.todo.filter(i => (s.phase === 'bet' ? canBet : inHand)(s.seats[i]));
  if (live(s).length === 1) return award(s, now);
  if (s.todo.length) return ask(s, now);
  if (s.phase === 'turn') return betting(s, now);
  lap(s, now);
}
function showdown(s, now) { s.show = true; award(s, now); }
// Nobody can win more from a player than they put in themselves, so the pot is paid out in layers, one per all-in.
function award(s, now) {
  const left = live(s), start = s.seats.map(p => p.put), high = [...start].sort((a, b) => b - a), top = s.seats[start.indexOf(high[0])];
  if (left.length > 1 && high[0] > high[1]) { top.back = high[0] - high[1]; top.gold += top.back; top.put -= top.back; s.pot -= top.back; } // a bet nobody matched goes back
  const levels = left.length > 1 ? [...new Set(left.map(p => p.put))].sort((a, b) => a - b) : [Infinity];
  const layers = []; let below = 0, rest = s.pot;
  levels.forEach((to, k) => {
    const last = k === levels.length - 1, inIt = left.length > 1 ? left.filter(p => p.put >= to) : left;
    const money = last ? rest : s.seats.reduce((n, p) => n + Math.min(p.put, to) - Math.min(p.put, below), k ? 0 : s.pot - s.seats.reduce((n, p) => n + p.put, 0));
    const best = Math.max(...inIt.map(p => total(p.cards))), won = inIt.filter(p => total(p.cards) === best), share = Math.floor(money / won.length);
    for (const p of won) { p.win += share; p.gold += share; }
    s.pot -= share * won.length; // an odd bar rides into the next pot
    rest -= money; below = to; layers.push({ to, won });
  });
  s.phase = 'reveal'; s.todo = []; s.deadline = now + T.reveal;
  const killers = new Set(); s.ko = [];
  for (const p of s.seats) if (!p.out && !p.gold) {
    p.out = true; p.round = s.round; s.ko.push(p.name);
    for (const w of (layers.find(l => l.to >= p.put) ?? layers.at(-1)).won) { w.kos++; killers.add(w.name); }
  }
  const main = layers[0].won, side = s.seats.filter(p => p.win && !main.includes(p)), name = a => a.map(p => p.name).join(' & '), with21 = s.show ? ` ${total(main[0].cards)}` : '';
  if (s.ko.length) say(s, `${[...killers].join(' & ')} K.O. ${s.ko.join(', ')}!`, `${s.ko.join(', ')} ${s.ko.length > 1 ? 'are' : 'is'} out of gold`);
  else if (main.length > 1) say(s, `${name(main)}${with21} 무승부. 골드바 ${main[0].win}개씩`, `Tie. ${main[0].win} gold each`);
  else if (side.length) say(s, `${name(main)}${with21} 승리! ${main[0].win}개, ${side.map(p => `${p.name} ${p.win}개`).join(', ')}`, `${name(main)} wins the main pot`);
  else say(s, `${name(main)}${with21} 승리! 골드바 ${main[0].win}개 획득`, `${name(main)} takes ${main[0].win} gold`);
}

/* ---------- decisions ---------- */
function move(s, i, op, now, n = 0) {
  const p = s.seats[i];
  if (s.phase === 'turn' && op === 'stand') { p.stand = true; p.last = 'STAND'; say(s, `${p.name} 스탠드`, `${p.name} stands`); }
  else if (s.phase === 'turn' && op === 'hit') {
    p.cards.push(...s.deck.splice(-1 - n, 1)); p.last = 'HIT'; p.bust = total(p.cards) > 21;
    if (p.bust) say(s, `${p.name} ${total(p.cards)}, 버스트!`, `${p.name} busts!`); else say(s, `${p.name} 히트`, `${p.name} hits`);
  } else if (s.phase === 'bet' && op === 'check' && p.paid === s.bet) { p.last = 'CHECK'; say(s, `${p.name} 체크`, `${p.name} checks`); }
  else if (s.phase === 'bet' && op === 'call' && p.paid < s.bet) {
    pay(s, p, Math.min(s.bet, p.paid + p.gold)); p.last = p.gold ? 'CALL' : 'ALL IN';
    if (p.gold) say(s, `${p.name} 콜`, `${p.name} calls`); else say(s, `${p.name} 올인으로 콜!`, `${p.name} calls all in!`);
  }
  else if (s.phase === 'bet' && op === 'fold' && p.paid < s.bet) { p.fold = true; p.last = 'FOLD'; say(s, `${p.name} 폴드`, `${p.name} folds`); }
  else if (s.phase === 'bet' && op === 'raise' && s.bet + n <= most(s, i)) {
    s.bet += n; pay(s, p, s.bet); p.last = p.gold ? 'RAISE' : 'ALL IN';
    if (p.gold) say(s, `${p.name} 레이즈! 골드바 ${s.bet}개`, `${p.name} raises to ${s.bet}`); else say(s, `${p.name} 올인! 골드바 ${s.bet}개`, `${p.name} is all in with ${s.bet}!`);
    s.todo = [i, ...around(s, i + 1, canBet).filter(j => j !== i)]; // everyone else must answer
  } else throw err('지금은 할 수 없습니다.', 'You cannot do that now.');
  next(s, now);
}
function pay(s, p, to) { const n = to - p.paid; p.gold -= n; p.put += n; p.paid = to; s.pot += n; }

const here = p => { p.away = false; p.misses = 0; };
export function act(s, id, op, now, n = op === 'raise' ? 1 : 0) {
  const i = s.todo[0], p = s.seats[i];
  if (!['turn', 'bet'].includes(s.phase) || !p || !id || p.id !== id) throw err('내 차례가 아닙니다.', 'It is not your turn.');
  if (!['hit', 'stand', 'check', 'call', 'raise', 'fold'].includes(op)) throw err('잘못된 동작입니다.', 'Unknown move.');
  if (op === 'hit' && !(Number.isInteger(n) && n >= 0 && n < DRAW)) throw err('잘못된 선택입니다.', 'You cannot pick that.');
  if (op === 'raise' && !(Number.isInteger(n) && n > 0)) throw err('잘못된 선택입니다.', 'You cannot pick that.');
  move(s, i, op, now, n); here(p);
}
export function back(s, id, now) {
  const i = s.seats.findIndex(p => p.id && p.id === id), p = s.seats[i];
  if (!p?.away) return;
  here(p); if (s.todo[0] === i) ask(s, now);
}
// The host's way past a guest who has walked off: a bot plays for them until they tap back in.
export function skip(s, now, rnd) {
  const late = s.seats.filter(p => picking(s, p));
  if (late.length) { for (const p of late) { p.away = true; autopick(p, rnd); } return; }
  if (!untimed(s)) throw err('건너뛸 차례가 아닙니다.', 'Nobody to skip.');
  s.seats[s.todo[0]].away = true; ask(s, now);
}
// Which of the three face-down cards an automatic player takes.
function draw(s, p, rnd) {
  if (!p.bot || rnd(100) >= DODGE) return 0;
  return Math.max(0, [0, 1, 2].findIndex(n => total([...p.cards, s.deck.at(-1 - n)]) !== 21));
}
// Bots use their own cards and what is face up, nothing else. Returns the move and, for a raise, how many bars.
function think(s, p, rnd) {
  const mine = total(p.cards), chance = n => rnd(100) < n;
  if (s.phase === 'turn') {
    const threat = Math.max(0, ...live(s).filter(o => o !== p).map(o => total(o.cards.slice(1))));
    const goal = { careful: 15, steady: 17, wild: 18 }[p.style] ?? 16;
    return mine < goal || (mine === 17 && threat > 17) ? ['hit', draw(s, p, rnd)] : ['stand'];
  }
  const room = most(s, s.seats.indexOf(p)) - s.bet, due = s.bet - p.paid;
  if (room > 0 && chance(mine >= 20 ? 70 : mine >= 18 ? 30 : p.style === 'wild' ? 20 : 5)) {
    const all = mine >= 20 && chance(p.style === 'wild' ? 25 : 8), up = mine >= 20 ? 1 + rnd(3) : 1 + (rnd(4) === 0);
    return ['raise', all ? room : Math.min(room, up)];
  }
  if (!due) return ['check'];
  if (due > 2 || due * 2 > p.gold) return [chance(mine >= 20 ? 95 : mine === 19 ? 75 : mine === 18 ? 45 : mine === 17 ? 25 : 8) ? 'call' : 'fold']; // a big bet needs a real hand
  return [chance(mine >= 19 ? 97 : mine >= 17 ? 75 : !p.stand ? 60 : p.style === 'careful' ? 15 : 35) ? 'call' : 'fold'];
}

/* ---------- the end of a game ---------- */
function leaders(s) {
  const a = alive(s), top = Math.max(...a.map(p => p.gold)); return a.filter(p => p.gold === top);
}
// Adds a finished game to a leaderboard and returns the new holder of its belt.
export function record(t, seats, winner, now) {
  const w = seats[winner], kept = t.champ && same(t.champ.name, w.name) && t.champ.bot === w.bot;
  for (const p of seats) if (!p.bot) {
    let b = t.board.find(b => same(b.name, p.name));
    if (!b) t.board.push(b = { name: p.name, wins: 0, kos: 0, at: now });
    b.kos += p.kos; if (p === w) { b.wins++; b.at = now; }
  }
  t.board.sort((a, b) => b.wins - a.wins || b.kos - a.kos || a.at - b.at); t.board.length = Math.min(100, t.board.length);
  return { name: w.name, bot: w.bot, streak: kept ? t.champ.streak + 1 : 0 };
}
function finish(s, now) {
  const w = leaders(s).sort((a, b) => b.kos - a.kos)[0];
  s.phase = 'over'; s.deadline = now + T.over; s.pot = 0; s.winner = s.seats.indexOf(w);
  s.champ = record(s, s.seats, s.winner, now); const kept = s.champ.streak > 0;
  if (kept) say(s, `${w.name} 벨트 방어 ${s.champ.streak}회!`, `${w.name} keeps the belt!`); else say(s, `새 챔피언 ${w.name}!`, `${w.name} is the new champion!`);
}

// Moves the table on if its timer has run out. Returns true if anything changed.
export function advance(s, now, rnd) {
  if (s.phase === 'lobby') return false;
  if (s.phase.startsWith('fight')) {
    if (now < s.deadline) return false;
    s.phase = 'lobby'; s.fist.seats = []; say(s, '스캔해서 참가하세요', 'Scan to play'); return true;
  }
  if (untimed(s) || s.seats.some(p => picking(s, p)) || now < s.deadline) return false;
  step(s, now, rnd);
  // Once every guest is out of the hand the bots finish it at once, so nobody sits and watches.
  while (['turn', 'bet'].includes(s.phase) && !live(s).some(p => !p.bot && !p.gone)) step(s, now, rnd);
  return true;
}
function step(s, now, rnd) {
  if (s.phase === 'pick') lap(s, now);
  else if (s.phase === 'turn' || s.phase === 'bet') {
    const i = s.todo[0], p = s.seats[i];
    if (auto(p)) { const [op, n] = think(s, p, rnd); move(s, i, op, now, n); }
    else { if (++p.misses > 1) p.away = true; move(s, i, p.paid < s.bet ? 'fold' : 'check', now); }
  } else if (s.phase === 'reveal') {
    const people = s.seats.some(p => !p.bot && !p.gone && !p.out);
    // Past the last round a tie for first plays on until someone leads.
    if (alive(s).length === 1 || !people || (s.round >= ROUNDS && (leaders(s).length === 1 || s.round >= ROUNDS + 5))) finish(s, now); else openRound(s, now, rnd);
  } else { Object.assign(s, { phase: 'lobby', seats: [], deck: [], ko: [], todo: [] }); say(s, '스캔해서 참가하세요', 'Scan to play'); }
}

// What a client may see. A face-down card goes only to the phone that holds it, so the big screen can never leak it.
export function view(s, id, now) {
  const seat = id ? s.seats.findIndex(p => p.id === id) : -1;
  return {
    code: s.code, v: s.v, now, phase: s.phase, deadline: s.deadline, round: s.round, rounds: ROUNDS, ante: s.ante, pot: s.pot,
    turn: s.todo[0] ?? -1, bet: s.bet, show: !!s.show, ko: s.ko, say: s.say, champ: s.champ, winner: s.winner,
    seats: s.seats.map((p, i) => {
      const open = p.bust || (s.show && !p.fold && ['reveal', 'over'].includes(s.phase)), all = p.cards ?? [];
      return { name: p.name, bot: p.bot, gold: p.gold, kos: p.kos, out: p.out, away: p.away, gone: !!p.gone, stand: p.stand, fold: p.fold, bust: p.bust, win: p.win, back: p.back || 0, paid: p.paid, put: p.put || 0, last: p.last, ready: p.ready,
        cards: all.length || p.out || i === seat ? all.map((c, j) => (j && p.ready) || open || i === seat ? c : '?') : ['?', '?'], open, sum: open ? total(all) : p.ready ? total(all.slice(1)) : 0, ...(i === seat ? { mine: total(all), offer: p.offer?.length ?? 0, max: s.phase === 'bet' && s.todo[0] === i ? most(s, i) : 0 } : {}) };
    }),
    lines: { bj: line(s, 'bj').map(q => ({ name: q.name })), tk: line(s, 'tk').map(q => ({ name: q.name, look: q.look })), '': line(s, '').map(q => ({ name: q.name })) }, fist: viewFist(s, id), board: s.board.slice(0, 10).map(({ name, wins, kos }) => ({ name, wins, kos })),
    you: id ? { seat, game: s.queue.find(q => q.id === id)?.game ?? null, queue: line(s, s.queue.find(q => q.id === id)?.game).findIndex(q => q.id === id) } : null,
  };
}
