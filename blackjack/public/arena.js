// The big screen during a fight: connects the phones, spins the map, runs the rounds and reports the winner.
import { el, px, ROOM } from './common.js';
import { canvas } from './art.js';
import { paint, stage, head } from './fist-art.js';
import { Fight, MAPS, TINT, WINS, ROUND, W, H } from './fist-engine.js';
import { ScreenLink } from './link.js';
import { play } from './sound.js';

export class Arena {
  constructor(table, v) {
    this.table = table; this.match = v.fist.match; this.seats = v.fist.seats; this.wins = this.seats.map(() => 0); this.kos = this.seats.map(() => 0); this.round = 0; this.bag = []; this.phase = 'link'; this.at = this.born = performance.now(); this.acc = 0;
    this.cv = el('canvas', { width: W, height: H, class: 'ring' }); this.g = this.cv.getContext('2d'); this.call = el('div', { class: 'call' }); this.tip = el('div', { class: 'tip' }); this.clock = el('div', { class: 'clock px' });
    this.cells = this.seats.map((p, i) => { const lag = el('i', { class: 'lag' }), hp = el('i', { style: `background:${TINT[i]}` }), en = el('i'), sup = el('div', { class: 'en' }, en), stars = el('span', { class: 'stars' }), box = el('div', { style: `--tint:${TINT[i]}` }, head(p.look), el('div', { class: 'in' }, el('div', { class: 'nm' }, el('span', {}, p.name), stars), el('div', { class: 'hp' }, lag, hp), sup)); return { box, lag, hp, en, sup, stars }; });
    this.hud = el('div', { class: 'hud' }, this.cells.map(c => c.box));
    this.node = el('div', { class: 'arena' }, this.cv, this.hud, this.clock, this.call, this.tip); this.frame = this.frame.bind(this); requestAnimationFrame(this.frame); this.claim();
  }
  async claim() { while (!this.done) { try { this.view((await this.table.send({ op: 'host' }))); } catch {} await new Promise(r => setTimeout(r, 3000)); } }
  view(v) {
    if (this.done || v.fist.match !== this.match) return; this.hosting = v.fist.hosting; this.seats = v.fist.seats;
    if (this.hosting && !this.link) this.link = new ScreenLink(this.table, this.match, this.seats, (i, k, d) => this.key(i, k, d));
    if (!this.hosting && this.link) { this.link.close(); this.link = null; }
    if (this.fight) this.seats.forEach((p, i) => p.gone && this.fight.quit(i));
  }
  key(i, k, d) { const f = this.fight; if (!f) return; if (!k) { for (const q of Object.keys(f.f[i].hold)) f.release(i, q); return; } if (d) { if (this.phase === 'go') f.press(i, k); else f.f[i].hold[k] = 1; } else f.release(i, k); }
  go(phase) { this.phase = phase; this.at = performance.now(); }
  open() { // the next round, on a map that was not just played
    if (!this.bag.length) this.bag = MAPS.map((_, i) => i).filter(i => i !== this.map).sort(() => Math.random() - .5); this.map = this.bag.pop(); this.round++; this.fight = null; this.go('spin'); this.spun = -1;
  }
  frame(now) {
    if (this.done) return; requestAnimationFrame(this.frame); const t = now - this.at; let big = '', cls = '', tip = '';
    if (!this.hosting) { big = now - this.born > 2500 ? '다른 화면에서 경기 중' : ''; stage(this.g, 0, now / 1000); this.show(big, '', now - this.born > 2500 ? 'The fight is on another screen' : ''); return; }
    const here = this.seats.map((p, i) => !p.gone && this.link?.here(i)), n = here.filter(Boolean).length;
    if (this.phase === 'link') {
      stage(this.g, 0, now / 1000); big = 'TEDDY FIST'; tip = this.seats.map((p, i) => `${p.name} ${p.gone ? '나감' : here[i] ? '연결됨' : '연결 중...'}`).join('   ');
      if (t > 2500 && (n === this.seats.filter(p => !p.gone).length || t > 20000) && n > 1) { this.absent = this.seats.map((_, i) => !here[i]); this.open(); } else if (t > 40000) this.report({ void: true });
    } else if (this.phase === 'spin') {
      const step = Math.min(15, Math.floor(15 * (1 - (1 - Math.min(1, t / 1900)) ** 2))), m = step >= 15 ? this.map : (this.map + 15 - step) % MAPS.length;
      if (step !== this.spun) { this.spun = step; play(step >= 15 ? 'map' : 'roulette'); } stage(this.g, m, now / 1000); big = MAPS[m].name; tip = step >= 15 ? `${MAPS[m].ko}. ${MAPS[m].tip}` : `ROUND ${this.round}`;
      if (t > 4000) { this.fight = new Fight(this.seats.map((p, i) => ({ name: p.name, look: p.look, out: p.gone || this.absent[i] })), this.map); this.go('ready'); play('count'); }
    } else {
      const f = this.fight; if (this.phase === 'ready') { big = `ROUND ${this.round}`; if (t > 1300) { this.go('go'); play('fight'); for (const p of f.f) p.buf = []; } }
      if (this.phase === 'go' || this.phase === 'end') { this.acc = Math.min(4, this.acc + (now - (this.was ?? now)) / (1000 / 60)); while (this.acc >= 1) { this.acc--; f.step(); } }
      for (const e of f.events.splice(0)) play(e.type); paint(this.g, f); const l = f.label;
      if (this.phase === 'go') { if (t < 700) { big = 'FIGHT!'; cls = 'huge'; } else if (l && f.t - l.t < (l.big ? 70 : 42)) { big = l.text; cls = l.big ? 'huge' : ''; } if (f.over && f.t - f.over > 40) { this.go('end'); f.f.forEach((p, i) => this.kos[i] += p.kos); if (f.winner >= 0) { this.wins[f.winner]++; play('win'); } } }
      if (this.phase === 'end') { big = f.winner >= 0 ? `${f.f[f.winner].name} WINS` : 'DRAW'; tip = `${this.round}라운드 종료`; if (t > 3000) { const w = this.wins.findIndex(x => x >= WINS), left = this.seats.filter(p => !p.gone).length; if (w >= 0 || this.round >= 9 || left < 2) this.report({ winner: w >= 0 ? w : this.ahead(), kos: this.kos, wins: this.wins }); else this.open(); } }
      if (now - (this.told ?? 0) > 100) { this.told = now; f.f.forEach((p, i) => this.link?.news(i, { hp: Math.round(p.hp), en: Math.round(p.en), on: this.phase === 'go', note: p.hp <= 0 ? 'K.O.' : this.phase === 'end' ? f.winner === i ? '라운드 승리!' : '다음 라운드 준비' : this.phase === 'ready' ? '준비! Ready' : '화면을 보세요 Look up!' })); }
    }
    this.was = now; this.show(big, cls, tip);
    const f = this.fight; this.clock.textContent = f ? Math.max(0, Math.ceil((ROUND - f.t) / 60)) : ''; this.hud.hidden = this.phase === 'link';
    this.cells.forEach((c, i) => { const p = f?.f[i]; c.box.className = p ? p.hp > 0 ? '' : 'dead' : ''; c.hp.style.width = (p?.hp ?? 100) + '%'; c.lag.style.width = (p?.show ?? 100) + '%'; c.en.style.width = (p?.en ?? 0) + '%'; c.sup.className = 'en' + (p?.en >= 100 ? ' full' : ''); const s = '\u2605'.repeat(Math.min(WINS, this.wins[i])) + '\u2606'.repeat(Math.max(0, WINS - this.wins[i])); if (c.stars.textContent !== s) c.stars.textContent = s; });
  }
  ahead() { const top = Math.max(...this.wins), best = this.wins.flatMap((x, i) => x === top ? [i] : []); return best.length === 1 ? best[0] : -1; }
  show(big, cls, tip) { if (this.call.textContent !== big) this.call.textContent = big; this.call.className = 'call ' + cls; if (this.tip.textContent !== tip) this.tip.textContent = tip; }
  async report(body) { if (this.phase === 'sent') return; this.go('sent'); for (let i = 0; i < 6 && !this.done; i++) { try { await this.table.send({ op: 'result', m: this.match, ...body }); return; } catch { await new Promise(r => setTimeout(r, 700)); } } }
  close() { this.done = true; this.link?.close(); this.node.remove(); }
}
