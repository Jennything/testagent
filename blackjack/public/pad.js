// The phone as a joystick. It is always drawn sideways, also when the phone's rotation is locked.
import { el } from './common.js';
import { head } from './fist-art.js';
import { TINT } from './fist-engine.js';
import { PadLink } from './link.js';

export class Pad {
  constructor(table, v, onLeave) {
    this.table = table; this.held = {}; const f = v.fist, me = f.seats[f.you];
    this.note = el('p', { role: 'status' }, '연결 중... Connecting'); this.hp = el('i', { style: `background:${TINT[f.you]}` }); this.en = el('i'); this.sup = el('div', { class: 'bar en' }, this.en);
    this.stick = el('div', { class: 'joy' }, ...[['u', '\u25b2'], ['l', '\u25c0'], ['r', '\u25b6'], ['d', '\u25bc']].map(([k, t]) => el('i', { class: k }, t)), el('b'));
    this.zone = el('div', { class: 'zone', 'aria-label': 'Direction pad' }, this.stick); const key = (k, en, ko) => el('button', { class: 'key ' + k, 'data-k': k }, en, el('small', {}, ko));
    this.node = el('div', { class: 'pad' }, el('div', { class: 'in' }, this.zone,
      el('div', { class: 'mid' }, head(me.look), el('strong', { style: `border-bottom:4px solid ${TINT[f.you]}` }, me.name), el('div', { class: 'bar' }, this.hp), this.sup, this.note, el('small', {}, '\u2193\u2192 펀치 디스코볼', el('br'), '\u2192\u2192 펀치 돌진', el('br'), '\u2193 킥 쓸기, \u2193 점프 내려가기'), el('button', { class: 'link', onclick: () => confirm('경기에서 나갈까요? Leave the fight?') && onLeave() }, '나가기 Leave')),
      el('div', { class: 'keys' }, key('j', 'JUMP', '점프'), key('P', 'PUNCH', '펀치'), key('K', 'KICK', '킥'))));
    const z = this.zone, block = e => e.preventDefault(); this.node.addEventListener('touchstart', e => { if (!e.target.closest('.link')) e.preventDefault(); }, { passive: false }); this.node.addEventListener('touchmove', block, { passive: false }); this.node.oncontextmenu = block;
    z.onpointerdown = e => { this.finger = e.pointerId; z.setPointerCapture?.(e.pointerId); this.steer(e); }; z.onpointermove = e => { if (e.pointerId === this.finger) this.steer(e); }; z.onpointerup = z.onpointercancel = e => { if (e.pointerId === this.finger) { this.finger = null; this.dirs(''); } };
    for (const b of this.node.querySelectorAll('.key')) { const k = b.dataset.k; b.onpointerdown = e => { b.setPointerCapture?.(e.pointerId); b.classList.add('dn'); this.key(k === 'j' ? 'J' : k, 1); }; b.onpointerup = b.onpointercancel = () => { b.classList.remove('dn'); this.key(k === 'j' ? 'J' : k, 0); }; }
    const KEY = { ArrowLeft: 'l', ArrowRight: 'r', ArrowDown: 'd', ArrowUp: 'u', a: 'P', s: 'K', ' ': 'J' }; this.kd = e => { const k = KEY[e.key]; if (k && !e.repeat) { e.preventDefault(); this.key(k, 1); } }; this.ku = e => { const k = KEY[e.key]; if (k) this.key(k, 0); };
    addEventListener('keydown', this.kd); addEventListener('keyup', this.ku); this.hide = () => { if (document.hidden) for (const k of Object.keys(this.held)) this.key(k, 0); }; document.addEventListener('visibilitychange', this.hide);
    this.link = new PadLink(table, f.match, x => this.news(x)); document.body.append(this.node); document.body.classList.add('padding');
  }
  // Up on the stick and the JUMP button are the same key; it is held while either is.
  key(k, on) {
    if (!!this.held[k] === !!on) return; const was = this.held.u || this.held.J; this.held[k] = on; if (on) navigator.vibrate?.(10);
    if (k === 'u' || k === 'J') { const now = this.held.u || this.held.J; if (on && was) { this.link.send('j', 0); this.link.send('j', 1); } else if (!!was !== !!now) this.link.send('j', now); } else this.link.send(k, on);
  }
  steer(e) {
    const r = this.stick.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, turned = innerHeight > innerWidth, dx = turned ? y : x, dy = turned ? -x : y, d = Math.hypot(dx, dy) / r.width;
    this.dirs(d < .1 ? '' : (Math.abs(dx) > Math.abs(dy) * .45 ? dx > 0 ? 'r' : 'l' : '') + (dy > 0 ? dy > Math.abs(dx) * .45 ? 'd' : '' : -dy > Math.abs(dx) * .8 ? 'u' : '')); const m = Math.min(1, .3 / (d || 1)); this.stick.lastChild.style.transform = `translate(${dx * m}px,${dy * m}px)`;
  }
  dirs(s) { for (const k of 'lrdu') this.key(k, s.includes(k) ? 1 : 0); for (const i of this.stick.querySelectorAll('i')) i.classList.toggle('dn', s.includes(i.className[0])); if (!s) this.stick.lastChild.style.transform = ''; }
  news(x) {
    if (x.mode) { this.note.textContent = x.mode === 'direct' ? '연결됨 Connected' : '연결됨 (느린 연결) Connected, slow'; return; }
    if ('hp' in x) { this.hp.style.width = x.hp + '%'; this.en.style.width = x.en + '%'; this.sup.classList.toggle('full', x.en >= 100); if (x.hp < this.was) { navigator.vibrate?.(this.was - x.hp > 9 ? 90 : 40); this.node.classList.remove('ouch'); void this.node.offsetWidth; this.node.classList.add('ouch'); } this.was = x.hp; }
    if (x.note !== undefined) this.note.textContent = x.en >= 100 && x.on ? '필살기! 펀치 + 킥' : x.note;
  }
  close() { this.link.close(); this.node.remove(); document.body.classList.remove('padding'); removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); document.removeEventListener('visibilitychange', this.hide); }
}
