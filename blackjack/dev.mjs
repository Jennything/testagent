// Local server with an in-memory table store: node dev.mjs [port]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { handle } from './server/api.mjs';
const mem = new Map(), root = new URL('./public', import.meta.url).pathname, tick = () => new Promise(r => setTimeout(r, 5 + Math.random() * 20));
const store = {
  async read(c) { await tick(); const r = mem.get(c); return r && { state: JSON.parse(r.json), tag: r.tag }; },
  async write(c, s, tag) { await tick(); if ((mem.get(c)?.tag ?? null) !== tag) return false; mem.set(c, { json: JSON.stringify(s), tag: String(Math.random()) }); return true; },
};
Object.assign(store, { async put(k, v) { await tick(); mem.set(k, JSON.stringify(v)); }, async get(k) { await tick(); return JSON.parse(mem.get(k) ?? 'null'); }, async drop(k) { mem.delete(k); } });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
http.createServer(async (q, r) => {
  const url = new URL(q.url, 'http://localhost');
  if (url.pathname === '/api') {
    const chunks = []; for await (const c of q) chunks.push(c);
    const res = await handle(new Request(url, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(chunks) : undefined }), store);
    r.writeHead(res.status, Object.fromEntries(res.headers)); return r.end(Buffer.from(await res.arrayBuffer()));
  }
  let p = normalize(url.pathname); if (p === '/') p = '/index.html'; if (p === '/screen') p = '/screen.html';
  try { const f = await readFile(join(root, p)); r.writeHead(200, { 'content-type': TYPE[extname(p)] || 'text/plain' }); r.end(f); } catch { r.writeHead(404); r.end(); }
}).listen(+process.argv[2] || 8130);
