import { randomInt, randomUUID } from 'node:crypto';
import { newTable, upgrade, join, leave, start, back, skip, pick, act, advance, view, record } from './engine.mjs';
import { choose, host, result, cleanLook, GAMES } from './fist.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const HOME = 'TEDDY'; // the one table everybody shares; it opens itself on first use
const wait = ms => new Promise(r => setTimeout(r, ms));

// put(key, value), get(key) and drop(key) keep the short notes phones and the big screen leave each other to connect.
// store: read(code) -> { state, tag } | null, write(code, state, tag | null) -> true if nobody wrote in between
export async function handle(req, store) {
  const url = new URL(req.url);
  let body = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch { return json({ error: 'Bad request.' }, 400); } }
  else if (req.method !== 'GET') return json({ error: 'Bad request.' }, 405);

  if (body?.op === 'create') {
    for (let i = 0; i < 5; i++) {
      const code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
      if (await store.write(code, newTable(code), null)) return json({ code });
    }
    return json({ error: 'Could not open a table. Try again.' }, 503);
  }

  const code = String(body?.t ?? url.searchParams.get('t') ?? '').toUpperCase();
  let id = String(body?.id ?? req.headers.get('x-player') ?? '');
  if (!/^[A-Z]{5}$/.test(code)) return json({ error: 'No such table.' }, 404);
  if (body?.op === 'join' && !/^[0-9a-f-]{36}$/.test(id)) id = randomUUID();

  if (url.searchParams.has('sig') || ['offer', 'answer', 'pad'].includes(body?.op)) return signal(url, body, code, id, store);

  for (let i = 0; i < 12; i++) {
    const got = await store.read(code) ?? (code === HOME ? { state: newTable(HOME), tag: null } : null);
    if (!got) return json({ error: 'No such table.' }, 404);
    let s = got.state; const now = Date.now(), before = JSON.stringify(s), match = s.fist?.match; upgrade(s);
    advance(s, now, randomInt);
    try {
      if (body.op === 'reset') s = { ...newTable(code), v: s.v };
      else if (body.op === 'join') join(s, id, body.name, body.game === '' || GAMES.includes(body.game) ? body.game : 'bj', body.look && cleanLook(body.look));
      else if (body.op === 'choose') choose(s, id, body.game, body.look);
      else if (body.op === 'host') host(s, id, now);
      else if (body.op === 'result') result(s, id, now, record, body);
      else if (body.op === 'leave') leave(s, id, now);
      else if (body.op === 'start') start(s, id, now, randomInt);
      else if (body.op === 'back') back(s, id, now);
      else if (body.op === 'skip') skip(s, now, randomInt);
      else if (body.op === 'take' || body.op === 'show') pick(s, id, body.op, body.n);
      else if (body.op) act(s, id, body.op, now, body.n);
    } catch (e) { return json({ error: e.message }, 409); }
    if (JSON.stringify(s) !== before) {
      s.v++;
      if (!await store.write(code, s, got.tag)) { await wait(20 + randomInt(80)); continue; } // someone else moved first
    }
    if (body.op === 'result') await Promise.all([0, 1, 2, 3].flatMap(n => ['o', 'a', 'p'].map(k => store.drop(note(code, match, n, k))))).catch(() => {});
    if (!body.op && url.searchParams.get('v') === String(s.v)) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
    return json({ ...view(s, id, now), ...(body.op === 'join' ? { id } : {}) });
  }
  return json({ error: 'The table is busy. Try again.' }, 503);
}

/* ---------- connecting phones to the big screen ---------- */
const note = (code, match, seat, kind) => `note-${code}-${match}-${seat}-${kind}`;
// offer / answer: a phone and the screen introduce themselves once, then talk directly.
// pad: the way round for networks that keep devices apart. The phone leaves its last presses here and the screen collects them.
async function signal(url, body, code, id, store) {
  const got = await store.read(code), f = got?.state.fist, m = Number(body.m ?? url.searchParams.get('m'));
  if (!f || got.state.phase !== 'fight' || f.match !== m) return json({ error: 'No such fight.' }, 409);
  const seat = id ? f.seats.findIndex(p => p.id === id) : -1, hosting = !!id && f.host === id, sig = url.searchParams.get('sig'), small = x => JSON.stringify(x ?? null).length < 20000;
  if (!small(body)) return json({ error: 'Too big.' }, 413);
  if (body.op === 'offer' && seat >= 0) { await store.put(note(code, m, seat, 'o'), { n: String(body.n), e: body.e, sdp: String(body.sdp) }); return json({ ok: 1 }); }
  if (body.op === 'pad' && seat >= 0) { await store.put(note(code, m, seat, 'p'), { log: body.log }); return json({ ok: 1 }); }
  if (body.op === 'answer' && hosting && f.seats[body.seat]) { await store.put(note(code, m, body.seat, 'a'), { n: String(body.n), sdp: String(body.sdp) }); return json({ ok: 1 }); }
  if (sig === 'answer' && seat >= 0) return json({ answer: await store.get(note(code, m, seat, 'a')) });
  if ((sig === 'offers' || sig === 'pads') && hosting) return json({ [sig]: await Promise.all(f.seats.map((p, i) => p.gone ? null : store.get(note(code, m, i, sig === 'pads' ? 'p' : 'o')))) });
  return json({ error: 'Not yours.' }, 403);
}
