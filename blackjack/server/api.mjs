import { randomInt, randomUUID } from 'node:crypto';
import { newTable, join, leave, start, back, skip, pick, act, advance, view } from './engine.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const HOME = 'TEDDY'; // the one table everybody shares; it opens itself on first use
const wait = ms => new Promise(r => setTimeout(r, ms));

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

  for (let i = 0; i < 12; i++) {
    const got = await store.read(code) ?? (code === HOME ? { state: newTable(HOME), tag: null } : null);
    if (!got) return json({ error: 'No such table.' }, 404);
    let s = got.state; const now = Date.now(), before = JSON.stringify(s);
    advance(s, now, randomInt);
    try {
      if (body.op === 'reset') s = { ...newTable(code), v: s.v };
      else if (body.op === 'join') join(s, id, body.name);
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
    if (!body.op && url.searchParams.get('v') === String(s.v)) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
    return json({ ...view(s, id, now), ...(body.op === 'join' ? { id } : {}) });
  }
  return json({ error: 'The table is busy. Try again.' }, 503);
}
