import { room } from './art.js';
import { $, el, px, fonts, bear, icon, bars, cards, board, champion, MOVES, isChamp, choosing, status, goldMoves, confetti, countdown, tick, state, shown, worth, FACES, RULES, Table, ROOM, awake } from './common.js';
import { head as face, portrait, fighter, FUR, HATS, EYES, WEAR } from './fist-art.js';
import { Pad } from './pad.js';
import { play, tableSounds } from './sound.js';

const app = $('app'), code = ROOM;
let saved = {}, table, sigNow = '', turnKey = '', sending = false, chosen = [], drawing = '', stake = 1, stakeKey = '', sure = false, showRules = '', pad = null, dressing = false;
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
if (!Array.isArray(saved.look)) saved.look = [6, 5, 3, 4].map(n => Math.random() * n | 0);
const idleNow = v => ['lobby', 'over', 'fightover'].includes(v.phase);
const rulesLink = (game = 'bj') => link('게임 방법 \u00b7 How to play', () => { showRules = game; redraw(); scrollTo(0, 0); });
const changeLink = () => link('게임 바꾸기 \u00b7 Change game', () => send({ op: 'choose', game: '' }));
const leaveLink = () => link('나가기 \u00b7 Leave', () => send({ op: 'leave' }));
const leaderboard = (v, mine) => el('section', { class: 'box' }, el('h2', {}, 'LEADERBOARD', el('span', {}, '우승 W \u00b7 KO')), board(v.board, 10, mine));

const moves = () => [el('h1', {}, 'MOVES'), el('p', { class: 'center sub' }, '테디 철권 기술'),
  MOVES.map(m => el('div', { class: 'rule move' }, portrait(saved.look, m.pose), el('div', {}, el('b', {}, m.name), el('p', {}, m.ko, el('br'), m.en)))),
  el('p', { class: 'box center' }, both('\u2193 를 누르고 있으면 방어. 점프는 두 번까지. \u2193 + 점프는 아래층으로.', 'Hold down to guard. Double jump. Down + JUMP drops a floor.')),
  el('div', { class: 'btns stick' }, btn('GOT IT', '알겠어요', () => { showRules = ''; save({ moves: 1 }); redraw(); scrollTo(0, 0); }, 'wide'))];
const rules = () => showRules === 'tk' ? moves() : [el('h1', {}, 'HOW TO PLAY'), el('p', { class: 'center sub' }, '게임 방법'),
  RULES.map(([pic, , ko, en]) => el('div', { class: 'rule' }, el('div', {}, pic()), el('div', {}, el('b', {}, ko), el('p', {}, en)))),
  el('p', { class: 'box center' }, both(FACES[0], 'J, Q, K count 10. ' + FACES[1])),
  el('div', { class: 'btns' }, btn('GOT IT', '알겠어요', () => { showRules = ''; save({ rules: 1 }); redraw(); scrollTo(0, 0); }, 'wide'))].map((n, i, a) => { if (i === a.length - 1) n.classList.add('stick'); return n; });
