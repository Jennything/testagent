import { bar, plain, canvas, compose, teddy, mug, LAYOUTS, SKIN } from './art.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const CUES = ['Say cheers!', 'Glasses up!', 'Bear hug!', 'Last call!'];
const cfg = { layout: 'grid', count: '3', idle: '60' };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('booth') || '{}')); } catch {}

let run = 0;          // bumped to cancel whatever sequence is in flight
let stream, file, taken, busy = false, deadline = 0, audio;
const urls = {};

function show(name) { document.body.dataset.screen = name; }
function home() { run++; deadline = 0; file = taken = null; show('home'); }

/* ---------- attract screen ---------- */
const barC = $('bar'), barG = barC.getContext('2d');
let lastFrame = 0, lastKey;
function draw(now) {
  requestAnimationFrame(draw);
  const screen = document.body.dataset.screen;
  if (now - lastFrame < 100) return;
  lastFrame = now;
  const s = Math.max(2, Math.floor(Math.min(innerWidth / 130, innerHeight / 150)));
  const w = Math.ceil(innerWidth / s), h = Math.ceil(innerHeight / s);
  const key = `${screen === 'home'} ${w} ${h}`, changed = key !== lastKey;
  lastKey = key;
  if (barC.width !== w || barC.height !== h) { barC.width = w; barC.height = h; }
  if (screen === 'home') bar(barG, w, h, now / 1000);
  else if (changed) plain(barG, w, h);
}

/* ---------- camera ---------- */
const live = () => stream?.getVideoTracks()[0]?.readyState === 'live';
async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This page must be opened over HTTPS to use the camera.');
  if (!live()) {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    $('video').srcObject = stream;
  }
  const v = $('video');
  await v.play();
  for (let i = 0; !v.videoWidth && i < 50; i++) await wait(100);
  if (!v.videoWidth) throw new Error('The camera is on but sent no picture.');
}
function closeCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; $('video').srcObject = null; }

// Same centre crop as object-fit: cover, so the preview is what gets printed.
function grab() {
  const v = $('video'), [, , cw, ch] = LAYOUTS[cfg.layout].cells[0], ar = cw / ch;
  const w = Math.min(v.videoWidth, v.videoHeight * ar), h = w / ar;
  const [c, g] = canvas(Math.round(w), Math.round(h));
  g.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height);
  return c;
}

/* ---------- sound ---------- */
function beep(freq, len = 0.09) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = 'square'; o.frequency.value = freq; g.gain.setValueAtTime(0.06, t); g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}

