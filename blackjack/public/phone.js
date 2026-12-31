import { room } from './art.js';
import { $, el, px, fonts, bear, icon, bars, cards, board, champion, isChamp, choosing, status, goldMoves, confetti, countdown, tick, state, shown, worth, FACES, RULES, Table, awake } from './common.js';

const app = $('app'), code = (new URLSearchParams(location.search).get('t') || '').toUpperCase();
let saved = {}, table, sigNow = '', turnKey = '', sending = false, chosen = [], drawing = '', showRules = false;
try { saved = JSON.parse(localStorage.getItem('blackjack') || '{}'); } catch {}
const save = o => { Object.assign(saved, o); try { localStorage.setItem('blackjack', JSON.stringify(saved)); } catch {} };

let toastTimer;
function toast(m) { $('toast').textContent = m; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').textContent = '', 3500); }
const redraw = () => { sigNow = ''; if (table.last) render(table.last); };
async function send(body) {
  if (sending) return;
  sending = true; document.querySelectorAll('.btns button, form button, .tap').forEach(b => b.disabled = true);
  try { const r = await table.send(body); if (r.id) save({ id: r.id, code }); awake(); }
  catch (e) { toast(e.message); redraw(); }
  finally { sending = false; }
}
const btn = (en, ko, body, cls = '') => el('button', { class: cls, onclick: typeof body === 'function' ? body : () => send(body) }, en, ko && el('small', {}, ko));
const link = (t, f) => el('button', { class: 'link', type: 'button', onclick: f }, t);
const both = (ko, en) => [ko, el('br'), el('span', { class: 'sub' }, en)];
const rulesLink = () => link('게임 방법 \u00b7 How to play', () => { showRules = true; redraw(); scrollTo(0, 0); });
const leaveLink = () => link('나가기 \u00b7 Leave', () => send({ op: 'leave' }));
const leaderboard = (v, mine) => el('section', { class: 'box' }, el('h2', {}, 'LEADERBOARD', el('span', {}, '우승 W \u00b7 KO')), board(v.board, 10, mine));

const rules = () => [el('h1', {}, 'HOW TO PLAY'), el('p', { class: 'center sub' }, '게임 방법'),
  RULES.map(([pic, , ko, en]) => el('div', { class: 'rule' }, el('div', {}, pic()), el('div', {}, el('b', {}, ko), el('p', {}, en)))),
  el('p', { class: 'box center' }, both(FACES[0], 'J, Q, K count 10. ' + FACES[1])),
  el('div', { class: 'btns' }, btn('GOT IT', '알겠어요', () => { showRules = false; save({ rules: 1 }); redraw(); scrollTo(0, 0); }, 'wide'))].map((n, i, a) => { if (i === a.length - 1) n.classList.add('stick'); return n; });
// How many bots a late guest could still take over.
const openSeats = v => v.seats.filter(p => p.bot && !p.out).length;
function join(v) {
  const input = el('input', { id: 'name', maxlength: 10, autocomplete: 'nickname', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go', required: true, value: saved.name || '' }), hero = bear(-1);
  hero.className = 'hero';
  return [el('h1', {}, 'LAST BEAR', el('br'), 'STANDING'), hero,
    el('form', { class: 'box', onsubmit: e => { e.preventDefault(); save({ name: input.value }); input.blur(); if (!saved.rules) showRules = true; send({ op: 'join', name: input.value }); } },
      el('label', { for: 'name' }, '닉네임 \u00b7 Nickname'), input, el('button', {}, 'JOIN', el('small', {}, '참가하기')),
      ['lobby', 'over'].includes(v.phase) ? null : el('p', { style: 'margin-top:14px' }, openSeats(v) > v.queue.length ? both('게임 중입니다. 봇 자리로 바로 들어갑니다.', 'A game is on. You take over a bot.') : both('게임이 진행 중입니다. 다음 게임에 참가합니다.', 'A game is on. You will join the next one.'))),
    rulesLink(), champion(v), leaderboard(v, saved.name)];
}
function lobby(v) {
  const n = v.you.queue, names = v.queue.slice(0, 4);
  if (n > 3) return [el('h1', {}, 'IN LINE'), el('p', { class: 'box center' }, both(`내 앞에 ${n - 3}명이 기다립니다. 화면을 켜 두세요.`, `${n - 3} ahead of you. Keep this page open.`)), rulesLink(), leaveLink()];
  return [el('h1', {}, "YOU'RE IN!"),
    el('section', { class: 'box' }, el('div', { class: 'seats' }, [0, 1, 2, 3].map(i => el('div', { class: names[i] ? '' : 'open' }, bear(i, true), el('span', {}, names[i] || 'Bot')))), el('p', { class: 'center', style: 'margin-top:10px' }, both('같이 할 사람이 모두 들어오면 START. 빈자리는 봇이 채웁니다.', 'Press START once everyone is in. Bots fill the empty seats.'))),
    el('div', { class: 'btns' }, btn('START', '게임 시작', { op: 'start' }, 'wide')),
    rulesLink(), leaveLink()];
}
function waiting(v) {
  const n = v.you.queue;
  return [el('h1', {}, "YOU'RE NEXT"), el('p', { class: 'box center' }, n < openSeats(v) ? both('다음 라운드에 봇 자리로 들어갑니다. 화면을 켜 두세요.', 'You take over a bot next round. Keep this page open.') : n < 4 ? both('다음 게임에 자리가 있습니다. 화면을 켜 두세요.', 'You have a seat in the next game. Keep this page open.') : both(`대기 ${n + 1}번입니다. 한 게임에 4명씩 합니다.`, `You are number ${n + 1} in line. Four play each game.`)),
    el('div', { class: 'potbar' }, el('div', {}, el('em', {}, v.say.ko), v.say.en), px(`R${v.round}`)), rulesLink(), leaveLink()];
}
// A betting choice: what it does, its poker name, and why you would pick it.
const opt = (ko, name, why, en, op, cls = '', n = 0) => el('button', { class: 'opt ' + cls, onclick: () => send({ op }) }, el('span', { class: 'top' }, el('b', {}, ko), el('span', {}, n ? bars(n) : null, px(name))), el('small', {}, why), el('small', {}, en));
// A card you can tap.
const tap = (c, key, label, on, f) => el('button', { class: 'tap' + (on ? ' on' : ''), 'aria-label': label, onclick: f }, cards([c], key));
// Which choice this phone still owes at the start of a round.
const owes = v => { const p = v.seats[v.you?.seat]; return v.phase !== 'pick' || !p || p.out || p.away || p.ready ? '' : p.cards.length ? 'show' : 'take'; };
function choose(v, p, pts) {
  if (owes(v) === 'take') return [el('p', { class: 'ask' }, both('카드 2장을 고르세요', 'Pick 2 cards')),
    el('div', { class: 'hand n4' }, Array.from({ length: p.offer }, (_, i) => tap('?', `${v.round}o${i}`, `Card ${i + 1}`, chosen.includes(i), () => {
      if (sending) return;
      chosen = chosen.includes(i) ? chosen.filter(x => x !== i) : [...chosen, i];
      const two = chosen; if (two.length === 2) { chosen = []; send({ op: 'take', n: two }); } else redraw();
    }))), el('div', { class: 'stat' }, el('div', { 'data-seat': v.you.seat }, '내 골드 Mine', el('br'), bars(p.gold)), el('div', { class: 'put' }, '건 골드 Bet', el('br'), bars(p.put)))];
  return [el('p', { class: 'ask' }, both('모두에게 공개할 카드를 고르세요', 'Tap the card to show everyone')),
    el('div', { class: 'hand n2' }, p.cards.map((c, i) => el('div', { class: 'face' }, tap(c, `${v.round}w${i}`, `Show card ${i + 1}`, false, () => send({ op: 'show', n: i })), pts[i] ? px('=' + pts[i], 'pts') : null))),
    el('p', { class: 'sub' }, both('다른 1장은 나만 봅니다', 'The other stays secret'))];
}
function game(v) {
  const me = v.you.seat, p = v.seats[me], pts = worth(p.cards), mine = v.turn === me, st = state(v, me), n = p.cards.length;
  const owe = owes(v), turnId = v.round + '/' + n, draws = drawing === turnId && mine && v.phase === 'turn' && !p.away;
  let acts = [], note = null;
  if (p.out) { note = both('K.O.! 골드바를 모두 잃었습니다.', 'You are out of gold.'); acts = [v.you.queue >= 0 ? el('p', { class: 'wide box center' }, both('다음 게임에 참가합니다.', 'You are in the next game.')) : btn('REMATCH', '다음 게임 참가', { op: 'join', name: p.name }, 'wide')]; }
  else if (p.away) { note = both('자리 비움. 봇이 대신 플레이 중입니다.', 'You were away. A bot is playing for you.'); acts = [btn("I'M BACK", '다시 플레이', { op: 'back' }, 'wide')]; }
  else if (mine && v.phase === 'turn') acts = [btn('HIT', '한 장 더 받기', () => { drawing = turnId; redraw(); }), btn('STAND', '멈추기', { op: 'stand' }, 'w')];
  else if (mine) {
    const due = v.bet - p.paid, up = v.bet + 1 - p.paid;
    acts = [due ? opt(`${due}개 걸고 이어가기`, 'CALL', '승부를 계속해요. 이기면 판돈을 가져가요.', 'Stay in. Win and the pot is yours.', 'call', '', due)
      : opt('안 걸고 이어가기', 'CHECK', '골드바를 더 내지 않고 계속해요.', 'Stay in for free.', 'check'),
    v.bet < v.cap && opt(`${up}개 걸고 판 키우기`, 'RAISE', '패가 좋거나 겁줄 때! 상대도 걸어야 해요.', 'Good hand or bluff. Others pay or fold.', 'raise', 'y', up),
    due ? opt('이번 판 포기하기', 'FOLD', '더는 안 잃어요. 건 골드바는 못 돌려받아요.', 'Lose no more, but leave what you paid.', 'fold', 'w') : null];
  }
  if (v.phase === 'reveal') acts.unshift(el('p', { class: 'wide next' }, '다음까지 \u00b7 Next in ', countdown(v)));
  const others = [1, 2, 3].map(k => (me + k) % 4);
  return [
    el('section', { class: 'others', 'aria-label': 'Other players' }, others.map(i => { const o = v.seats[i], s = state(v, i); return el('div', { class: choosing(v).includes(i) ? 'on' : v.phase === 'reveal' && o.win ? 'won' : o.out || o.bust || o.fold ? 'off' : '' }, bear(i, true), el('span', { class: 'nm' }, o.name, isChamp(v, o) && icon('belt')), el('div', { class: 'mini', 'data-seat': i }, o.cards.length ? cards(o.cards, `${v.round}p${i}`) : null), el('div', { class: 'sum' }, o.out ? null : el('span', { class: 'bars' }, icon('gold'), px(o.gold)), el('b', {}, o.out || o.bust || o.fold ? s[0] : String(shown(o)).replaceAll(' ', ''))), v.phase !== 'reveal' && !(mine && v.phase === 'bet') && !p.out && el('span', { class: choosing(v).includes(i) ? 'busy' : 'busy idle' }, '선택 중')); })),
    el('div', { class: 'potbar', role: 'status' }, el('div', {}, mine || owe ? [el('em', {}, '내 차례'), 'YOUR TURN'] : [el('em', {}, status(v)[0]), status(v)[1]]), el('span', { id: 'pot' }, v.phase === 'reveal' ? null : '판돈 Pot ', icon('gold'), px(' x' + (v.phase === 'reveal' ? v.pot + v.seats.reduce((n, o) => n + o.win, 0) : v.pot)))),
    owe ? el('section', { class: 'me', 'aria-label': 'Pick your cards' }, choose(v, p, pts)) : el('section', { class: 'me' + (mine && v.phase === 'bet' && !p.away ? ' bet' : ''), 'aria-label': 'Your hand' },
      v.phase === 'reveal' && v.ko.includes(p.name) ? el('p', { class: 'px ko-text' }, 'K.O.!') : null,
      n && !(p.out && v.phase !== 'reveal') ? el('div', { class: `hand ${n > 4 ? 'many' : 'n' + n}` }, p.cards.map((c, i) => el('figure', { class: i ? '' : 'secret' }, el('div', { class: 'face' }, cards([c], `${v.round}m${i}`), pts[i] ? px('=' + pts[i], 'pts') : null), el('figcaption', {}, i ? ['공개', el('br'), 'Open'] : p.open ? ['공개됨', el('br'), 'Shown'] : ['나만 봄', el('br'), 'Secret'])))) : null,
      note && !(p.out && v.phase === 'reveal') && el('p', {}, note),
      !p.out && el('div', { class: 'stat' }, px(p.mine, 'tot'), el('div', { 'data-seat': me }, '내 골드 Mine', el('br'), bars(p.gold)), p.put && v.phase !== 'reveal' ? el('div', { class: 'put' }, '건 골드 Bet', el('br'), bars(p.put)) : null, st && st[1] !== 'go' && el('span', { class: 'chip ' + st[1] }, st[0]))),
    mine && !p.away && v.phase === 'bet' && el('div', { class: 'time', 'aria-hidden': 'true' }, el('i', { 'data-at': v.deadline, 'data-total': 30000 })),
    draws ? el('section', { class: 'draw' }, el('p', {}, '한 장을 고르세요 \u00b7 Pick one'), el('div', { class: 'hand' }, [0, 1, 2].map(i => tap('?', `${turnId}d${i}`, `Card ${i + 1}`, false, () => { drawing = ''; send({ op: 'hit', n: i }); }))), link('취소 \u00b7 Back', () => { drawing = ''; redraw(); }))
      : el('div', { class: 'btns' + (mine && v.phase === 'bet' && !p.away ? ' opts' : '') }, acts)];
}
function over(v) {
  const me = v.you.seat, p = v.seats[me], won = v.winner === me;
  return [el('h1', {}, won ? 'CHAMPION!' : 'GAME OVER'), won ? el('p', { class: 'center' }, icon('belt', 'large')) : null,
    el('p', { class: 'box center' }, won ? both(v.champ.streak ? `벨트 방어 ${v.champ.streak}회! 다음 게임에서도 지키세요.` : '챔피언 벨트 획득! 다음 게임에서 지키세요.', 'The belt is yours. Defend it next game.') : both(`${v.champ.name}에게서 벨트를 빼앗으세요.`, `Take the belt from ${v.champ.name}.`), p.kos ? [el('br'), px(`${p.kos} KO`)] : null),
    el('div', { class: 'btns' }, v.you.queue >= 0 ? el('p', { class: 'wide box center' }, both('다음 게임에 참가합니다.', 'You are in the next game.')) : btn(won ? 'DEFEND' : 'REMATCH', won ? '벨트 방어전' : '재도전', { op: 'join', name: p.name }, 'wide')),
    leaderboard(v, p.name)];
}

let old = null;
function effects(v, seat) {
  const was = old; old = v;
  if (!was || was.v === v.v || seat < 0) return;
  goldMoves(was, v, i => document.querySelector(`[data-seat="${i}"]`), $('pot'));
  if (v.phase === 'reveal' && was.phase !== 'reveal' && v.seats[seat].win) confetti([[innerWidth * .25, innerHeight * .45], [innerWidth * .75, innerHeight * .45]]);
  if (v.phase === 'over' && was.phase !== 'over' && v.winner === seat) confetti([[innerWidth / 2, innerHeight * .3]], true);
}
function render(v) {
  const seat = v.you?.seat ?? -1, q = v.you?.queue ?? -1, seated = seat >= 0;
  const idle = ['lobby', 'waiting', 'join'];
  let name = seated ? (v.phase === 'over' ? 'over' : 'game') : q >= 0 ? (v.phase === 'lobby' ? 'lobby' : 'waiting') : 'join';
  if (showRules && idle.includes(name)) name = 'rules';
  // Leave the nickname form alone while someone is typing in it.
  const sig = name === 'rules' ? 'rules' : name === 'join' ? `join${['lobby', 'over'].includes(v.phase)}${JSON.stringify([v.board, v.champ, openSeats(v) > v.queue.length])}` : name + (owes(v) ? owes(v) + v.round : v.v); // others choosing must not redraw a card under a finger
  if (owes(v) !== 'take') chosen = [];
  if (sig === sigNow || (name === 'join' && sigNow.startsWith('join') && document.activeElement?.id === 'name')) return;
  const fresh = !sigNow.startsWith(name); sigNow = sig;
  app.replaceChildren(...{ rules, join, lobby, waiting, game, over }[name](v).flat().filter(Boolean));
  if (fresh) scrollTo(0, 0);
  const tk = name === 'game' && (v.turn === seat || owes(v)) ? `${v.round}${v.phase}${v.v}` : '';
  if (tk && !turnKey) navigator.vibrate?.(120);
  turnKey = tk; tick(table); effects(v, seat);
}

function codeForm(ko, en) {
  const input = el('input', { id: 'code', maxlength: 5, autocapitalize: 'characters', autocomplete: 'off', required: true }), hero = bear(-1); hero.className = 'hero';
  app.replaceChildren(el('h1', {}, 'LAST BEAR', el('br'), 'STANDING'), hero, el('form', { class: 'box', onsubmit: e => { e.preventDefault(); location.href = '/?t=' + encodeURIComponent(input.value.trim().toUpperCase()); } },
    ko && el('p', { style: 'margin-bottom:12px' }, both(ko, en)), el('label', { for: 'code' }, '큰 화면의 코드 \u00b7 Code on the big screen'), input, el('button', {}, 'GO')),
    el('p', { class: 'center' }, el('a', { href: '/screen', style: 'color:inherit' }, '중계 화면 열기 \u00b7 Open the big screen')));
}

setInterval(() => {
  if (table) tick(table);
}, 100);

await fonts;
const c = $('room'), g = c.getContext('2d');
const paint = () => { c.width = Math.ceil(innerWidth / 3); c.height = Math.ceil(innerHeight / 3); room(g, c.width, c.height); };
addEventListener('resize', paint); paint();
if (!code) codeForm();
else {
  table = new Table(code, saved.code === code ? saved.id : '', render, why => {
    if (why === 'gone') codeForm('닫힌 테이블입니다. 큰 화면의 QR을 다시 스캔하세요.', 'That table is closed. Scan the new code.');
    $('down').hidden = why !== 'offline'; $('down').textContent = '다시 연결 중 \u00b7 Reconnecting...';
  });
  table.run(1000, 2000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) table.poll().catch(() => {}); });
}
