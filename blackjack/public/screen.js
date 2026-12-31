import { room } from './art.js';
import { $, el, px, fonts, bear, icon, bars, cards, board, champion, MOVES, isChamp, choosing, status, goldMoves, confetti, middle, countdown, tick as ticks, state, shown, FACES, RULES, Table, ROOM, awake } from './common.js';

import { head as face, portrait } from './fist-art.js';
import { Arena } from './arena.js';
import { play, tableSounds, locked, isMuted, mute, unlock } from './sound.js';

const app = $('app'); let table, link, view, lost = '', pinned = 0, qrArt, arena = null;
const everyone = v => Object.values(v.lines).flat().map(q => q.name);
function makeQr() {
  const q = qrcode(0, 'M'); q.addData(link); q.make();
  const n = q.getModuleCount(), c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = n + 6; g.fillStyle = '#fff'; g.fillRect(0, 0, n + 6, n + 6); g.fillStyle = '#14161f';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(x + 3, y + 3, 1, 1);
  qrArt = c.toDataURL();
}
const qr = () => el('img', { class: 'qr', src: qrArt, alt: `QR code for ${link}` });
const bar = (ko, en) => el('div', { class: 'bar', role: 'status' }, lost ? lost : [el('em', {}, ko), el('span', {}, en)]);
const joinBox = (v, q = everyone(v)) => el('div', { class: 'join' }, el('p', {}, q.length ? [`대기실 ${q.length}명 \u00b7 Waiting`, el('br'), q.slice(0, 3).join(', ') + (q.length > 3 ? ` +${q.length - 3}` : '')] : ['over', 'fightover'].includes(v.phase) ? ['다음 게임 참가', el('br'), 'Join next game'] : ['대기실 입장', el('br'), 'Join the waiting room']), qr());

const howTo = foot => [el('h1', { class: 'title' }, 'HOW TO PLAY ', el('span', { class: 'ko' }, '게임 방법')),
    el('div', { class: 'steps' }, RULES.map(([pic, t, ko, en], i) => el('div', {}, el('div', { class: 'pic' }, pic()), px(`${i + 1} ${t}`), el('b', {}, ko), el('p', {}, en)))),
    foot];
const moveList = foot => [el('h1', { class: 'title' }, 'TEDDY FIST ', el('span', { class: 'ko' }, '기술표')),
  el('div', { class: 'moves' }, MOVES.map((m, i) => el('div', { class: 'box' }, portrait([i, i % 5, i % 4, i % 4], m.pose), el('div', {}, el('b', {}, m.name), el('p', {}, m.ko), el('p', { class: 'sub' }, m.en))))), foot];
