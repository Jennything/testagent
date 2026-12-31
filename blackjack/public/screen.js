import { room } from './art.js';
import { $, el, px, fonts, bear, icon, bars, cards, board, champion, isChamp, choosing, status, goldMoves, confetti, middle, countdown, tick as ticks, state, shown, FACES, RULES, Table, awake } from './common.js';

const app = $('app'); let table, link, view, lost = '', pinned = false, qrArt;
function makeQr() {
  const q = qrcode(0, 'M'); q.addData(link); q.make();
  const n = q.getModuleCount(), c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = n + 6; g.fillStyle = '#fff'; g.fillRect(0, 0, n + 6, n + 6); g.fillStyle = '#14161f';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(x + 3, y + 3, 1, 1);
  qrArt = c.toDataURL();
}
const qr = () => el('img', { class: 'qr', src: qrArt, alt: `QR code for ${link}` });
const bar = (ko, en) => el('div', { class: 'bar', role: 'status' }, lost ? lost : [el('em', {}, ko), el('span', {}, en)]);
const joinBox = v => el('div', { class: 'join' }, el('p', {}, v.queue.length ? ['대기 \u00b7 Next', el('br'), v.queue.slice(0, 3).join(', ') + (v.queue.length > 3 ? ` +${v.queue.length - 3}` : '')] : v.phase !== 'over' && v.seats.some(p => p.bot && !p.out) ? ['지금 참가 가능', el('br'), 'Join now'] : ['다음 게임 참가', el('br'), 'Join next game']), qr());

const howTo = foot => [el('h1', { class: 'title' }, 'HOW TO PLAY ', el('span', { class: 'ko' }, '게임 방법')),
    el('div', { class: 'steps' }, RULES.map(([pic, t, ko, en], i) => el('div', {}, el('div', { class: 'pic' }, pic()), px(`${i + 1} ${t}`), el('b', {}, ko), el('p', {}, en)))),
    foot];
function lobby(v) {
  const names = v.queue.slice(0, 4), extra = v.queue.length - 4;
  return [el('h1', { class: 'title' }, 'LAST BEAR STANDING'),
    el('section', { class: 'scan box' }, qr(), '스캔해서 참가 ', el('br'), 'Scan to play', el('small', {}, `CODE ${v.code}`)),
    el('section', { class: 'side' },
      el('h2', {}, ['PLAYERS', el('span', {}, '참가자')]),
      el('div', { class: 'seats' }, [0, 1, 2, 3].map(i => el('div', { class: names[i] ? '' : 'open' }, bear(i, true), el('span', {}, names[i] || '빈자리 Open')))),
      champion(v), el('h2', {}, 'LEADERBOARD', el('span', {}, '우승 W \u00b7 KO')), board(v.board, v.champ ? 6 : 8)),
    extra > 0 ? bar(`다음 게임 대기 ${extra}명`, `${extra} waiting for the next game`) : names.length ? bar('휴대폰에서 START를 누르세요', 'Press START on your phone') : bar(v.say.ko, v.say.en)];
}
// Long names shrink to stay on one line, below the QR code.
const wide = s => [...s].reduce((n, c) => n + (c > '\u00ff' ? 1.1 : 1), 0);
const ko = (by, out) => { const t = `${by} K.O. ${out}`; return el('div', { class: 'px ko-text', id: 'pot', style: `font-size:${Math.min(3.6, 88 / wide(t)).toFixed(2)}rem` }, t); };
function game(v) {
  const reveal = v.phase === 'reveal', busy = choosing(v);
  const by = v.seats.filter(p => p.win).map(p => p.name).join(' & ');
  return [
    el('div', { class: 'meta' }, px(`ROUND ${v.round}`), el('p', {}, `기본 골드바 ${v.ante}개 \u00b7 Entry ${v.ante} gold`)), joinBox(v),
    el('div', { class: 'pot' }, reveal && v.ko.length ? ko(by, v.ko.join(', '))
      : [px(reveal ? 'WINNER TAKES ALL' : v.phase === 'bet' ? 'PLACE YOUR BETS' : v.phase === 'pick' ? 'PICK YOUR CARDS' : 'POT'), el('div', { class: 'px', id: 'pot' }, icon('gold'), 'x' + (reveal ? v.pot + v.seats.reduce((n, p) => n + p.win, 0) : v.pot))]),
    el('div', { class: 'row4' }, v.seats.map((p, i) => {
      const st = state(v, i), won = reveal && p.win;
      return el('section', { class: `pl${busy.includes(i) ? ' on' : ''}${won ? ' won' : ''}${p.out || p.bust || p.fold ? ' off' : ''}` },
        el('div', { class: 'who', 'data-seat': i }, bear(i, true), el('div', {}, el('strong', {}, el('span', {}, p.name)), el('div', { class: 'own' }, p.gold ? bars(p.gold) : '\u00a0', isChamp(v, p) && icon('belt')))),
        cards(p.cards, `${v.round}s${i}`),
        p.put && !p.out ? el('div', { class: 'put' }, '건 골드 Bet', bars(p.put)) : null,
        el('div', { class: 'foot' }, px(shown(p)), st && el('span', { class: 'chip ' + st[1] }, st[0])),
        v.turn === i && v.phase === 'bet' && !p.bot && !p.away && el('div', { class: 'time' }, el('i', { 'data-at': v.deadline, 'data-total': 30000 })));
    })), reveal ? bar(v.say.ko, ['다음 NEXT ', countdown(v)]) : bar(...status(v))];
}
function over(v) {
  const rank = v.seats.map((p, i) => ({ ...p, i })).sort((a, b) => (b.i === v.winner) - (a.i === v.winner) || b.gold - a.gold || b.kos - a.kos);
  return [el('h1', { class: 'title' }, 'CHAMPION: ' + rank[0].name.toUpperCase()),
    el('section', { class: 'final box' }, el('ol', {}, rank.map(p => el('li', {}, bear(p.i, true), el('span', { class: 'n' }, p.name), p.kos ? px(p.kos + 'KO') : null, p.gold ? bars(p.gold) : el('span', { class: 'chip bad' }, 'K.O.'))))),
    el('section', { class: 'after' }, champion(v), el('h2', {}, 'LEADERBOARD', el('span', {}, '우승 W \u00b7 KO')), board(v.board, 4), joinBox(v)), bar(v.say.ko, ['다음 게임 NEXT GAME ', countdown(v)])];
}
// The rules button keeps the rules up until it is pressed again or a new game is dealt.
function pin(on) { pinned = on; $('rules').textContent = on ? '룰 닫기 Close' : '룰 설명 Rules'; }
function render(v) {
  if (pinned && view?.phase === 'lobby' && v.phase !== 'lobby') pin(false);
  const old = view; view = v;
  const late = v.phase === 'bet' ? [] : choosing(v).map(i => v.seats[i]).filter(p => !p.bot && !p.away).map(p => p.name).join(', ');
  $('skip').hidden = !late.length; $('skip').textContent = `${late} 건너뛰기 Skip`;
  app.replaceChildren(...(pinned ? () => howTo(bar(...FACES)) : v.phase === 'lobby' ? lobby : v.phase === 'over' ? over : game)(v)); tick();
  if (pinned || !old || old.v === v.v) return;
  const spot = i => document.querySelector(`[data-seat="${i}"]`);
  goldMoves(old, v, spot, $('pot'));
  if (v.phase === 'reveal' && old.phase !== 'reveal') confetti(v.seats.flatMap((p, i) => p.win ? [middle(spot(i))] : []));
  if (v.phase === 'over' && old.phase !== 'over') confetti([], true);
}
function tick() { if (table) ticks(table); }
setInterval(tick, 100);

