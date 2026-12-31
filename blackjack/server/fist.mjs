// Teddy Fist on the server: who is in the fight, which big screen runs it, and how it ended. The punches themselves never come here.
export const MIN = 2, MAX = 4, GAMES = ['bj', 'tk'];
const T = { fight: 12 * 60000, over: 14000, host: 9000 }, SIZES = [6, 5, 4, 4]; // fur, hat, eyes, wear; -1 is "none"
const err = (ko, en) => new Error(`${ko}\n${en}`);
export const newFist = () => ({ match: 0, epoch: 0, host: '', hostAt: 0, seats: [], winner: -1, board: [], champ: null });
export const cleanLook = l => SIZES.map((n, i) => { const v = Array.isArray(l) && Number.isInteger(l[i]) ? l[i] : i ? -1 : 4; return v < n && v >= (i ? -1 : 0) ? v : i ? -1 : 4; });
export const line = (s, game) => s.queue.filter(q => q.game === game);

export function choose(s, id, game, look) {
  const q = s.queue.find(q => q.id === id); if (!q) throw err('먼저 참가하세요.', 'Join first.');
  if (game !== undefined) { if (game !== '' && !GAMES.includes(game)) throw err('없는 게임입니다.', 'No such game.'); q.game = game; }
  if (look !== undefined) q.look = cleanLook(look);
}
export function startFight(s, now, rnd) {
  const who = line(s, 'tk').slice(0, MAX); if (who.length < MIN) throw err('2명부터 시작할 수 있습니다.', 'You need at least 2 players.');
  s.queue = s.queue.filter(q => !who.includes(q));
  Object.assign(s, { phase: 'fight', deadline: now + T.fight, seats: [], todo: [], ko: [], pot: 0 });
  Object.assign(s.fist, { match: 1 + rnd(1e9), epoch: 0, host: '', hostAt: 0, winner: -1, seats: who.map(q => ({ id: q.id, name: q.name, look: cleanLook(q.look), gone: false, wins: 0, kos: 0 })) });
}
// One big screen runs the fight. Another may take over only when the first has gone quiet.
export function host(s, id, now) {
  const f = s.fist; if (s.phase !== 'fight' || !id) return;
  if (f.host !== id) { if (f.host && now - f.hostAt < T.host) return; f.host = id; f.epoch++; f.hostAt = now; } else if (now - f.hostAt > 2500) f.hostAt = now;
}
export function finish(s, now, record, winner, kos = [], wins = []) {
  const f = s.fist, w = f.seats[winner];
  f.seats.forEach((p, i) => { p.kos = Math.min(99, Math.max(0, kos[i] | 0)); p.wins = Math.min(9, Math.max(0, wins[i] | 0)); });
  s.phase = 'fightover'; s.deadline = now + T.over; f.winner = w ? winner : -1;
  if (w) f.champ = record(f, f.seats.map(p => ({ name: p.name, bot: false, kos: p.kos })), winner, now);
}
export function result(s, id, now, record, body) {
  const f = s.fist; if (s.phase !== 'fight' || f.host !== id || body.m !== f.match) throw err('진행 중인 경기가 아닙니다.', 'No such fight.');
  if (body.void) { // nobody could connect: back to the lobby, places kept
    s.queue.unshift(...f.seats.filter(p => !p.gone && !s.queue.some(q => q.id === p.id)).map(p => ({ id: p.id, name: p.name, look: p.look, game: 'tk' }))); s.phase = 'lobby'; s.deadline = 0; f.seats = [];
  } else finish(s, now, record, Number.isInteger(body.winner) ? body.winner : -1, body.kos, body.wins);
}
export function quit(s, id, now, record) {
  const f = s.fist, p = s.phase === 'fight' && f.seats.find(p => p.id === id); if (!p) return;
  p.gone = true; p.id = ''; const left = f.seats.filter(p => !p.gone);
  if (left.length < MIN) finish(s, now, record, left.length ? f.seats.indexOf(left[0]) : -1);
}
export const inFight = (s, id) => s.phase === 'fight' && s.fist.seats.some(p => p.id && p.id === id);
export function viewFist(s, id) {
  const f = s.fist;
  return { match: f.match, epoch: f.epoch, hosted: !!f.host, hosting: !!id && f.host === id, winner: f.winner, champ: f.champ, board: f.board.slice(0, 10).map(({ name, wins, kos }) => ({ name, wins, kos })), seats: f.seats.map(({ name, look, gone, wins, kos }) => ({ name, look, gone, wins, kos })), you: id ? f.seats.findIndex(p => p.id === id) : -1 };
}