function lobby(v) {
  const { bj, tk, '': undecided } = v.lines, some = bj.length || tk.length;
  const line = (game, title, ko, list, pic, t) => el('section', { class: 'line box' }, el('div', {}, el('h2', {}, title), el('p', { class: 'sub' }, ko, list.length > 4 ? `  +${list.length - 4}명 대기` : ''),
    el('div', { class: 'seats' }, [0, 1, 2, 3].map(i => el('div', { class: list[i] ? '' : 'open' }, pic(i, list[i]), el('span', {}, list[i]?.name || '빈자리'))))),
    el('div', { class: 'top' }, champion(t) || el('p', { class: 'sub' }, '벨트의 주인을 기다립니다', el('br'), 'The belt is up for grabs'), t.board.length ? board(t.board, t.champ ? 3 : 4) : null));
  return [el('h1', { class: 'title' }, 'TEDDY ARCADE'),
    el('section', { class: 'scan box' }, qr(), '스캔해서 참가 ', el('br'), 'Scan to play', el('small', {}, location.host)),
    el('section', { class: 'side' }, line('bj', 'LAST BEAR STANDING', '서바이벌 블랙잭 \u00b7 1~4명', bj, i => bear(i, true), v),
      line('tk', 'TEDDY FIST', '테디 철권 \u00b7 2~4명', tk, (i, q) => face(q?.look ?? [4, -1, 3, -1]), v.fist)),
    undecided.length ? bar(`${undecided.slice(0, 3).map(q => q.name).join(', ')} 게임 고르는 중`, 'Choosing a game') : !some ? bar('휴대폰으로 QR을 스캔하세요', 'Scan with your phone') : !bj.length && tk.length < 2 ? bar('테디 철권은 한 명 더 필요해요', 'One more player for Teddy Fist') : bar('휴대폰에서 START를 누르세요', 'Press START on your phone')];
}
function fightover(v) {
  const f = v.fist, rank = f.seats.map((p, i) => ({ ...p, i })).sort((a, b) => (b.i === f.winner) - (a.i === f.winner) || b.wins - a.wins || b.kos - a.kos);
  return [el('h1', { class: 'title' }, f.winner < 0 ? 'DRAW' : 'CHAMPION: ' + rank[0].name.toUpperCase()),
    el('section', { class: 'final box' }, el('ol', {}, rank.map(p => el('li', {}, face(p.look), el('span', { class: 'n' }, p.name), px(`${p.wins}W ${p.kos}KO`))))),
    el('section', { class: 'after' }, champion(f), el('h2', {}, 'TEDDY FIST', el('span', {}, '우승 W \u00b7 KO')), board(f.board, 4), joinBox(v)), bar('다시 하려면 휴대폰에서 REMATCH', ['로비 LOBBY ', countdown(v)])];
}
// Long names shrink to stay on one line, below the QR code.
const wide = s => [...s].reduce((n, c) => n + (c > '\u00ff' ? 1.1 : 1), 0);
const ko = (by, out) => { const t = `${by} K.O. ${out}`; return el('div', { class: 'px ko-text', id: 'pot', style: `font-size:${Math.min(3.6, 88 / wide(t)).toFixed(2)}rem` }, t); };
function game(v) {
  const reveal = v.phase === 'reveal', busy = choosing(v);
  const by = v.seats.filter(p => p.win).map(p => p.name).join(' & ');
  return [
    el('div', { class: 'meta' }, px(`ROUND ${v.round}`), el('p', {}, v.round === 1 ? '베팅 1개까지 \u00b7 Bet up to 1' : '베팅 자유, 올인 가능 \u00b7 No limit')), joinBox(v),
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
// The rules button shows the blackjack rules, then the fight moves, then closes. A new game closes them too.
function pin(n) { pinned = n; $('rules').textContent = ['룰 설명 Rules', '철권 기술 Moves', '룰 닫기 Close'][n]; }
function render(v) {
  if (pinned && view?.phase === 'lobby' && v.phase !== 'lobby') pin(0);
  const old = view, fight = v.phase === 'fight'; view = v;
  if (arena && (!fight || arena.match !== v.fist.match)) { arena.close(); arena = null; }
  document.body.classList.toggle('fighting', fight); $('rules').hidden = fight;
  if (fight) { if (!arena) { app.replaceChildren(); $('skip').hidden = true; arena = new Arena(table, v); document.body.insertBefore(arena.node, $('host')); play('start'); } else arena.view(v); return; }
  const late = ['bet', 'fightover'].includes(v.phase) ? [] : choosing(v).map(i => v.seats[i]).filter(p => !p.bot && !p.away).map(p => p.name).join(', ');
  $('skip').hidden = !late.length; $('skip').textContent = `${late} 건너뛰기 Skip`;
  app.replaceChildren(...(pinned ? () => pinned === 1 ? howTo(bar(...FACES)) : moveList(bar('\u2193 방어, 점프 두 번, \u2193 + 점프로 아래층', 'Hold down to guard')) : { lobby, over, fightover }[v.phase] ?? game)(v)); tick();
  if (!old || old.v === v.v) return;
  for (const n of tableSounds(old, v)) play(n); if (v.phase === 'fightover' && old.phase === 'fight') { play('fanfare'); confetti([], true); }
  if (pinned) return; const spot = i => document.querySelector(`[data-seat="${i}"]`);
  goldMoves(old, v, spot, $('pot'));
  if (v.phase === 'reveal' && old.phase !== 'reveal') confetti(v.seats.flatMap((p, i) => p.win ? [middle(spot(i))] : []));
  if (v.phase === 'over' && old.phase !== 'over') confetti([], true);
}
// Browsers keep a page silent until it is clicked once, so the button stays on show until then.
function speaker() { const b = $('sound'), need = locked(); b.classList.toggle('need', need); b.textContent = need || isMuted() ? '소리 켜기 Sound on' : '소리 끄기 Sound off'; }
$('sound').onclick = async () => { if (wasLocked) { await unlock(); play('win'); } else { mute(!isMuted()); play('tap'); } speaker(); };
let wasLocked = true; $('sound').addEventListener('pointerdown', () => wasLocked = locked(), { capture: true });
setInterval(speaker, 500);
function tick() { if (table) ticks(table); }
setInterval(tick, 100);

const c = $('room'), g = c.getContext('2d'); let drawn = 0;
function draw(now) {
  requestAnimationFrame(draw);
  if (arena) return; if (now - drawn < 100) return; drawn = now;
  const s = Math.max(2, Math.round(Math.min(innerWidth / 320, innerHeight / 180))), w = Math.ceil(innerWidth / s), h = Math.ceil(innerHeight / s);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  room(g, w, h, now / 1000, view && !['lobby', 'over', 'fightover'].includes(view.phase) ? [[w >> 1, Math.round(h * .11), 11, 1]] : [[Math.round(w * .054), Math.round(h * .133), 10, 1], [Math.round(w * .946), Math.round(h * .117), 8, -1]]);
}

async function open() {
  link = location.origin + '/' + (ROOM === 'TEDDY' ? '' : '?room=' + ROOM); makeQr();
  let me; try { me = sessionStorage.getItem('screen'); } catch {} me ||= 'S' + Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(36)).join(''); try { sessionStorage.setItem('screen', me); } catch {} // the same screen after a reload
  table = new Table(ROOM, me, render, why => { lost = why ? '다시 연결 중 \u00b7 Reconnecting...' : ''; if (view) render(view); });
  table.run(800, 1500); awake();
}
$('skip').onclick = () => table.send({ op: 'skip' }).catch(() => {});
$('new').onclick = () => { if (confirm('초기화할까요? 진행 중인 게임, 리더보드, 벨트가 사라집니다. QR과 링크는 그대로입니다.\nReset? The game, leaderboard and belt start over. The QR code and link stay the same.')) table.send({ op: 'reset' }).catch(e => alert(e.message)); };
$('rules').onclick = () => { if (view) { pin((pinned + 1) % 3); render(view); } };
let mouse; addEventListener('mousemove', () => { document.body.classList.add('mouse'); clearTimeout(mouse); mouse = setTimeout(() => document.body.classList.remove('mouse'), 2500); });
function fail() { app.replaceChildren(bar('연결할 수 없습니다. 다시 시도 중', 'Could not reach the table. Retrying...')); setTimeout(() => open().catch(fail), 3000); }

await fonts; requestAnimationFrame(draw);
open().catch(fail);
