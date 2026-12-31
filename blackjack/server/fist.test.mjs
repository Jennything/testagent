import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './engine.mjs';
import { handle } from './api.mjs';
import { choose, cleanLook } from './fist.mjs';
import { Fight, MAPS, MOVES, KEYS, H, W, GROUND } from '../public/fist-engine.js';

const two = (map = 0, n = 2) => { const f = new Fight(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), map, () => .5); return f; };
const run = (f, n) => { for (let i = 0; i < n; i++) f.step(); };
const close = f => { f.f[0].x = 200; f.f[1].x = 234; f.f[0].dir = 1; return f; };
const tap = (f, i, k, hold = 3) => { f.press(i, k); run(f, hold); f.release(i, k); run(f, 1); };

test('a punch lands within 3 frames of the press', () => { const f = close(two()); f.press(0, 'P'); run(f, 3); assert.equal(f.f[1].hp, 95); });
test('three quick punches all land and the last one launches', () => { const f = close(two()); for (let i = 0; i < 3; i++) { f.press(0, 'P'); run(f, 5); f.release(0, 'P'); run(f, 6); } run(f, 10); assert.equal(f.f[1].hp, 80); assert.equal(f.label.text, MOVES.upper.name); });
test('a press made too early is kept and goes off when the bear is free', () => { const f = close(two()); f.press(0, 'P'); run(f, 1); f.release(0, 'P'); f.press(0, 'K'); assert.equal(f.f[0].st, 'punch'); run(f, 14); assert.equal(f.f[1].hp, 87); });
test('every combination', () => {
  const cases = { rush: f => { tap(f, 0, 'r'); tap(f, 0, 'r'); f.press(0, 'P'); }, ball: f => { f.press(0, 'd'); run(f, 2); f.press(0, 'r'); run(f, 2); f.press(0, 'P'); }, sweep: f => { f.press(0, 'd'); run(f, 2); f.press(0, 'K'); }, dive: f => { f.press(0, 'j'); run(f, 8); f.press(0, 'K'); }, dash: f => { tap(f, 0, 'r'); f.press(0, 'r'); }, super: f => { f.f[0].en = 100; f.press(0, 'P'); run(f, 2); f.press(0, 'K'); } };
  for (const [m, go] of Object.entries(cases)) { const f = two(); go(f); run(f, 1); assert.equal(f.f[0].st, m, m); }
  const f = close(two()); cases.super(f); run(f, 40); assert.equal(f.f[1].hp, 65); // punch, then the fireworks
});
test('guarding takes a fifth of the damage', () => { const f = close(two()); f.press(1, 'd'); run(f, 2); f.press(0, 'K'); run(f, 12); assert.equal(f.f[1].hp, 98); });
test('platforms: jump up through, stand, drop down; a second jump works in the air', () => {
  const f = two(1), p = f.f[0]; f.f[1].hp = 100; p.x = 50; f.press(0, 'j'); run(f, 40); assert.equal(p.y, 174); f.release(0, 'j');
  f.press(0, 'd'); f.press(0, 'j'); run(f, 30); assert.equal(p.y, GROUND); f.release(0, 'j'); f.release(0, 'd'); f.press(0, 'j'); run(f, 14); f.release(0, 'j'); f.press(0, 'j'); assert.equal(p.jumps, 2); f.release(0, 'j'); f.press(0, 'j'); assert.equal(p.jumps, 2);
});
test('pits cost 20 and put you back; springs, ice and belts do their thing', () => {
  let f = two(1); f.f[0].x = 240; f.f[0].on = null; run(f, 60); assert.equal(f.f[0].hp, 80); run(f, 90); assert.ok(f.f[0].y <= GROUND);
  f = two(5); f.f[0].x = 54; f.f[0].y = 180; f.f[0].on = null; let top = 999; for (let i = 0; i < 80; i++) { f.step(); top = Math.min(top, f.f[0].y); } assert.ok(top < 110, 'spring ' + top);
  f = two(5); f.f[0].x = 240; f.f[0].y = GROUND - 2; f.f[0].on = null; run(f, 30); assert.ok(f.f[0].x < 225);
});
test('every platform can be reached, and every bear starts on firm ground', () => {
  for (const [m, map] of MAPS.entries()) {
    const f = two(m, 4); run(f, 5); for (const p of f.f) assert.ok(p.on, `${map.name} spawn ${p.i}`);
    const lo = s => s.y + Math.min(0, s.go?.[1] ?? 0) + Math.max(0, s.go?.[1] ?? 0); // at its lowest
    for (const s of map.floor) if (s.y < 200) assert.ok(map.floor.some(o => o !== s && o.y > lo(s) - 1 && o.y - lo(s) <= 130 && o.x < s.x + s.w + 60 && o.x + o.w > s.x - 60), `${map.name} ${s.x},${s.y}`);
  }
});
test('300 random four-bear rounds end, stay on the map, and name one winner or a draw', () => {
  let t = 0, draws = 0; const by = {};
  for (let g = 0; g < 300; g++) {
    const f = new Fight([0, 1, 2, 3].map(i => ({ name: 'P' + i })), g % 6);
    while (!f.over) { for (const p of f.f) { if (Math.random() < .25) f.press(p.i, KEYS[Math.random() * 6 | 0]); if (Math.random() < .25) f.release(p.i, KEYS[Math.random() * 6 | 0]); } f.step(); for (const p of f.f) assert.ok(p.x >= 0 && p.x <= W && Number.isFinite(p.y) && p.hp >= 0 && p.hp <= 100 && p.y < H + 260); assert.ok(f.t < 60 * 90); f.events.length = 0; }
    t += f.t; if (f.winner < 0) draws++; else by[f.winner] = (by[f.winner] || 0) + 1; run(f, 60);
  }
  console.log(`avg round ${(t / 300 / 60).toFixed(0)} s, draws ${draws}`, JSON.stringify(by));
});
test('a bear whose player leaves goes down and the round ends', () => { const f = two(); f.quit(1); run(f, 30); assert.equal(f.winner, 0); assert.ok(f.over); });

