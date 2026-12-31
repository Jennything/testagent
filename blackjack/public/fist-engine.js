// The fight itself. Pure: no drawing, no clock, no network. One step is 1/60 s; y grows downwards and p.y is at the feet.
export const W = 480, H = 270, GROUND = 232, WINS = 2, ROUND = 60 * 60;
// A surface is something to stand on. All of them can be jumped through from below; "thin" ones also let you drop down.
// go: [dx, dy, seconds] swings it back and forth. belt: how fast it carries you.
const thin = (x, y, w, more) => ({ x, y, w, thin: true, ...more }), solid = (x, w, more) => ({ x, y: GROUND, w, ...more });
export const MAPS = [
  { name: 'DISCO HALL', ko: '디스코 홀', tip: '가운데 발판이 오르내려요', spawn: [70, 410, 170, 310], floor: [solid(0, W), thin(34, 172, 96), thin(350, 172, 96), thin(192, 138, 96, { go: [0, 34, 5] })] },
  { name: 'ROOFTOP 2027', ko: '카운트다운 옥상', tip: '가운데로 떨어지면 체력 -20', spawn: [60, 420, 130, 350], floor: [solid(0, 186), solid(294, 186), thin(16, 174, 78), thin(386, 174, 78), thin(180, 158, 120), thin(104, 112, 70), thin(306, 112, 70)] },
  { name: 'SNOW VILLAGE', ko: '눈 내리는 마을', tip: '바닥이 미끄러워요', spawn: [60, 420, 190, 290], floor: [solid(0, W, { ice: true }), thin(44, 170, 104), thin(332, 170, 104), thin(196, 118, 88, { go: [74, 0, 7] })] },
  { name: 'HONEY BAR', ko: '허니 바', tip: '꿀은 끈적, 카운터는 움직여요', spawn: [50, 430, 150, 330], floor: [solid(0, 176), solid(176, 128, { honey: true }), solid(304, 176), thin(14, 178, 136, { belt: 1.1 }), thin(330, 178, 136, { belt: -1.1 }), thin(160, 124, 160)] },
  { name: 'CLOUD TOP', ko: '구름 위', tip: '바닥이 없어요. 떨어지지 마세요', spawn: [150, 330, 205, 275], floor: [thin(110, 214, 260, { thin: false }), thin(18, 168, 84, { go: [24, 0, 6] }), thin(378, 168, 84, { go: [-24, 0, 6] }), thin(196, 126, 88, { go: [0, 26, 6] }), thin(70, 92, 66), thin(344, 92, 66)] },
  { name: 'GIFT FACTORY', ko: '선물 공장', tip: '점프대를 밟으면 높이 날아요', spawn: [90, 390, 200, 280], floor: [solid(0, 34), solid(34, 40, { spring: true }), solid(74, 70), solid(178, 124, { belt: -1 }), solid(336, 70), solid(406, 40, { spring: true }), solid(446, 34), thin(56, 120, 104), thin(320, 120, 104), thin(196, 158, 88, { belt: 1 })] },
];
// n: length, from-to: when it hits. Short start-ups, and any move can be followed up as soon as its hit is over.
export const MOVES = {
  punch: { n: 12, from: 2, to: 6, reach: 42, dmg: 5, push: .5, pose: 'punch', stun: 15 }, punch2: { n: 12, from: 2, to: 6, reach: 43, dmg: 5, push: .5, pose: 'punch2', stun: 16 },
  upper: { n: 20, from: 2, to: 9, reach: 46, dmg: 10, push: 2.4, lift: 5.4, up: 62, pose: 'upper', name: '곰 펀치 3연타' },
  kick: { n: 16, from: 4, to: 9, reach: 45, dmg: 8, push: 2.8, pose: 'kick' }, sweep: { n: 19, from: 4, to: 10, reach: 46, dmg: 9, push: 1.4, lift: 3.4, pose: 'sweep', name: '발바닥 쓸기' },
  dive: { n: 40, from: 2, to: 40, reach: 38, dmg: 11, push: 3.4, lift: 2, pose: 'dive', name: '날아차기', air: true, low: 46 },
  dash: { n: 11, from: 99, to: 5, pose: 'walk', dash: 5.4 }, rush: { n: 22, from: 3, to: 15, reach: 40, dmg: 14, push: 4.6, lift: 3, dash: 6.6, pose: 'punch', name: '꿀주먹 돌진' },
  ball: { n: 20, from: 99, to: 12, dmg: 12, push: 3, lift: 2.4, pose: 'throw', name: '디스코볼 던지기' }, super: { n: 64, from: 99, to: 64, dmg: 30, push: 5.4, lift: 6, pose: 'win', name: 'HAPPY NEW YEAR!' },
};
export const TINT = ['#ffc531', '#22e6ff', '#ff4fd0', '#7ff0cf']; // one colour per seat, whatever the bear wears
export const KEYS = ['l', 'r', 'd', 'j', 'P', 'K'];
const swing = (s, t) => { const a = s.go ? (1 - Math.cos(t / 60 / s.go[2] * Math.PI * 2)) / 2 : 0; return s.go ? [s.x + s.go[0] * a, s.y + s.go[1] * a] : [s.x, s.y]; };