function join(v) {
  const input = el('input', { id: 'name', maxlength: 10, autocomplete: 'nickname', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go', required: true, value: saved.name || '' }), hero = bear(-1);
  hero.className = 'hero';
  return [el('h1', {}, 'TEDDY', el('br'), 'ARCADE'), hero,
    el('form', { class: 'box', onsubmit: e => { e.preventDefault(); save({ name: input.value }); input.blur(); send({ op: 'join', name: input.value, game: '', look: saved.look }); } },
      el('label', { for: 'name' }, '닉네임 \u00b7 Nickname'), input, el('button', {}, 'JOIN', el('small', {}, idleNow(v) ? '참가하기' : '대기실 입장')),
      idleNow(v) ? null : el('p', { style: 'margin-top:14px' }, both('게임이 진행 중입니다. 대기실에서 다음 게임을 기다립니다.', 'A game is on. Wait in the waiting room for the next one.'))),
    champion(v), leaderboard(v, saved.name)];
}
/* ---------- choosing a game and dressing the bear ---------- */
function pick(v) {
  const go = game => { if (game === 'tk') dressing = true; else if (!saved.rules) showRules = 'bj'; send({ op: 'choose', game }); }, n = g => v.lines[g].length;
  const one = (game, pic, name, ko, en) => el('button', { class: 'opt game', onclick: () => go(game) }, pic, el('span', {}, px(name), el('small', {}, ko), el('small', {}, en), el('small', { class: 'n' }, n(game) ? `${n(game)}명 대기 중 \u00b7 ${n(game)} waiting` : '아직 없음 \u00b7 Nobody yet')));
  return [el('h1', {}, 'PICK A GAME'), el('p', { class: 'center sub' }, '게임을 고르세요'),
    el('div', { class: 'btns pickers' }, one('bj', el('span', { class: 'pic' }, cards(['AS', 'KH'], 'pick')), 'LAST BEAR STANDING', '서바이벌 블랙잭. 1명부터, 빈자리는 봇', 'Survival blackjack. 1 to 4 players'),
      one('tk', el('span', { class: 'pic' }, portrait(saved.look, 'punch')), 'TEDDY FIST', '휴대폰이 조이스틱. 2~4명, 봇 없음', 'Your phone is the joystick. 2 to 4 players')), leaveLink()];
}
const PARTS = [['털 색', 'Fur', FUR], ['모자', 'Hat', HATS], ['안경', 'Eyes', EYES], ['의상', 'Wear', WEAR]];
function dress() {
  const look = saved.look, me = el('div', { class: 'model' }), rows = el('div', { class: 'ward' });
  const draw = pose => {
    me.replaceChildren(portrait(look, pose));
    rows.replaceChildren(...PARTS.flatMap(([ko, en, list], k) => [el('span', {}, ko, el('small', {}, en)), el('div', {}, [...list.keys(), ...(k % 2 ? [-1] : [])].map(i => {
      const b = el('button', { class: look[k] === i ? 'on' : '', type: 'button', 'aria-label': `${en} ${i + 1 || 'none'}`, 'aria-pressed': String(look[k] === i), onclick: () => { look[k] = i; draw(['win', 'punch', 'kick', 'upper'][Math.random() * 4 | 0]); } });
      if (!k) b.style.background = FUR[i].fur; else if (i < 0) b.append('없음'); else { const c = el('canvas', { width: 38, height: 34 }), l = [4, -1, 3, -1]; l[k] = i; c.getContext('2d').drawImage(fighter(l), k === 3 ? -28 : -31, [0, -18, -30, -58][k]); b.append(c); }
      return b;
    }))]));
  };
  draw('idle');
  return [el('h1', {}, 'DRESS UP'), el('p', { class: 'center sub' }, '내 테디베어 꾸미기'), me, rows,
    el('div', { class: 'btns stick' }, btn('READY', '준비 완료', () => { dressing = false; save({ look }); if (!saved.moves) showRules = 'tk'; send({ op: 'choose', look }); }, 'wide'))];
}
function corner(v) { // the lobby of Teddy Fist
  const n = v.you.queue, line = v.lines.tk, enough = line.length > 1;
  return [el('h1', {}, 'TEDDY FIST'),
    el('section', { class: 'box' }, el('div', { class: 'seats' }, [0, 1, 2, 3].map(i => el('div', { class: line[i] ? '' : 'open' }, face(line[i]?.look ?? [4, -1, 3, -1]), el('span', {}, line[i]?.name || '빈자리')))),
      el('p', { class: 'center', style: 'margin-top:10px' }, n > 3 ? both(`내 앞에 ${n - 3}명이 기다립니다.`, `${n - 3} ahead of you.`) : enough ? both('준비되면 START. 프로젝터 화면을 보고 싸웁니다.', 'Press START, then watch the big screen.') : both('한 명 더 필요해요. 친구를 부르세요!', 'One more player needed.'))),
    n < 4 && el('div', { class: 'btns' }, el('button', { class: 'wide', disabled: !enough, onclick: () => send({ op: 'start' }) }, 'START', el('small', {}, enough ? '경기 시작' : `${line.length} / 2명`))),
    link('테디베어 꾸미기 \u00b7 Dress up', () => { dressing = true; redraw(); }), rulesLink('tk'), changeLink(), leaveLink()];
}
function lobby(v) {
  const n = v.you.queue, names = v.lines.bj.slice(0, 4).map(q => q.name);
  if (n > 3) return [el('h1', {}, 'IN LINE'), el('p', { class: 'box center' }, both(`내 앞에 ${n - 3}명이 기다립니다. 화면을 켜 두세요.`, `${n - 3} ahead of you. Keep this page open.`)), rulesLink(), changeLink(), leaveLink()];
  return [el('h1', {}, "YOU'RE IN!"),
    el('section', { class: 'box' }, el('div', { class: 'seats' }, [0, 1, 2, 3].map(i => el('div', { class: names[i] ? '' : 'open' }, bear(i, true), el('span', {}, names[i] || 'Bot')))), el('p', { class: 'center', style: 'margin-top:10px' }, both('같이 할 사람이 모두 들어오면 START. 빈자리는 봇이 채웁니다.', 'Press START once everyone is in. Bots fill the empty seats.'))),
    el('div', { class: 'btns' }, btn('START', '게임 시작', { op: 'start' }, 'wide')),
    rulesLink(), changeLink(), leaveLink()];
}
function waiting(v) {
  const tk = v.you.game === 'tk', line = v.lines[v.you.game], n = v.you.queue, done = v.phase === 'over' || v.phase === 'fightover', fight = v.phase.startsWith('fight'), names = line.slice(0, Math.max(8, n + 1)).map(q => q.name);
  return [el('h1', {}, 'WAITING ROOM'), el('p', { class: 'center sub' }, `대기실 \u00b7 ${tk ? 'Teddy Fist' : 'Last Bear Standing'}`),
    el('p', { class: 'box center' }, n < 4 ? both('다음 게임에 자리가 있습니다. 화면을 켜 두세요.', 'You have a seat in the next game. Keep this page open.') : both(`대기 ${n + 1}번입니다. 한 게임에 4명씩 합니다.`, `You are number ${n + 1} in line. Four play each game.`)),
    el('section', { class: 'box' }, el('h2', {}, 'WAITING', el('span', {}, `대기 ${line.length}명`)),
      el('ol', { class: 'line' }, names.map((x, i) => el('li', { class: i === n ? 'mine' : '' }, px(i + 1), x)))),
    el('section', { class: 'box' }, el('h2', {}, done ? 'GAME OVER' : fight ? 'TEDDY FIST' : `ROUND ${v.round}`, el('span', {}, done ? ['곧 입장 \u00b7 Opens in ', countdown(v)] : '진행 중 \u00b7 Now playing')),
      el('div', { class: 'seats now' }, fight ? v.fist.seats.map(p => el('div', { class: p.gone ? 'open' : '' }, face(p.look), el('span', {}, p.name))) : v.seats.map((p, i) => el('div', { class: p.out ? 'open' : '' }, bear(i, true), el('span', {}, p.name), p.out ? px('K.O.') : el('span', { class: 'bars' }, icon('gold'), px(p.gold)))))),
    tk && link('테디베어 꾸미기 \u00b7 Dress up', () => { dressing = true; redraw(); }), rulesLink(v.you.game), changeLink(), leaveLink()];
}
// A betting choice: what it does, its poker name, and why you would pick it.
const opt = (ko, name, why, en, op, cls = '', n = 0) => el('button', { class: 'opt ' + cls, onclick: () => send(typeof op === 'string' ? { op } : op) }, el('span', { class: 'top' }, el('b', {}, ko), el('span', {}, n ? n > 4 ? el('span', { class: 'bars' }, icon('gold'), px('x' + n)) : bars(n) : null, px(name))), el('small', {}, why), el('small', {}, en));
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
    // stake: bars on top of the current bet. It starts at one again for every decision.
    const due = v.bet - p.paid, room = p.max - v.bet, key = `${v.round}/${v.bet}/${v.pot}`;
    if (key !== stakeKey) { stakeKey = key; stake = 1; sure = false; }
    const pays = due + stake, last = due >= p.gold, set = n => () => { stake = Math.max(1, Math.min(room, n)); sure = false; redraw(); };
    const allIn = () => { if (!sure) { sure = true; redraw(); } else { sure = false; send(due >= p.gold ? { op: 'call' } : { op: 'raise', n: room }); } };
    const all = room > 0 && p.max === p.paid + p.gold && v.round > 1;
    acts = [due ? last ? opt(`올인 ${p.gold}개`, 'ALL IN', '남은 골드바 전부. 낸 만큼만 딸 수 있어요.', 'All you have. You win only what you match.', 'call', '', p.gold)
      : opt(`${due}개 걸고 이어가기`, 'CALL', '승부를 계속해요. 이기면 판돈을 가져가요.', 'Stay in. Win and the pot is yours.', 'call', '', due)
      : opt('안 걸고 이어가기', 'CHECK', '골드바를 더 내지 않고 계속해요.', 'Stay in for free.', 'check'),
    room > 0 && el('div', { class: 'raise' }, room > 1 && el('button', { class: 'w step', 'aria-label': 'Less', disabled: stake <= 1, onclick: set(stake - 1) }, '-'),
      opt(`${pays}개 걸고 판 키우기`, room > 1 ? '' : 'RAISE', room > 1 ? `레이즈. 최대 ${due + room}개` : '상대도 걸거나 포기해야 해요.', room > 1 ? `RAISE. Pick up to ${due + room}.` : 'Others pay or fold.', { op: 'raise', n: stake }, 'y'),
      room > 1 && el('button', { class: 'w step', 'aria-label': 'More', disabled: stake >= room, onclick: set(stake + 1) }, '+')),
    (all || due > 0) && el('div', { class: 'pair' + (all && due ? ' two' : '') },
      all && el('button', { class: 'opt hot', onclick: allIn }, el('span', { class: 'top' }, el('b', {}, sure ? '한 번 더!' : `올인 ${p.gold}개`)), el('small', {}, sure ? '누르면 전부 걸어요' : 'ALL IN. 전부 걸기')),
      due ? el('button', { class: 'opt w', onclick: () => send({ op: 'fold' }) }, el('span', { class: 'top' }, el('b', {}, '포기'), px('FOLD')), el('small', {}, '건 골드바는 잃어요')) : null)];
  }
  if (v.phase === 'reveal') acts.unshift(el('p', { class: 'wide next' }, '다음까지 \u00b7 Next in ', countdown(v)));
  const others = [1, 2, 3].map(k => (me + k) % 4);
  return [
    el('section', { class: 'others', 'aria-label': 'Other players' }, others.map(i => { const o = v.seats[i], s = state(v, i); return el('div', { class: choosing(v).includes(i) ? 'on' : v.phase === 'reveal' && o.win ? 'won' : o.out || o.bust || o.fold ? 'off' : '' }, bear(i, true), el('span', { class: 'nm' }, o.name, isChamp(v, o) && icon('belt')), el('div', { class: 'mini', 'data-seat': i }, o.cards.length ? cards(o.cards, `${v.round}p${i}`) : null), el('div', { class: 'sum' }, o.out ? null : el('span', { class: 'bars' }, icon('gold'), px(o.gold)), el('b', {}, o.out || o.bust || o.fold || s?.[0] === 'ALL IN' && v.phase === 'bet' ? s[0] : String(shown(o)).replaceAll(' ', ''))), v.phase !== 'reveal' && !(mine && v.phase === 'bet') && !p.out && el('span', { class: choosing(v).includes(i) ? 'busy' : 'busy idle' }, '선택 중')); })),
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
    el('div', { class: 'btns' }, v.you.queue >= 0 ? el('p', { class: 'wide box center' }, both('다음 게임에 참가합니다.', 'You are in the next game.')) : btn(won ? 'DEFEND' : 'REMATCH', won ? '벨트 방어전' : '재도전', { op: 'join', name: p.name, look: saved.look }, 'wide'), v.you.queue < 0 && btn('CHANGE GAME', '다른 게임 하기', { op: 'join', name: p.name, game: '', look: saved.look }, 'wide w')),
    leaderboard(v, p.name)];
}
function fightover(v) {
  const f = v.fist, p = f.seats[f.you], won = f.winner === f.you, champ = f.seats[f.winner]?.name;
  return [el('h1', {}, won ? 'CHAMPION!' : 'GAME OVER'), el('div', { class: 'model' }, portrait(p.look, won ? 'win' : 'ko')),
    el('p', { class: 'box center' }, won ? both(f.champ.streak ? `벨트 방어 ${f.champ.streak}회!` : '테디 철권 벨트 획득!', 'The Teddy Fist belt is yours.') : champ ? both(`${champ} 승리. 벨트를 빼앗으세요.`, `${champ} wins. Take the belt back.`) : both('무승부입니다.', 'A draw.'), el('br'), px(`${p.wins} WIN  ${p.kos} KO`)),
    el('div', { class: 'btns' }, v.you.queue >= 0 ? el('p', { class: 'wide box center' }, both('다음 경기에 참가합니다.', 'You are in the next fight.')) : [btn('REMATCH', '재도전', { op: 'join', name: p.name, game: 'tk', look: saved.look }, 'wide'), btn('CHANGE GAME', '다른 게임 하기', { op: 'join', name: p.name, game: '', look: saved.look }, 'wide w')]),
    leaderboard(f, p.name)];
}