const shelf = () => { const m = new Map(); return { async read(c) { const r = m.get(c); return r ? { state: JSON.parse(r), tag: r } : null; }, async write(c, s, tag) { if ((m.get(c) ?? null) !== tag) return false; m.set(c, JSON.stringify(s)); return true; }, async put(k, v) { m.set(k, JSON.stringify(v)); }, async get(k) { return JSON.parse(m.get(k) ?? 'null'); }, async drop(k) { m.delete(k); }, m }; };
const zero = () => 0;
test('two lines, one table: needs two people, no bots, and the blackjack line keeps its place', () => {
  const s = G.newTable('X'); G.join(s, 'a', 'A', 'tk'); G.join(s, 'b', 'B', 'bj'); G.join(s, 'c', 'C', '');
  assert.throws(() => G.start(s, 'a', 0, zero), /at least 2/); G.start(s, 'c', 0, zero); assert.equal(s.phase, 'lobby'); assert.throws(() => choose(s, 'c', 'chess'));
  choose(s, 'c', 'tk', [2, 1, 0, 3]); G.start(s, 'c', 0, zero); assert.equal(s.phase, 'fight'); assert.deepEqual(s.fist.seats.map(p => p.name), ['A', 'C']); assert.deepEqual(s.queue.map(q => q.name), ['B']);
  assert.deepEqual(G.view(s, 'c', 0).fist.seats[1].look, [2, 1, 0, 3]); assert.equal(G.view(s, 'c', 0).fist.you, 1); assert.ok(!JSON.stringify(G.view(s, 'c', 0)).includes('"id"'));
  assert.throws(() => G.join(s, 'z', 'a', 'tk')); G.leave(s, 'a', 0); assert.equal(s.phase, 'fightover'); assert.equal(s.fist.champ.name, 'C'); assert.equal(s.champ, null); assert.equal(s.fist.board.length, 2);
  G.advance(s, 1e15, zero); assert.equal(s.phase, 'lobby'); G.start(s, 'b', 0, zero); assert.equal(s.phase, 'pick'); assert.equal(s.seats.filter(p => p.bot).length, 3);
});
test('a fifth fighter waits; odd looks are tidied up', () => {
  const s = G.newTable('X'); for (const n of 'ABCDE') G.join(s, n, n, 'tk'); G.start(s, 'E', 0, zero); assert.equal(s.phase, 'lobby'); G.start(s, 'A', 0, zero); assert.equal(s.fist.seats.length, 4); assert.equal(s.queue[0].name, 'E');
  assert.deepEqual([cleanLook([9, 'x', -1, 3]), cleanLook('hi'), cleanLook([5, 4, 3, 3])], [[4, -1, -1, 3], [4, -1, -1, -1], [5, 4, 3, 3]]);
});
test('one screen runs the fight; introductions and results are checked', async () => {
  const st = shelf(), post = b => handle(new Request('http://x/api', { method: 'POST', body: JSON.stringify({ t: 'TEDDY', ...b }) }), st).then(async r => ({ status: r.status, ...await r.json() })), get = (q, id) => handle(new Request('http://x/api?t=TEDDY&' + q, { headers: { 'x-player': id } }), st).then(async r => ({ status: r.status, ...await r.json() }));
  const a = (await post({ op: 'join', name: 'A', game: 'tk', look: [1, 1, 1, 1] })).id, b = (await post({ op: 'join', name: 'B', game: 'tk' })).id, v = await post({ op: 'start', id: a }), m = v.fist.match; assert.equal(v.phase, 'fight');
  assert.ok((await post({ op: 'host', id: 'S1' })).fist.hosting); assert.ok(!(await post({ op: 'host', id: 'S2' })).fist.hosting);
  assert.equal((await post({ op: 'offer', id: a, m, n: 7, e: 1, sdp: 'o' })).ok, 1); assert.equal((await post({ op: 'offer', id: 'S2', m, sdp: 'o' })).status, 403); assert.equal((await post({ op: 'offer', id: a, m: 5, sdp: 'o' })).status, 409);
  assert.equal((await get('sig=offers&m=' + m, 'S1')).offers[0].sdp, 'o'); assert.equal((await get('sig=offers&m=' + m, b)).status, 403);
  await post({ op: 'answer', id: 'S1', m, seat: 0, n: 7, sdp: 'a' }); assert.equal((await get('sig=answer&m=' + m, a)).answer.sdp, 'a'); assert.equal((await get('sig=answer&m=' + m, b)).answer, null);
  await post({ op: 'pad', id: b, m, log: [[1, 'P', 1]] }); assert.deepEqual((await get('sig=pads&m=' + m, 'S1')).pads[1].log, [[1, 'P', 1]]);
  assert.equal((await post({ op: 'result', id: 'S2', m, winner: 0 })).status, 409); const r = await post({ op: 'result', id: 'S1', m, winner: 1, kos: [0, 2], wins: [1, 2] }); assert.equal(r.phase, 'fightover'); assert.equal(r.fist.champ.name, 'B'); assert.deepEqual(r.fist.board[0], { name: 'B', wins: 1, kos: 2 });
  assert.ok(![...st.m.keys()].some(k => k.startsWith('note')), 'notes are cleared');
});
test('a table saved before this game existed still opens', async () => {
  const st = shelf(), old = G.newTable('TEDDY'); delete old.fist; old.queue = [{ id: 'q', name: 'Q' }]; await st.write('TEDDY', old, null);
  const v = await (await handle(new Request('http://x/api?t=TEDDY', { headers: { 'x-player': 'q' } }), st)).json(); assert.equal(v.you.game, 'bj'); assert.equal(v.lines.bj[0].name, 'Q');
});