export class Fight {
  // who: [{ name, look, out }]; out marks a seat that never takes part
  constructor(who, map, rnd = Math.random) {
    Object.assign(this, { map, rnd, t: 0, shots: [], gifts: [], hits: [], events: [], label: null, shake: 0, stop: 0, over: 0, winner: -1 });
    this.floor = MAPS[map].floor.map(s => ({ ...s, x0: s.x, y0: s.y, dx: 0, dy: 0 }));
    this.f = who.map((w, i) => {
      const x = MAPS[map].spawn[i], y = Math.min(...this.floor.filter(s => x >= s.x && x <= s.x + s.w && s.y >= 200).map(s => s.y));
      return { ...w, i, x, y, vx: 0, vy: 0, dir: x < W / 2 ? 1 : -1, hp: w.out ? 0 : 100, show: 100, en: 0, st: 'idle', n: 0, hold: {}, buf: [], want: null, hits: new Set(), stun: 0, safe: 0, chain: 0, last: -99, on: null, jumps: 0, fast: 0, cool: 0, drop: 0, by: null, byT: -999, dealt: 0, kos: 0 };
    });
  }
  say(type, x = W / 2, more) { this.events.push({ type, x, ...more }); }
  alive() { return this.f.filter(p => p.hp > 0); }
  press(i, k) {
    const p = this.f[i]; if (!p || !KEYS.includes(k) || p.hold[k]) return;
    p.hold[k] = 1; p.buf = [...p.buf.filter(b => this.t - b[1] < 24), [k, this.t]].slice(-5);
    const q = p.buf.map(b => b[0]).join(''), gap = p.buf.length > 1 ? this.t - p.buf.at(-2)[1] : 99;
    if (p.hp <= 0 || this.over) return;
    if (/PK$|KP$/.test(q) && gap < 8 && p.en >= 100 && !p.stun) return this.go(p, 'super'); // may cut off the punch or kick that came first
    const cmd = k === 'j' ? 'j' : k === 'P' ? (/d[lr]P$/.test(q) || p.hold.d && (p.hold.l || p.hold.r) ? 'ball' : /(ll|rr)P$/.test(q) || p.st === 'dash' ? 'rush' : 'P') : k === 'K' ? (p.hold.d ? 'sweep' : 'kick') : /(ll|rr)$/.test(q) && gap < 14 ? 'dash' : '';
    if (cmd) { p.want = [cmd, this.t]; this.act(p); }
  }
  release(i, k) { const p = this.f[i]; if (p) p.hold[k] = 0; }
  // A press that comes a moment too early waits here and goes off as soon as the bear is free.
  act(p) {
    if (!p.want || p.hp <= 0) return; const [cmd, at] = p.want, m = MOVES[p.st];
    if (this.t - at > 12) { p.want = null; return; }
    if (p.stun || (m && p.n <= m.to && !(m.air && cmd === 'j') && p.st !== 'dash')) return;
    p.want = null;
    if (cmd === 'j') {
      if (p.hold.d && p.on?.thin) { p.drop = 14; p.on = null; p.y += 3; p.vy = 1; return; }
      if (p.on || p.jumps < 2) { p.jumps = p.on ? 1 : 2; p.vy = p.on?.honey ? -6 : -7.9; p.on = null; p.st = 'idle'; this.say('jump', p.x); }
      return;
    }
    const w = (p.hold.r ? 1 : 0) - (p.hold.l ? 1 : 0), near = this.alive().filter(o => o !== p && Math.abs(o.x - p.x) < 60 && Math.abs(o.y - p.y) < 50).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (w) p.dir = w; else if (near && cmd !== 'dash') p.dir = Math.sign(near.x - p.x) || p.dir; // no direction held: face the closest bear
    if (cmd === 'P') { p.chain = this.t - p.last < 32 ? p.chain % 3 + 1 : 1; p.last = this.t; this.go(p, ['punch', 'punch2', 'upper'][p.chain - 1]); }
    else if (cmd === 'ball' && p.cool > 0) this.go(p, 'punch');
    else this.go(p, !p.on && (cmd === 'kick' || cmd === 'sweep') ? 'dive' : cmd);
  }
  go(p, m) {
    p.st = m; p.n = 0; p.hits.clear(); p.want = null; if (m === 'super') { p.en = 0; p.safe = 40; } if (m === 'ball') p.cool = 45;
    if (MOVES[m].name) this.label = { text: MOVES[m].name, i: p.i, t: this.t };
    this.say(m === 'super' ? 'charge' : m === 'ball' ? 'throw' : MOVES[m].dash ? 'dash' : 'swing', p.x);
  }
  hurt(p, by, m) {
    if (p.hp <= 0 || p.safe > 0) return; const s = Math.sign(p.x - by.x) || by.dir, guard = p.hold.d && p.on && !p.stun && p.st === 'idle', d = guard ? Math.ceil(m.dmg * .2) : m.dmg;
    p.by = by; p.byT = this.t; by.dealt += Math.min(d, p.hp); by.en = Math.min(100, by.en + d * 1.5); p.en = Math.min(100, p.en + d * .9); p.vx = s * m.push * (guard ? .6 : 1);
    this.hits.push({ x: p.x - s * 8, y: p.y - 32, t: this.t, d, guard }); this.stop = guard ? 1 : Math.min(5, 1 + (m.dmg >> 2)); this.say(guard ? 'guard' : m.dmg > 9 ? 'heavy' : 'hit', p.x);
    if (!guard) { p.stun = m.stun ?? 12 + (m.dmg >> 1); p.st = 'idle'; p.want = null; if (m.lift) { p.vy = -m.lift; p.on = null; p.safe = p.stun + 10; } if (m.dmg > 10) this.shake = 6; }
    this.lose(p, d, s);
  }
  lose(p, d, s = 0) {
    p.hp = Math.max(0, p.hp - d); if (p.hp) return;
    const by = this.t - p.byT < 240 ? p.by : null; if (by && by !== p) by.kos++;
    p.vy = -5; p.on = null; p.vx = s * 3; p.st = 'idle'; this.shake = 12; this.stop = 10; this.label = { text: 'K.O.', big: true, i: by?.i ?? -1, t: this.t }; this.say('ko', p.x);
  }
  // Somebody left: their bear goes down.
  quit(i) { const p = this.f[i]; if (p && p.hp > 0) { p.by = null; this.lose(p, 100); } }
  step() {
    this.t++; if (this.shake > 0) this.shake--; if (this.stop > 0) { this.stop--; return; }
    for (const s of this.floor) if (s.go) { const [x, y] = swing({ ...s, x: s.x0, y: s.y0 }, this.t); s.dx = x - s.x; s.dy = y - s.y; s.x = x; s.y = y; }
    for (const p of this.f) this.move(p);
    const up = this.alive();
    for (const a of up) for (const b of up) if (a.i < b.i && Math.abs(a.y - b.y) < 30 && !a.safe && !b.safe) { const d = b.x - a.x, o = 20 - Math.abs(d); if (o > 0) { const s = Math.sign(d) || 1; a.x -= s * o / 2; b.x += s * o / 2; } }
    for (const s of this.shots) { s.x += s.d * 4.6; s.t++; for (const o of up) if (o !== s.by && !s.dead && !o.safe && Math.abs(o.x - s.x) < 17 && o.y > s.y - 8 && o.y - 62 < s.y) { s.dead = true; this.hurt(o, s.by, MOVES.ball); } }
    this.shots = this.shots.filter(s => !s.dead && s.x > -20 && s.x < W + 20); this.hits = this.hits.filter(h => this.t - h.t < 26); this.presents(up);
    if (!this.over && (up.length < 2 || this.t >= ROUND)) {
      const top = Math.max(0, ...up.map(p => p.hp)), best = up.filter(p => p.hp === top); this.winner = best.length === 1 ? best[0].i : -1; this.over = this.t; this.say('end');
      if (this.t >= ROUND) this.label = { text: 'TIME UP', big: true, i: -1, t: this.t };
    }
  }
  move(p) {
    const m = MOVES[p.st], live = p.hp > 0; p.show += (p.hp - p.show) * .1; for (const k of ['stun', 'safe', 'cool', 'fast', 'drop']) if (p[k] > 0) p[k]--;
    this.act(p); const ice = p.on?.ice, w = this.over ? 0 : (p.hold.r ? 1 : 0) - (p.hold.l ? 1 : 0), top = (p.fast ? 3.4 : 2.5) * (p.on?.honey ? .5 : 1), M = MOVES[p.st];
    if (live && !p.stun) {
      if ((!M || M.air || !p.on && !M.dash) && w && !(p.hold.d && p.on)) { p.vx += (w * top - p.vx) * (ice ? .07 : p.on ? .45 : .2); if (!M) p.dir = w; } else if (!M?.dash) p.vx *= ice ? .97 : p.on ? .6 : .96;
      if (M) {
        p.n++; if (M.dash) p.vx = p.n < M.n - 4 ? p.dir * M.dash : p.vx * .6;
        if (p.st === 'ball' && p.n === 5) { this.shots.push({ x: p.x + p.dir * 26, y: p.y - 32, d: p.dir, by: p, t: 0 }); }
        if (p.st === 'super' && p.n === 24) { this.shake = 18; this.say('boom', p.x); for (const o of this.alive()) if (o !== p && Math.abs(o.x - p.x) < 150 && Math.abs(o.y - p.y) < 90) this.hurt(o, p, M); }
        if (p.n >= M.from && p.n <= M.to) for (const o of this.alive()) { const dx = (o.x - p.x) * p.dir, dy = p.y - o.y; if (o !== p && !o.safe && !p.hits.has(o) && dx > -8 && dx < M.reach && dy < (M.up || 34) && dy > -(M.low || 30)) { p.hits.add(o); this.hurt(o, p, M); } }
        if (p.n >= M.n || (M.air && p.on)) p.st = 'idle';
      }
    } else p.vx *= p.on ? .85 : .98;
    if (p.on) { if (p.x < p.on.x - 7 || p.x > p.on.x + p.on.w + 7) this.fall(p); else { p.x += p.on.dx + (p.on.belt || 0); p.y = p.on.y; } }
    p.x = Math.max(22, Math.min(W - 22, p.x + p.vx));
    if (!p.on) {
      const y = p.y; if (p.vy < 0 && y < 70) p.vy = 0; p.vy = Math.min(9, p.vy + (p.st === 'super' ? .1 : p.vy > 0 && p.hold.d ? .62 : .42)); p.y += p.vy;
      const s = p.vy >= 0 && this.floor.filter(s => y <= s.y - s.dy + 1.5 && p.y >= s.y && p.x > s.x - 7 && p.x < s.x + s.w + 7 && !(p.drop && s.thin)).sort((a, b) => a.y - b.y)[0];
      if (s) { p.y = s.y; if (s.spring && live) { p.vy = -11.2; p.jumps = 1; this.say('spring', p.x); } else { if (p.vy > 4 && live) this.say('land', p.x); p.vy = 0; p.on = s; p.jumps = 0; } }
      if (p.y > H + 70 && live) { this.say('pit', p.x); if (this.t - p.byT > 240) p.by = null; p.hp > 20 && this.hits.push({ x: p.x, y: H - 30, t: this.t, d: 20 }); this.lose(p, 20); if (p.hp) Object.assign(p, { x: 140 + this.rnd() * 200, y: -10, vx: 0, vy: 0, st: 'idle', stun: 0, safe: 80, jumps: 0 }); }
      else if (p.y > H + 200) { p.y = H + 200; p.vy = 0; }
    }
  }
  fall(p) { p.on = null; p.jumps = 1; }
  // A present drifts down now and then: a heart heals, a star fills the gauge, a bolt makes the bear quick.
  presents(up) {
    if (this.t % 540 === 300 && !this.over) this.gifts.push({ x: 50 + this.rnd() * (W - 100), y: -14, kind: ['heart', 'star', 'bolt'][this.rnd() * 3 | 0], t: 0, on: null });
    for (const g of this.gifts) {
      g.t++; if (g.on) { g.x += g.on.dx + (g.on.belt || 0); g.y = g.on.y; if (g.x < g.on.x || g.x > g.on.x + g.on.w) g.on = null; } else { const y = g.y; g.y += 1.1; g.on = this.floor.find(s => y <= s.y - s.dy + 1 && g.y >= s.y && g.x > s.x && g.x < s.x + s.w) || null; }
      const p = up.find(p => Math.abs(p.x - g.x) < 18 && p.y > g.y - 14 && p.y - 50 < g.y); if (!p) continue;
      g.dead = true; if (g.kind === 'heart') p.hp = Math.min(100, p.hp + 25); else if (g.kind === 'star') p.en = 100; else p.fast = 420;
      this.label = { text: { heart: '체력 +25', star: '필살기 충전!', bolt: '스피드 업!' }[g.kind], i: p.i, t: this.t }; this.say('gift', g.x);
    }
    this.gifts = this.gifts.filter(g => !g.dead && g.y < H + 20 && g.t < 1200);
  }
  pose(p) {
    if (p.hp <= 0) return p.on ? 'ko' : 'hit'; if (p.stun) return 'hit'; const m = MOVES[p.st];
    if (this.over && p.i === this.winner && p.on) return 'win';
    if (m) return p.st === 'super' ? (p.n < 22 ? 'crouch' : 'win') : p.st === 'dash' ? 'rush' : p.n < m.from && m.from < 99 && !m.air ? (p.st === 'sweep' ? 'crouch' : p.st === 'kick' ? 'idle' : 'wind') : p.n <= m.to || m.air ? m.pose : 'idle';
    if (!p.on) return 'jump'; if (p.hold.d) return 'crouch'; return Math.abs(p.vx) > .6 && (p.hold.l || p.hold.r) ? (this.t / 5 & 1 ? 'walk' : 'idle') : this.t >> 5 & 1 ? 'idle2' : 'idle';
  }
}
