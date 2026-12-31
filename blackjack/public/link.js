// Carries button presses from the phones to the big screen. Devices talk directly (WebRTC); where the Wi-Fi keeps them
// apart, presses go round through the server instead, which works everywhere but is slower.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }, nap = ms => new Promise(r => setTimeout(r, ms));
const DIRECT = new URLSearchParams(location.search).get('direct') !== '0'; // ?direct=0 forces the long way round, for testing
const gathered = (pc, ms) => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
const ask = async (table, q) => { const r = await fetch(`/api?t=${table.code}&${q}`, { headers: { 'x-player': table.id }, cache: 'no-store', signal: AbortSignal.timeout(6000) }); if (!r.ok) throw r.status; return r.json(); };
const tell = async (table, body) => { const r = await fetch('/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: table.code, id: table.id, ...body }), signal: AbortSignal.timeout(6000) }); if (!r.ok) throw r.status; };

// The phone's end.
export class PadLink {
  constructor(table, match, onNews) { Object.assign(this, { table, match, onNews, seq: Math.floor(Date.now() / 10), log: [], sent: 0, /* counts on from the clock, so a reloaded phone is never behind */ mode: 'wait' }); this.connect(); this.relay(); }
  get open() { return this.ch?.readyState === 'open'; }
  async connect() {
    while (!this.done && DIRECT) {
      if (!this.open) try {
        this.pc?.close(); const pc = this.pc = new RTCPeerConnection(ICE), ch = this.ch = pc.createDataChannel('pad'), n = Math.random().toString(36).slice(2);
        ch.onopen = () => { this.mode = 'direct'; ch.send(JSON.stringify(this.log)); this.onNews({ mode: 'direct' }); }; ch.onclose = () => { if (this.mode === 'direct') this.mode = 'wait'; }; ch.onmessage = e => this.onNews(JSON.parse(e.data));
        await pc.setLocalDescription(await pc.createOffer()); await gathered(pc, 1200); if (this.done) return;
        await tell(this.table, { op: 'offer', m: this.match, n, sdp: pc.localDescription.sdp });
        for (let i = 0; i < 14 && !this.done; i++) { await nap(500); const { answer } = await ask(this.table, `sig=answer&m=${this.match}`); if (answer?.n === n) { await pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp }); break; } }
        for (let i = 0; i < 12 && !this.open && !this.done; i++) await nap(500);
      } catch {}
      await nap(this.open ? 800 : 1500);
    }
  }
  // Until a direct line is up, leave presses with the server; the first note also tells the screen this phone is here.
  async relay() {
    await nap(DIRECT ? 3500 : 0);
    while (!this.done) {
      if (this.open || (this.sent === this.seq && Date.now() - this.at < 4000)) { await nap(25); continue; }
      const seq = this.seq; try { await tell(this.table, { op: 'pad', m: this.match, log: this.log }); this.sent = seq; this.at = Date.now(); if (this.mode === 'wait') { this.mode = 'relay'; this.onNews({ mode: 'relay' }); } } catch { await nap(400); }
    }
  }
  send(k, d) { const e = [++this.seq, k, d ? 1 : 0, Math.round(performance.now())]; this.log = [...this.log, e].slice(-24); if (this.open) { this.ch.send(JSON.stringify([e])); this.sent = this.seq; } }
  close() { this.done = true; this.pc?.close(); }
}

// The big screen's end: one line per seat.
export class ScreenLink {
  constructor(table, match, seats, onKey) { Object.assign(this, { table, match, onKey, seats: seats.map(() => ({ seen: 0, n: '', here: false })) }); this.offers(); this.pads(); }
  here(i) { return this.seats[i].ch?.readyState === 'open' || this.seats[i].here; }
  take(i, log, slow) {
    const s = this.seats[i], fresh = (log ?? []).filter(e => e[0] > s.seen); if (!fresh.length) return; s.seen = fresh.at(-1)[0];
    for (const [, k, d, at] of fresh) if (slow && at > fresh[0][3]) setTimeout(() => this.onKey(i, k, d), Math.min(250, at - fresh[0][3])); else this.onKey(i, k, d); // keep the rhythm of a batch
  }
  async offers() {
    while (!this.done) {
      const all = this.seats.every(s => s.ch?.readyState === 'open');
      if (!all) try { const { offers } = await ask(this.table, `sig=offers&m=${this.match}`); await Promise.all(offers.map((o, i) => o && o.n !== this.seats[i].n && this.answer(i, o))); } catch {}
      await nap(all ? 1500 : 500);
    }
  }
  async answer(i, o) {
    const s = this.seats[i]; s.n = o.n; s.pc?.close(); const pc = s.pc = new RTCPeerConnection(ICE);
    pc.ondatachannel = e => { s.ch = e.channel; s.ch.onmessage = m => this.take(i, JSON.parse(m.data)); s.ch.onclose = () => this.onKey(i, '', 0); };
    try { await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc, 1200); await tell(this.table, { op: 'answer', m: this.match, seat: i, n: o.n, sdp: pc.localDescription.sdp }); } catch { s.n = ''; }
  }
  async pads() {
    await nap(1500);
    while (!this.done) {
      const need = this.seats.some(s => s.ch?.readyState !== 'open'); if (!need) { await nap(500); continue; }
      try { const { pads } = await ask(this.table, `sig=pads&m=${this.match}`); pads.forEach((p, i) => { if (p && this.seats[i].ch?.readyState !== 'open') { this.seats[i].here = true; this.take(i, p.log, true); } }); } catch { await nap(300); }
      await nap(this.seats.some(s => s.here && s.ch?.readyState !== 'open') ? 60 : 700);
    }
  }
  news(i, x) { const c = this.seats[i].ch; if (c?.readyState === 'open' && c.bufferedAmount < 2000) c.send(JSON.stringify(x)); }
  close() { this.done = true; for (const s of this.seats) s.pc?.close(); }
}
