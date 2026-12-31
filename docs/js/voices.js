// The singers' voices on the TV: a little echo, a limiter against howling, and a
// recording of the performance that stays in this page until the next song.
export class Voices {
  constructor(ctx, music) {
    this.ctx = ctx;
    this.bus = ctx.createGain();
    const limit = ctx.createDynamicsCompressor();
    Object.entries({ threshold: -16, knee: 6, ratio: 14, attack: 0.003, release: 0.15 }).forEach(([k, v]) => { limit[k].value = v; });
    const room = ctx.createConvolver(), wet = ctx.createGain(), n = Math.floor(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    room.buffer = ir; wet.gain.value = 0.3;
    this.bus.connect(limit); this.bus.connect(room).connect(wet).connect(limit);
    limit.connect(ctx.destination);
    this.lag = ctx.createDelay(1); // voices reach us late, so the recording holds the music back to match
    for (const m of music) m.connect(this.lag);
    if (window.MediaRecorder && ctx.createMediaStreamDestination) { this.tape = ctx.createMediaStreamDestination(); this.lag.connect(this.tape); limit.connect(this.tape); }
  }
  // Chrome only feeds a remote stream to Web Audio while a media element is also playing it.
  plug(stream, remote) {
    const src = this.ctx.createMediaStreamSource(stream);
    src.connect(this.bus);
    let tag;
    if (remote) { tag = new Audio(); tag.muted = true; tag.srcObject = stream; tag.play().catch(() => {}); }
    return () => { src.disconnect(); if (tag) tag.srcObject = null; };
  }
  record(lagMs) {
    this.drop();
    if (!this.tape) return;
    this.lag.delayTime.value = Math.min(0.9, lagMs / 1000);
    try {
      const chunks = [], r = (this.rec = new MediaRecorder(this.tape.stream));
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => { if (r === this.rec && r.keep) { this.url = URL.createObjectURL(new Blob(chunks, { type: r.mimeType })); r.keep(this.url); } };
      r.start(1000);
    } catch { this.rec = null; }
  }
  // Stops recording and hands the result to ready(url).
  keep(ready) { if (this.rec?.state === 'recording') { this.rec.keep = ready; this.rec.stop(); } }
  drop() {
    const r = this.rec; this.rec = null;
    if (r?.state === 'recording') r.stop();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }
}