let old = null;
function effects(v, seat) {
  const was = old; old = v;
  if (!was || was.v === v.v) return;
  if (v.phase === 'fightover' && was.phase === 'fight' && v.fist.you >= 0) { const won = v.fist.winner === v.fist.you; play(won ? 'fanfare' : 'lose'); if (won) confetti([[innerWidth / 2, innerHeight * .3]], true); }
  if (seat < 0) return; for (const n of tableSounds(was, v, seat)) play(n);
  goldMoves(was, v, i => document.querySelector(`[data-seat="${i}"]`), $('pot'));
  if (v.phase === 'reveal' && was.phase !== 'reveal' && v.seats[seat].win) confetti([[innerWidth * .25, innerHeight * .45], [innerWidth * .75, innerHeight * .45]]);
  if (v.phase === 'over' && was.phase !== 'over' && v.winner === seat) confetti([[innerWidth / 2, innerHeight * .3]], true);
}
function render(v) {
  const seat = v.you?.seat ?? -1, q = v.you?.queue ?? -1, seated = seat >= 0;
  const g = v.you?.game, f = v.fist, idle = ['lobby', 'waiting', 'join', 'corner'];
  let name = f.you >= 0 && v.phase === 'fight' ? 'fight' : g === '' ? 'pick' : g === 'tk' && dressing ? 'dress' : f.you >= 0 && v.phase === 'fightover' ? 'fightover' : seated ? (v.phase === 'over' ? 'over' : 'game') : q >= 0 ? (v.phase === 'lobby' ? g === 'tk' ? 'corner' : 'lobby' : 'waiting') : 'join';
  if (showRules && idle.includes(name)) name = 'rules';
  // Leave the nickname form alone while someone is typing in it.
  const sig = name === 'rules' ? 'rules' + showRules : name === 'dress' ? 'dress' : name === 'fight' ? 'fight' + f.match : name === 'pick' ? 'pick' + JSON.stringify(v.lines) : name === 'join' ? `join${idleNow(v)}${JSON.stringify([v.board, v.champ])}` : name + (owes(v) ? owes(v) + v.round : v.v); // others choosing must not redraw a card under a finger
  if (owes(v) !== 'take') chosen = [];
  if (name !== 'fight' && pad) { pad.close(); pad = null; }
  if (sig === sigNow || (name === 'join' && sigNow.startsWith('join') && document.activeElement?.id === 'name')) return;
  const fresh = !sigNow.startsWith(name); sigNow = sig;
  if (name === 'fight') { pad?.close(); pad = new Pad(table, v, () => send({ op: 'leave' })); app.replaceChildren(); old = v; return; }
  app.replaceChildren(...{ rules, join, pick, dress, corner, lobby, waiting, game, over, fightover }[name](v).flat().filter(Boolean));
  if (fresh) scrollTo(0, 0);
  const tk = name === 'game' && (v.turn === seat || owes(v)) ? `${v.round}${v.phase}${v.v}` : '';
  if (tk && !turnKey) { navigator.vibrate?.(120); play('turn'); }
  turnKey = tk; tick(table); effects(v, seat);
}


addEventListener('click', e => { if (e.target.closest?.('button')) play('tap'); });
setInterval(() => {
  if (table) tick(table);
}, 100);

await fonts;
const c = $('room'), g = c.getContext('2d');
const paint = () => { c.width = Math.ceil(innerWidth / 3); c.height = Math.ceil(innerHeight / 3); room(g, c.width, c.height); };
addEventListener('resize', paint); paint();
table = new Table(code, saved.code === code ? saved.id : '', render, why => {
  $('down').hidden = !why; $('down').textContent = '다시 연결 중 \u00b7 Reconnecting...';
});
table.run(1000, 2000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) table.poll().catch(() => {}); });