const c = $('room'), g = c.getContext('2d'); let drawn = 0;
function draw(now) {
  requestAnimationFrame(draw);
  if (now - drawn < 100) return; drawn = now;
  const s = Math.max(2, Math.round(Math.min(innerWidth / 320, innerHeight / 180))), w = Math.ceil(innerWidth / s), h = Math.ceil(innerHeight / s);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  room(g, w, h, now / 1000, view && !['lobby', 'over'].includes(view.phase) ? [[w >> 1, Math.round(h * .11), 11, 1]] : [[Math.round(w * .054), Math.round(h * .133), 10, 1], [Math.round(w * .946), Math.round(h * .117), 8, -1]]);
}

async function open(fresh) {
  let code = fresh ? '' : (new URLSearchParams(location.search).get('t') || localStorage.getItem('blackjack-table') || '').toUpperCase();
  if (code && (await fetch('/api?t=' + code)).status === 404) code = '';
  if (!code) {
    const r = await fetch('/api', { method: 'POST', body: JSON.stringify({ op: 'create' }) }), j = await r.json();
    if (!r.ok) throw new Error(j.error); code = j.code;
  }
  localStorage.setItem('blackjack-table', code); history.replaceState(null, '', '/screen?t=' + code);
  link = `${location.origin}/?t=${code}`; makeQr();
  table?.stop();
  table = new Table(code, '', render, why => {
    if (why === 'gone') return open(true);
    lost = why ? '다시 연결 중 \u00b7 Reconnecting...' : ''; if (view) render(view);
  });
  table.run(800, 1500); awake();
}
$('skip').onclick = () => table.send({ op: 'skip' }).catch(() => {});
$('new').onclick = () => { if (confirm('초기화할까요? 진행 중인 게임, 리더보드, 벨트가 사라지고 게스트는 새 QR을 스캔해야 합니다.\nReset? The game, leaderboard and belt start over with a new QR code.')) open(true).catch(fail); };
$('rules').onclick = () => { if (view) { pin(!pinned); render(view); } };
let mouse; addEventListener('mousemove', () => { document.body.classList.add('mouse'); clearTimeout(mouse); mouse = setTimeout(() => document.body.classList.remove('mouse'), 2500); });
function fail() { app.replaceChildren(bar('연결할 수 없습니다. 다시 시도 중', 'Could not reach the table. Retrying...')); setTimeout(() => open().catch(fail), 3000); }

await fonts; requestAnimationFrame(draw);
open().catch(fail);