/* ---------- shoot ---------- */
function paint(id, sprite) { const g = $(id).getContext('2d'); g.clearRect(0, 0, 99, 99); g.drawImage(sprite, 0, 0); }
function toBlob(c) { return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Could not save the photo.')), 'image/jpeg', 0.92)); }
function setImage(id, blob) { if (urls[id]) URL.revokeObjectURL(urls[id]); $(id).src = urls[id] = URL.createObjectURL(blob); return $(id).decode(); }

// Builds the finished files now, not on tap: Safari only opens the share sheet directly from a touch.
async function render(theme) {
  const me = run, art = compose(taken, cfg.layout, theme);
  const blob = await toBlob(art);
  if (me !== run) return;
  await setImage('photo', blob);
  if (me !== run) return;
  file = new File([blob], `teddy-booth-${theme}-${Date.now()}.jpg`, { type: 'image/jpeg' });
  for (const b of $('themes').children) b.setAttribute('aria-pressed', b.dataset.theme === theme);
}

async function shoot() {
  const me = ++run, off = () => me !== run;
  deadline = 0;
  try { audio ??= new AudioContext(); audio.resume(); } catch {}
  const [, , cw, ch] = LAYOUTS[cfg.layout].cells[0];
  $('stage').style.setProperty('--ar', cw / ch);
  $('count').textContent = ''; $('cue').textContent = 'Get ready'; paint('mug', mug(SKIN.silver, 0)); paint('peek', teddy(SKIN.silver, { level: 0 }));
  show('shoot');
  try {
    await openCamera();
    if (off()) return;
    keepAwake();
    const shots = [];
    await wait(900);
    for (let i = 0; i < 4; i++) {
      if (off()) return;
      $('cue').textContent = `${i + 1}/4  ${CUES[i]}`;
      for (let n = +cfg.count; n > 0; n--) {
        $('count').textContent = n; beep(440); await wait(1000);
        if (off()) return;
      }
      $('count').textContent = '';
      if (!live()) throw new Error('The camera was interrupted. Tap to start again.');
      shots.push(grab()); beep(880, 0.25);
      $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on');
      paint('mug', mug(SKIN.silver, i + 1)); paint('peek', teddy(SKIN.silver, { sip: true, level: i + 1 }));
      await wait(800);
      paint('peek', teddy(SKIN.silver, { level: i + 1 }));
    }
    if (off()) return;
    $('cue').textContent = 'Pouring your photo...';
    await wait(30);
    taken = shots;
    await render('silver');
    if (off()) return;
    show('result'); touch();
  } catch (e) {
    if (off()) return;
    closeCamera();
    $('why').textContent = e.name === 'NotAllowedError' ? 'Camera access is off. Allow the camera for this site in Safari, then try again.'
      : e.name === 'NotFoundError' ? 'No camera was found on this device.' : e.message;
    show('error');
  }
}

/* ---------- result ---------- */
function touch() { deadline = Date.now() + cfg.idle * 1000; }
setInterval(() => {
  if (document.body.dataset.screen !== 'result' || busy) return;
  const s = Math.ceil((deadline - Date.now()) / 1000);
  $('left').textContent = s <= 15 ? `Next guest in ${Math.max(0, s)}` : '';
  if (s <= 0) home();
}, 250);
$('result').addEventListener('pointerdown', touch);

$('themes').onclick = async e => {
  const theme = e.target.closest('button')?.dataset.theme;
  if (!theme || busy) return;
  const controls = $('actions').querySelectorAll('button');
  busy = true; controls.forEach(b => b.disabled = true);
  try { await wait(30); await render(theme); }
  catch { $('left').textContent = 'Could not change the color. Please try again.'; }
  finally { busy = false; controls.forEach(b => b.disabled = false); touch(); }
};

$('share').onclick = async () => {
  if (busy || !file) return;
  if (navigator.canShare?.({ files: [file] })) {
    busy = true;
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e.name !== 'AbortError') $('left').textContent = 'Could not open sharing. Press and hold the photo to save it.'; }
    finally { busy = false; touch(); }
  } else {
    const a = document.createElement('a'); a.href = urls.photo; a.download = file.name; a.click();
  }
};
$('again').onclick = shoot;
$('start').onclick = shoot;
$('retry').onclick = shoot;
$('done').onclick = home;
$('cancel').onclick = home;

/* ---------- host settings: hold the top-right corner for 2 seconds ---------- */
let hold;
$('corner').addEventListener('pointerdown', () => { hold = setTimeout(() => {
  for (const k in cfg) $('settings').querySelector(`[name=${k}]`).value = cfg[k];
  $('settings').showModal();
}, 2000); });
for (const e of ['pointerup', 'pointerleave', 'pointercancel']) $('corner').addEventListener(e, () => clearTimeout(hold));
$('settings').querySelector('form').onsubmit = e => {
  Object.assign(cfg, Object.fromEntries(new FormData(e.target)));
  try { localStorage.setItem('booth', JSON.stringify(cfg)); } catch {}
};
document.addEventListener('contextmenu', e => { if (e.target.id !== 'photo') e.preventDefault(); });

/* ---------- keep running all night ---------- */
let lock;
async function keepAwake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

await Promise.all([document.fonts.load('16px "Press Start 2P"'), document.fonts.load('12px Galmuri11'), document.fonts.load('8px Galmuri7')]);
requestAnimationFrame(draw);
