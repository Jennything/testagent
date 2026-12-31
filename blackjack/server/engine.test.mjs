import test from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import * as G from './engine.mjs';
import { handle } from './api.mjs';

const zero = () => 0;
function game(n = 4) { const s = G.newTable('ABCDE'); for (let i = 0; i < n; i++) G.join(s, 'id' + i, 'P' + i); G.start(s, 'id0', 0, zero); assert.equal(s.phase, 'pick', 'START starts at once'); return s; }
// Sets the hands and lets seat 0 act first.
function hands(s, ...h) { s.seats.forEach((p, i) => Object.assign(p, { cards: h[i], offer: [], ready: true })); s.first = 0; G.advance(s, s.deadline, zero); return s; }
const go = (s, ...ops) => { for (const op of ops) { const i = s.todo[0]; G.act(s, 'id' + i, op, 9000); } };
const gold = s => s.seats.reduce((n, p) => n + p.gold, 0) + s.pot;

test('hand totals', () => { for (const [c, n] of [[['AS', 'KH'], 21], [['AS', 'AH'], 12], [['10S', '6H', 'AC'], 17], [['KS', 'QH', '2C'], 22]]) assert.equal(G.total(c), n); });
test('bots fill empty seats; a fifth guest waits', () => {
  assert.deepEqual([1, 2, 4].map(n => game(n).seats.filter(p => p.bot).length), [3, 2, 0]);
  const s = game(5); assert.equal(s.queue[0].name, 'P4'); assert.equal(s.pot, 4); assert.ok(s.seats.every(p => p.gold === 4 && p.offer.length === 4 && !p.cards.length));
});
test('lap, then betting, then showdown: closest to 21 takes all', () => {
  const s = hands(game(), ['KS', '9S'], ['KH', 'QH'], ['KD', '8D'], ['KC', '7C']);
  s.round = 2; go(s, 'stand', 'stand', 'stand', 'stand'); assert.equal(s.phase, 'bet');
  go(s, 'raise', 'call', 'fold', 'raise'); assert.equal(s.bet, 2); assert.deepEqual(s.todo, [0, 1], 'folded seat is skipped');
  assert.throws(() => go(s, 'check'), /cannot/);
  go(s, 'call', 'call'); assert.equal(s.phase, 'reveal'); assert.equal(s.seats[1].win, 10); assert.equal(s.seats[1].gold, 12); assert.equal(gold(s), 20);
});
test('ties split and an odd bar rides on; last one in wins unseen', () => {
  let s = hands(game(), ['KS', '9S'], ['KH', '9H'], ['KD', '9D'], ['KC', '7C']); go(s, 'stand', 'stand', 'stand', 'stand', 'check', 'check', 'check', 'check');
  assert.deepEqual(s.seats.map(p => p.win), [1, 1, 1, 0]); assert.equal(s.pot, 1); assert.equal(gold(s), 20);
  s = hands(game(), ['KS', '9S'], ['KH', '9H'], ['KD', '9D'], ['KC', '7C']); go(s, 'stand', 'stand', 'stand', 'stand', 'raise', 'fold', 'fold', 'fold');
  assert.equal(s.phase, 'reveal'); assert.equal(G.view(s, '', 0).seats[0].cards[0], '?'); assert.equal(s.seats[0].gold, 8);
});
test('over 21 is out at once and face up; hitting continues lap by lap', () => {
  const s = hands(game(), ['KS', '6S'], ['5H', '2H'], ['KD', '8D'], ['KC', '7C']); s.deck.push('3C', 'KH');
  go(s, 'hit'); assert.ok(s.seats[0].bust); assert.equal(G.view(s, 'id1', 0).seats[0].cards[0], 'KS');
  go(s, 'hit', 'stand', 'stand'); assert.equal(s.phase, 'bet'); go(s, 'check', 'check', 'check'); assert.equal(s.phase, 'turn'); assert.deepEqual(s.todo, [1]);
});
test('round 1 bets one bar at most; later any amount, up to what someone else could match', () => {
  const at = r => { const s = hands(game(), ['KS', '9S'], ['KH', 'QH'], ['KD', '8D'], ['KC', '7C']); s.round = r; go(s, 'stand', 'stand', 'stand', 'stand'); return s; };
  let s = at(1); assert.equal(G.view(s, 'id0', 0).seats[0].max, 1); assert.throws(() => G.act(s, 'id0', 'raise', 0, 2)); go(s, 'raise'); assert.throws(() => go(s, 'raise'));
  s = at(2); s.seats[0].gold = 9; assert.equal(G.view(s, 'id0', 0).seats[0].max, 4); for (const n of [5, 0, -1, 1.5, '2']) assert.throws(() => G.act(s, 'id0', 'raise', 0, n)); G.act(s, 'id0', 'raise', 0, 3); assert.equal(s.seats[0].gold, 6); assert.equal(s.bet, 3);
  assert.equal(G.view(s, 'id2', 0).seats[1].max, undefined);
});
test('all in: a short stack wins only what it matched, the rest is a side pot, unmatched gold goes back', () => {
  const s = hands(game(), ['KS', 'QS'], ['KH', '9H'], ['KD', '8D'], ['KC', '7C']); s.round = 2; [1, 6, 9, 0].forEach((g, i) => s.seats[i].gold = g); s.seats[3].fold = true; const sum = gold(s);
  go(s, 'stand', 'stand', 'stand'); go(s, 'raise'); assert.equal(s.seats[0].last, 'ALL IN'); G.act(s, 'id1', 'raise', 0, 5); assert.equal(s.seats[1].gold, 0); go(s, 'call'); assert.equal(s.phase, 'reveal');
  assert.deepEqual(s.seats.map(p => p.win), [7, 10, 0, 0]); assert.equal(s.seats[2].gold, 3); assert.equal(gold(s), sum); assert.deepEqual(s.ko, ['P3']); assert.equal(s.seats[0].kos, 1);
  const u = hands(game(), ['KS', '6S'], ['KH', '9H'], ['KD', '8D'], ['KC', '7C']); u.round = 2; [6, 2, 6, 6].forEach((g, i) => u.seats[i].gold = g);
  go(u, 'stand', 'stand', 'stand', 'stand'); G.act(u, 'id0', 'raise', 0, 6); go(u, 'call', 'fold', 'fold'); assert.equal(u.seats[0].back, 4); assert.equal(u.seats[0].gold, 4); assert.equal(u.seats[1].win, 8); assert.deepEqual(u.ko, []);
});
test('an all-in player still hits and stands; nobody left to bet goes straight on; no gold is a K.O.', () => {
  const s = hands(game(), ['2S', '3S'], ['KH', 'QH'], ['KD', '8D'], ['KC', '7C']); s.round = 2; s.deck.push('4C', '5C'); go(s, 'hit', 'stand', 'stand', 'stand');
  G.act(s, 'id0', 'raise', 0, 4); go(s, 'call', 'fold', 'fold'); assert.equal(s.phase, 'turn'); assert.deepEqual(s.todo, [0]); go(s, 'hit'); assert.equal(s.phase, 'turn', 'no bets left'); go(s, 'stand');
  assert.deepEqual(s.ko, ['P0']); assert.equal(s.seats[1].kos, 1); G.join(s, 'id0', 'P0'); assert.equal(s.queue.length, 1, 'a knocked-out guest can queue again');
});
test('belt: won, defended, lost', () => {
  const s = game(); const win = i => { s.phase = 'reveal'; s.seats.forEach((p, j) => p.out = j !== i); G.advance(s, s.deadline = 1, zero); };
  win(0); assert.deepEqual(s.champ, { name: 'P0', bot: false, streak: 0 }); win(0); assert.equal(s.champ.streak, 1); win(1); assert.deepEqual(s.champ, { name: 'P1', bot: false, streak: 0 });
  assert.deepEqual(s.board.map(b => [b.name, b.wins]).slice(0, 2), [['P0', 2], ['P1', 1]]);
});
test('face-down cards, deck and ids never leave the server', () => {
  const s = hands(game(), ['KS', '9S'], ['QH', '9H'], ['JD', '9D'], ['10C', '7C']);
  for (const id of ['', 'id1', 'nope']) {
    const v = G.view(s, id, 0), t = JSON.stringify(v);
    assert.ok(!t.includes('deck') && !/id\d/.test(t)); v.seats.forEach((p, i) => { const own = id === 'id' + i; assert.equal(p.cards[0] === '?', !own); assert.equal(p.sum, i === 3 ? 7 : 9); assert.equal('mine' in p, own); });
  }
});
test('picking cards: two of four, then which one to show', () => {
  const s = game(2), p = s.seats[0], want = [p.offer[3], p.offer[1]]; assert.ok(s.seats[2].ready, 'bots choose at once');
  for (const [id, op, n] of [['id0', 'show', 0], ['id0', 'take', [1, 1]], ['id0', 'take', [0, 4]], ['id0', 'take', '01'], ['id0', 'take', [0, 1, 2]], ['', 'take', [0, 1]]]) assert.throws(() => G.pick(s, id, op, n));
  assert.equal(G.view(s, 'id0', 0).seats[0].offer, 4); assert.ok(!JSON.stringify(G.view(s, 'id0', 0)).includes(p.offer[0]) || s.seats.some(o => o.cards.includes(p.offer[0])));
  G.pick(s, 'id0', 'take', [3, 1]); assert.deepEqual(p.cards, want); assert.throws(() => G.pick(s, 'id0', 'take', [0, 1]));
  for (const id of ['', 'id1']) assert.deepEqual(G.view(s, id, 0).seats[0].cards, ['?', '?']); assert.deepEqual(G.view(s, 'id0', 0).seats[0].cards, want);
  G.pick(s, 'id0', 'show', 0); assert.deepEqual(G.view(s, '', 0).seats[0].cards, ['?', want[0]]); assert.equal(G.view(s, '', 0).seats[0].sum, G.total([want[0]]));
  assert.equal(G.advance(s, 1e15, zero), false, 'waits for the other guest'); G.skip(s, 0, zero); assert.ok(s.seats[1].away && s.seats[1].ready); assert.ok(G.advance(s, 1e15, zero)); assert.equal(s.phase, 'turn');
});
test('hitting takes the chosen card and leaves the others', () => {
  const s = hands(game(), ['2S', '3S'], ['5H', '2H'], ['KD', '8D'], ['KC', '7C']); s.deck.push('4C', '5C', '6C'); const n = s.deck.length;
  for (const x of [3, -1, '1', 1.5]) assert.throws(() => G.act(s, 'id0', 'hit', 0, x)); G.act(s, 'id0', 'hit', 0, 2); assert.equal(s.seats[0].cards[2], '4C'); assert.equal(s.deck.length, n - 1); assert.deepEqual(s.deck.slice(-2), ['5C', '6C']);
});
test('guests who arrive mid-game wait, then get the next lobby', () => {
  const s = game(1); for (const n of ['Bo', 'Cy']) G.join(s, n, n);
  assert.deepEqual(s.seats.map(p => p.bot), [false, true, true, true]); assert.deepEqual(s.queue.map(q => q.name), ['Bo', 'Cy']);
  G.start(s, 'Bo', 0, zero); assert.notEqual(s.phase, 'lobby'); assert.equal(s.queue.length, 2, 'START does nothing during a game');
  s.phase = 'reveal'; s.seats[0].out = true; s.seats[0].gold = 0; s.deadline = 0; G.advance(s, 1, zero); assert.equal(s.phase, 'over');
  G.advance(s, 1e15, zero); assert.equal(s.phase, 'lobby'); assert.deepEqual(s.queue.map(q => q.name), ['Bo', 'Cy']);
  G.start(s, 'Bo', 0, zero); assert.deepEqual(s.seats.filter(p => !p.bot).map(p => p.name), ['Bo', 'Cy']);
});
test('illegal input is refused', () => {
  const s = hands(game(), ['KS', '9S'], ['QH', '9H'], ['JD', '9D'], ['10C', '7C']);
  for (const [id, op] of [['id1', 'hit'], ['', 'hit'], ['id0', 'raise'], ['id0', 'constructor']]) assert.throws(() => G.act(s, id, op, 0));
  const q = G.newTable('X'); G.join(q, 'a', '  Jen\n '); assert.equal(q.queue[0].name, 'Jen'); for (const n of ['jen', ' ', 'mochi']) assert.throws(() => G.join(q, 'b', n));
});
test('hit or stand is never timed; betting is, and two misses mark a guest away', () => {
  const s = hands(game(1), ['5S', '6S'], ['KH', '9H'], ['KD', '9D'], ['KC', '9C']), p = s.seats[0];
  assert.equal(G.advance(s, 1e15, zero), false); assert.equal(s.todo[0], 0);
  p.stand = true; s.phase = 'bet'; s.todo = [0, 1, 2, 3]; s.deadline = 100; for (const o of s.seats) o.paid = 0;
  G.advance(s, 100, zero); assert.equal(p.misses, 1); assert.equal(p.away, false);
  s.phase = 'bet'; s.todo = [0, 1]; s.deadline = 100; G.advance(s, 100, zero); assert.equal(p.away, true); G.back(s, 'id0', 0); assert.equal(p.away, false);
});
test('the host can skip a guest who left; tapping back returns control', () => {
  const s = hands(game(2), ['5S', '6S'], ['KH', '9H'], ['KD', '9D'], ['KC', '9C']);
  G.skip(s, 0, zero); assert.ok(s.seats[0].away); G.back(s, 'id0', 0); assert.equal(G.advance(s, 1e15, zero), false);
  G.skip(s, 0, zero); assert.ok(G.advance(s, 1e15, zero)); assert.equal(s.todo[0], 1); go(s, 'stand'); assert.throws(() => G.skip(s, 0, zero), /Nobody/);
});
test('when the guests are out, the bots finish the hand at once and a K.O. ends the game', () => {
  const s = game(1); s.seats[0].gold = 0; hands(s, ['KS', '6S'], ['5H', '2H'], ['KD', '8D'], ['KC', '7C']); s.deck.push('KH');
  go(s, 'hit'); assert.ok(s.seats[0].bust); G.advance(s, s.deadline, randomInt); assert.equal(s.phase, 'reveal'); assert.deepEqual(s.ko, ['P0']);
  G.advance(s, s.deadline, randomInt); assert.equal(s.phase, 'over');
});
test('1000 random games end, and gold is never created or lost', () => {
  let rounds = 0, botWins = 0;
  for (let g = 0; g < 1000; g++) {
    const s = game(1 + g % 4); let steps = 0, t = 8000;
    while (s.phase !== 'over') {
      const p = s.seats[s.todo[0]];
      if (p?.id && randomInt(6)) { try { G.act(s, p.id, ['hit', 'stand', 'check', 'call', 'raise', 'fold'][randomInt(6)], t, s.phase === 'bet' ? 1 + randomInt(6) : 0); } catch (e) { assert.match(e.message, /cannot/); } }
      else if (s.seats.some(p => s.phase === 'pick' && !p.out && !p.ready)) {
        const q = s.seats.find(p => !p.out && !p.ready);
        if (!randomInt(20)) G.skip(s, t, randomInt); else if (q.cards.length) G.pick(s, q.id, 'show', randomInt(2)); else G.pick(s, q.id, 'take', [randomInt(2), 2 + randomInt(2)]);
      } else if (p?.id && !p.away && s.phase === 'turn') G.skip(s, t, randomInt);
      else { t = Math.max(t, s.deadline); G.advance(s, t, randomInt); }
      if (g % 40 === 0 && s.round === 2) G.leave(s, 'id0', t);
      if (s.phase !== 'over') assert.equal(gold(s), 20); assert.ok(s.seats.every(p => p.gold >= 0)); assert.ok(++steps < 3000);
    }
    rounds += s.round; botWins += s.champ.bot; assert.ok(s.board.every(b => /^P\d$/.test(b.name)));
    G.advance(s, s.deadline, randomInt); assert.equal(s.phase, 'lobby');
  }
  console.log(`avg rounds ${(rounds / 1000).toFixed(1)}`);
});
test('bots alone play sensibly and briskly', () => {
  let rounds = 0, ms = 0; const wins = {};
  for (let g = 0; g < 400; g++) { const s = game(1); s.seats[0].style = 'steady'; G.skip(s, 8000, randomInt); let t = 8000; while (s.phase !== 'over') { s.seats[0].away = true; t = s.deadline; G.advance(s, t, randomInt); } rounds += s.round; ms += t; wins[s.champ.name] = (wins[s.champ.name] || 0) + 1; }
  console.log(`avg rounds ${rounds / 400}, minutes ${(ms / 400 / 60000).toFixed(1)}`, JSON.stringify(wins));
});
test('simultaneous requests do not overwrite each other', async () => {
  let rec = null, n = 0; const nap = () => new Promise(r => setTimeout(r, 2));
  const store = { async read() { await nap(); return rec && { state: JSON.parse(rec.j), tag: rec.tag }; }, async write(c, s, tag) { await nap(); if ((rec?.tag ?? null) !== tag) return false; rec = { j: JSON.stringify(s), tag: String(++n) }; return true; } };
  const post = b => handle(new Request('http://x/api', { method: 'POST', body: JSON.stringify(b) }), store).then(r => r.json());
  const { code } = await post({ op: 'create' });
  const r = await Promise.all([1, 2, 3, 4, 5].map(i => post({ t: code, op: 'join', name: 'G' + i })));
  assert.ok(r.every(x => x.id)); assert.equal(JSON.parse(rec.j).queue.length, 5);
});
test('the shared table opens itself, and a reset keeps its address', async () => {
  const m = new Map(), store = { async read(c) { const r = m.get(c); return r ? { state: JSON.parse(r), tag: r } : null; }, async write(c, s, tag) { if ((m.get(c) ?? null) !== tag) return false; m.set(c, JSON.stringify(s)); return true; } };
  const get = c => handle(new Request('http://x/api?t=' + c), store), post = b => handle(new Request('http://x/api', { method: 'POST', body: JSON.stringify({ t: 'TEDDY', ...b }) }), store).then(r => r.json());
  assert.equal((await get('TEDDY')).status, 200); assert.equal((await get('OTHER')).status, 404);
  const r = await Promise.all(['A', 'B', 'C'].map(name => post({ op: 'join', name }))); assert.equal(new Set(r.map(x => x.id)).size, 3);
  const v = await (await get('TEDDY')).json(); assert.equal(v.lines.bj.length, 3);
  const z = await post({ op: 'reset' }); assert.equal(z.lines.bj.length, 0); assert.ok(z.v > v.v);
});
