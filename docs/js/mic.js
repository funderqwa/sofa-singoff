// Microphone and pitch detection. Pitch is worked out here, on the singer's own device.

export const hzToMidi = (hz) => 69 + 12 * Math.log2(hz / 440);

// McLeod pitch method: normalised autocorrelation, first strong peak.
export function detectPitch(buf, rate, min = 75, max = 1100) {
  const lo = Math.floor(rate / max), hi = Math.min(Math.ceil(rate / min), buf.length >> 1);
  const W = buf.length - hi;
  const nsdf = detectPitch.tmp?.length === hi + 2 ? detectPitch.tmp : (detectPitch.tmp = new Float32Array(hi + 2));
  let best = 0;
  for (let tau = lo - 1; tau <= hi; tau++) {
    let ac = 0, m = 0;
    for (let i = 0; i < W; i++) { const a = buf[i], b = buf[i + tau]; ac += a * b; m += a * a + b * b; }
    nsdf[tau] = m > 0 ? (2 * ac) / m : 0;
    if (nsdf[tau] > best) best = nsdf[tau];
  }
  if (best < 0.72) return null;
  for (let tau = lo; tau < hi; tau++) {
    const y = nsdf[tau];
    if (y >= best * 0.9 && y >= nsdf[tau - 1] && y > nsdf[tau + 1]) {
      const a = nsdf[tau - 1], c = nsdf[tau + 1], d = a - 2 * y + c;
      return rate / (tau + (d ? (a - c) / (2 * d) : 0));
    }
  }
  return null;
}

const goertzel = (buf, from, rate, hz) => {
  const k = 2 * Math.cos((2 * Math.PI * hz) / rate);
  let a = 0, b = 0;
  for (let i = from; i < buf.length; i++) { const s = buf[i] + k * a - b; b = a; a = s; }
  return Math.sqrt(Math.max(0, a * a + b * b - k * a * b)) / (buf.length - from);
};

export const SYNC_HZ = 1760;

export class Mic {
  constructor(onFrame) {
    this.onFrame = onFrame;   // ({t, pitch, rms}) with t = performance.now() at the middle of the sample
    this.floor = 0.006;       // quietest sound that ever counts as singing
    this.gate = this.floor;
    this.bleed = null;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('insecure'), { name: 'InsecureContext' });
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx({ latencyHint: 'interactive' });
    this.ctx.resume();
    // Phone "voice call" processing cuts out sung notes, so ask for the raw signal.
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 1500))]); // some phones never answer
    this.an = this.ctx.createAnalyser();
    this.an.fftSize = 2048;
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.src.connect(this.an);
    // What the TV may play: silent unless a song is on and this person is singing.
    const low = this.ctx.createBiquadFilter();
    low.type = 'highpass'; low.frequency.value = 110;
    this.talk = this.ctx.createGain(); this.talk.gain.value = 0;
    this.out = this.ctx.createMediaStreamDestination();
    this.src.connect(low).connect(this.talk).connect(this.out);
    this.live = false; this.loud = 0;
    this.buf = new Float32Array(2048);
    this.timer = setInterval(() => this.tick(), 30);
  }

  tick() {
    if (this.ctx.state !== 'running') { this.ctx.resume?.(); return; }
    this.an.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    const rms = Math.sqrt(sum / this.buf.length);
    if (this.bleed) this.bleed.push(rms);
    if (this.bleed) this.loud = 0; // that was the TV, not a singer
    else if (rms > this.gate) this.loud = performance.now();
    const open = this.live && !this.bleed && performance.now() - this.loud < 220;
    if (open !== this.open) { this.open = open; this.talk.gain.setTargetAtTime(open ? 1 : 0, this.ctx.currentTime, open ? 0.008 : 0.05); }
    const hz = rms > this.gate ? detectPitch(this.buf, this.ctx.sampleRate) : null;
    const t = performance.now() - (this.buf.length / 2 / this.ctx.sampleRate) * 1000;
    this.onFrame({ t, pitch: hz ? hzToMidi(hz) : null, rms });
  }

  // During the intro nobody sings, so whatever we hear is the TV. Only count
  // sound clearly louder than that, or the TV would score points by itself.
  startBleed() { this.bleed = []; this.gate = this.floor; }
  endBleed(times = 1.5) {
    const b = (this.bleed || []).sort((x, y) => x - y);
    this.bleed = null;
    if (b.length > 10) this.gate = Math.min(0.12, Math.max(this.floor, b[Math.floor(b.length * 0.9)] * times));
  }

  // Listen for the TV's beeps. times: when each was played, on our clock.
  // Resolves to the median delay in ms, or null if they weren't heard clearly.
  async measureDelay(times) {
    const trace = [], small = new Float32Array(this.an.fftSize);
    const id = setInterval(() => {
      this.an.getFloatTimeDomainData(small);
      trace.push([performance.now(), goertzel(small, small.length - 512, this.ctx.sampleRate, SYNC_HZ)]);
    }, 8);
    const until = (t) => new Promise((r) => setTimeout(r, Math.max(0, t - performance.now())));
    await until(times.at(-1) + 750);
    let delay = delayFromTrace(trace, times);
    if (delay === null) { await until(times.at(-1) + 4300); delay = delayFromTrace(trace, times); } // casting can be seconds behind
    clearInterval(id);
    return delay;
  }

  stop() {
    clearInterval(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
  }
}

export function delayFromTrace(trace, times, longest = 4200) {
  const sorted = trace.map((x) => x[1]).sort((a, b) => a - b);
  const quiet = sorted[Math.floor(sorted.length * 0.4)] || 0, peak = sorted[Math.floor(sorted.length * 0.985)] || 0;
  if (peak < 2e-4 || peak < quiet * 5) return null;
  const starts = [];
  let below = -1e9;
  for (const [t, v] of trace) if (v < peak * 0.35) below = t; else if (t - below < 60 && t - (starts.at(-1) ?? -1e9) > 300) { starts.push(t); below = -1e9; }
  // The beeps are unevenly spaced, so only the true delay lines up with most of them.
  let best = null;
  for (const s of starts) for (const t0 of times) {
    const d = s - t0;
    if (d < -5 || d > longest) continue;
    const near = times.map((x) => starts.map((y) => y - x).find((y) => Math.abs(y - d) < 45)).filter((x) => x !== undefined).sort((a, b) => a - b);
    if (!best || near.length > best.length) best = near;
  }
  return best && best.length >= (best[0] > 700 ? 4 : 3) ? Math.max(0, best[best.length >> 1]) : null;
}
