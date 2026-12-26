// Plays the built-in songs: a small band rendered in the browser.
// Returns two buffers, so the guide melody has its own volume.

const RATE = 44100;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function tone(ctx, out, { type, freq, at, dur, gain, attack = 0.008, release = 0.08, cutoff }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + attack);
  g.gain.setTargetAtTime(gain * 0.55, at + attack, 0.25);
  g.gain.setTargetAtTime(0, at + dur, release / 3);
  if (cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    o.connect(f).connect(g).connect(out);
  } else o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + release * 2);
}

function pluck(ctx, out, freq, at, gain, pan) {
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  p.connect(out);
  for (const [mult, g, d] of [[1, 1, 0.5], [2, 0.35, 0.25], [3, 0.12, 0.12]]) {
    const o = ctx.createOscillator(), e = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq * mult;
    e.gain.setValueAtTime(gain * g, at);
    e.gain.exponentialRampToValueAtTime(0.0005, at + d);
    o.connect(e).connect(p);
    o.start(at);
    o.stop(at + d);
  }
}

function drums(ctx, out) {
  const noise = ctx.createBuffer(1, RATE / 2, RATE), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hiss = (at, type, freq, gain, dur) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0005, at + dur);
    s.connect(f).connect(g).connect(out);
    s.start(at);
    s.stop(at + dur);
  };
  return {
    kick(at) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(130, at);
      o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
      g.gain.setValueAtTime(0.55, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + 0.26);
    },
    snare(at) { hiss(at, 'bandpass', 1900, 0.3, 0.16); },
    hat(at, g = 0.07) { hiss(at, 'highpass', 8000, g, 0.05); },
  };
}

export async function renderSong(song) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const len = Math.ceil((song.duration + 0.5) * RATE);
  const band = new Off(2, len, RATE), guide = new Off(1, len, RATE);
  const bus = band.createDynamicsCompressor();
  bus.connect(band.destination);
  const { spb, bpb } = song;
  const slow = song.bpm < 100, cut = bpb === 4 && song.bpm > 140;
  const kit = drums(band, bus);

  for (const c of song.chords) {
    const at = c.beat * spb, root = 36 + c.root + (c.root < 4 ? 12 : 0), chord = c.tones.map((t) => 48 + c.root + t + (c.root < 5 ? 12 : 0));
    chord.forEach((m, i) => tone(band, bus, { type: 'sawtooth', freq: hz(m), at, dur: c.beats * spb * 0.95, gain: 0.028, attack: 0.05, release: 0.25, cutoff: 1100 + i * 120 }));
    for (let b = 0; b < c.beats; b++) {
      const t = at + b * spb, inBar = (c.beat + b) % bpb;
      const bass = bpb === 3 ? inBar === 0 : cut ? inBar % 2 === 0 : true;
      if (bass) {
        const fifth = bpb === 4 && inBar === 2 && c.beats >= bpb;
        tone(band, bus, { type: 'triangle', freq: hz(root + (fifth ? 7 : 0)), at: t, dur: spb * (cut ? 1.5 : 0.85), gain: 0.34, release: 0.06 });
      }
      const strum = bpb === 3 ? inBar > 0 : cut ? inBar % 2 === 1 : true;
      if (strum) chord.forEach((m, i) => pluck(band, bus, hz(m + 12), t + i * 0.012, 0.055, (i - 1) * 0.35));
      if (!slow) {
        if (bpb === 3 ? inBar === 0 : inBar === 0 || inBar === 2) kit.kick(t);
        if (bpb === 3 ? inBar > 0 : inBar === 1 || inBar === 3) kit.snare(t);
        kit.hat(t);
        if (!cut) kit.hat(t + spb / 2, 0.04);
      } else if (inBar === 0) kit.hat(t, 0.05);
    }
  }
  const lead = (ctx, n, gain) => {
    tone(ctx, ctx.destination, { type: 'triangle', freq: hz(n.midi), at: n.start, dur: n.dur, gain, attack: 0.02 });
    tone(ctx, ctx.destination, { type: 'sine', freq: hz(n.midi + 12), at: n.start, dur: n.dur, gain: gain * 0.4, attack: 0.02 });
  };
  for (const n of [...song.introNotes, ...song.notes]) lead(guide, n, 0.3);
  const [a, b] = await Promise.all([band.startRendering(), guide.startRendering()]);
  return { band: a, guide: b };
}
