// Sound effects made on the spot from simple waves; no audio files. Browsers stay silent until somebody taps or clicks once.
let ctx, out, crackle; const last = {}; let muted = false; try { muted = localStorage.getItem('mute') === '1'; } catch {}
export const ready = () => ctx?.state === 'running' && !muted;
export const isMuted = () => muted;
export const locked = () => !muted && ctx?.state !== 'running';
export function mute(on) { muted = on; try { localStorage.setItem('mute', on ? '1' : '0'); } catch {} }
export function unlock() {
  try {
    if (!ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone and iPad: play even with the ring switch on silent
      ctx = new (window.AudioContext || window.webkitAudioContext)(); const c = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = .9; out.connect(c); c.connect(ctx.destination);
      crackle = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = crackle.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') return ctx.resume().catch(() => {});
  } catch {}
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, unlock, { passive: true });
function env(t, d, v) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(out); return g; }
function tone(f, at, d, v = .2, type = 'square', to = f) { const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); o.connect(env(t, d, v)); o.start(t); o.stop(t + d + .02); }
function noise(at, d, v = .3, f = 1200, type = 'lowpass', to = f) { const t = ctx.currentTime + at, s = ctx.createBufferSource(), q = ctx.createBiquadFilter(); s.buffer = crackle; q.type = type; q.frequency.setValueAtTime(f, t); if (to !== f) q.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(q); q.connect(env(t, d, v)); s.start(t, Math.random() * .5, d + .02); }
const run = (notes, step, d, v, type) => notes.forEach((n, i) => n && tone(n, i * step, d, v, type));
const SOUND = {
  tap: () => tone(880, 0, .05, .09), join: () => run([523, 784], .08, .12, .14), pick: () => run([659, 988], .05, .08, .12), start: () => run([392, 523, 659, 784], .08, .16, .16), turn: () => run([784, 0, 1047], .09, .16, .18, 'triangle'),
  card: () => { noise(0, .06, .3, 3500, 'bandpass'); tone(340, .02, .04, .06, 'triangle'); }, deal: () => { for (let i = 0; i < 4; i++) noise(i * .09, .06, .28, 3200 + i * 300, 'bandpass'); }, flip: () => { for (let i = 0; i < 3; i++) { noise(i * .1, .07, .3, 2600, 'bandpass'); tone(420 + i * 90, i * .1, .06, .08, 'triangle'); } },
  coin: () => { tone(988, 0, .07, .13); tone(1319, .07, .22, .13); }, raise: () => run([988, 1319, 1568], .07, .14, .14), allin: () => { tone(110, 0, .7, .3, 'sawtooth', 440); run([523, 659, 784, 1047], .12, .2, .16); noise(.5, .4, .25, 5000, 'highpass'); },
  fold: () => tone(330, 0, .22, .12, 'triangle', 165), bust: () => { run([392, 330, 262], .1, .16, .15, 'sawtooth'); noise(.3, .3, .3, 500); },
  win: () => run([523, 659, 784, 1047, 0, 784, 1047], .09, .2, .17), lose: () => run([392, 370, 349, 262], .15, .24, .13, 'triangle'),
  fanfare: () => { run([523, 523, 523, 698, 0, 880, 784, 698, 880, 1047], .12, .28, .17); run([262, 0, 262, 349, 0, 440, 392, 349, 440, 523], .12, .3, .14, 'triangle'); for (let i = 0; i < 5; i++) noise(.5 + i * .22, .3, .16, 6000, 'highpass'); },
  ko: () => { noise(0, .5, .6, 900, 'lowpass', 90); tone(220, 0, .6, .4, 'sawtooth', 40); run([0, 0, 330, 262, 196], .13, .3, .16); },
  swing: () => noise(0, .08, .16, 1800, 'bandpass', 700), hit: () => { noise(0, .07, .5, 1600, 'lowpass', 300); tone(190, 0, .09, .3, 'square', 80); }, heavy: () => { noise(0, .16, .7, 1300, 'lowpass', 120); tone(150, 0, .2, .45, 'square', 45); tone(1200, 0, .04, .12); },
  guard: () => { tone(1400, 0, .06, .14, 'triangle'); tone(2100, .01, .08, .1, 'triangle'); }, jump: () => tone(300, 0, .13, .12, 'square', 660), land: () => noise(0, .06, .22, 400), dash: () => noise(0, .16, .26, 900, 'bandpass', 3000), throw: () => { tone(900, 0, .25, .1, 'sine', 1800); noise(0, .12, .16, 2500, 'bandpass'); },
  charge: () => { tone(160, 0, .42, .2, 'sawtooth', 1300); tone(320, 0, .42, .12, 'square', 2200); }, boom: () => { for (let i = 0; i < 6; i++) { noise(i * .1, .35, .45, 2500, 'lowpass', 150); noise(i * .1 + .06, .25, .14, 7000, 'highpass'); tone(700 + i * 130, i * .1, .2, .08, 'sine', 300); } },
  spring: () => tone(200, 0, .28, .2, 'square', 1100), pit: () => tone(900, 0, .55, .2, 'triangle', 90), gift: () => run([784, 988, 1175, 1568], .055, .12, .13), roulette: () => tone(700, 0, .035, .1), map: () => run([523, 784, 1047], .07, .2, .16),
  count: () => tone(523, 0, .14, .18), fight: () => { run([784, 1047], .06, .4, .2); noise(0, .3, .25, 5000, 'highpass'); }, end: () => run([1047, 784, 1047], .1, .24, .14),
};
export function play(name, gap = 45) { const now = performance.now(); if (!ready() || document.hidden || now - (last[name] ?? -1e9) < gap) return false; last[name] = now; try { SOUND[name](); } catch {} return true; }
export const NAMES = Object.keys(SOUND);

// Works out which blackjack sounds belong between two views. me: this phone's seat, or -1 on the big screen.
export function tableSounds(old, v, me = -1) {
  if (!old || old.v === v.v) return []; const s = [], big = me < 0, bj = ['pick', 'turn', 'bet', 'reveal'].includes(v.phase), n = x => Object.values(x.lines).flat().length;
  if (big && v.phase === 'lobby' && n(v) > n(old)) s.push('join');
  if (!bj) { if (v.phase === 'over' && old.phase !== 'over' && (big || v.winner === me)) s.push('fanfare'); return s; }
  if (v.round !== old.round || !old.seats.length) { s.push('deal'); if (big) s.push('coin'); return s; }
  v.seats.forEach((p, i) => {
    const o = old.seats[i]; if (!o || (!big && i !== me)) return;
    if (p.cards.length > o.cards.length) s.push('card'); if (p.ready && !o.ready) s.push('card');
    if (p.bust && !o.bust) s.push('bust'); if (p.fold && !o.fold) s.push('fold');
    if (p.put > o.put) s.push(p.last === 'ALL IN' ? 'allin' : p.last === 'RAISE' ? 'raise' : 'coin');
  });
  if (v.phase === 'reveal' && old.phase !== 'reveal') { if (big) s.push('flip', v.ko.length ? 'ko' : 'win'); else if (!v.seats[me].out || v.ko.includes(v.seats[me].name)) s.push(v.seats[me].win ? 'win' : 'lose'); }
  return [...new Set(s)];
}
