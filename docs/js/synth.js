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

// A browser keeps every scheduled note busy for a whole rendering, so a song in one go
// takes ages. In short pieces, each with only its own notes, it takes a moment.
const PIECE = 3; // seconds
async function renderPieces(events, channels, seconds, withKit) {
  const out = new AudioBuffer({ numberOfChannels: channels, length: Math.ceil(seconds * RATE), sampleRate: RATE });
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, pieces = new Map();
  for (const e of events) { const k = Math.floor(e.at / PIECE); if (!pieces.has(k)) pieces.set(k, []); pieces.get(k).push(e); }
  const todo = [...pieces];
  await Promise.all(Array.from({ length: Math.min(3, navigator.hardwareConcurrency || 2) }, async () => {
    while (todo.length) {
      const [k, list] = todo.shift(), from = k * PIECE;
      const ctx = new Off(channels, Math.ceil((Math.max(...list.map((e) => e.end)) - from) * RATE), RATE), kit = withKit && drums(ctx, ctx.destination);
      for (const e of list) e.play(ctx, Math.max(0, e.at - from), kit);
      const got = await ctx.startRendering();
      for (let ch = 0; ch < channels; ch++) {
        const to = out.getChannelData(ch), part = got.getChannelData(ch), at = Math.round(from * RATE), n = Math.min(part.length, to.length - at);
        for (let i = 0; i < n; i++) to[at + i] += part[i];
      }
    }
  }));
  return out;
}

export async function renderSong(song) {
  const { spb, bpb } = song, band = [], guide = [];
  const slow = song.bpm < 100, cut = bpb === 4 && song.bpm > 140;
  const add = (at, lasts, play) => band.push({ at, end: at + lasts, play });

  for (const c of song.chords) {
    const start = c.beat * spb, root = 36 + c.root + (c.root < 4 ? 12 : 0), chord = c.tones.map((t) => 48 + c.root + t + (c.root < 5 ? 12 : 0)), dur = c.beats * spb * 0.95;
    add(start, dur + 0.6, (ctx, at) => chord.forEach((m, i) => tone(ctx, ctx.destination, { type: 'sawtooth', freq: hz(m), at, dur, gain: 0.028, attack: 0.05, release: 0.25, cutoff: 1100 + i * 120 })));
    for (let b = 0; b < c.beats; b++) {
      const t = start + b * spb, inBar = (c.beat + b) % bpb;
      const bass = bpb === 3 ? inBar === 0 : cut ? inBar % 2 === 0 : true;
      if (bass) {
        const fifth = bpb === 4 && inBar === 2 && c.beats >= bpb, len = spb * (cut ? 1.5 : 0.85);
        add(t, len + 0.2, (ctx, at) => tone(ctx, ctx.destination, { type: 'triangle', freq: hz(root + (fifth ? 7 : 0)), at, dur: len, gain: 0.34, release: 0.06 }));
      }
      const strum = bpb === 3 ? inBar > 0 : cut ? inBar % 2 === 1 : true;
      if (strum) add(t, 0.6, (ctx, at) => chord.forEach((m, i) => pluck(ctx, ctx.destination, hz(m + 12), at + i * 0.012, 0.055, (i - 1) * 0.35)));
      if (!slow) {
        add(t, spb / 2 + 0.3, (ctx, at, kit) => {
          if (bpb === 3 ? inBar === 0 : inBar === 0 || inBar === 2) kit.kick(at);
          if (bpb === 3 ? inBar > 0 : inBar === 1 || inBar === 3) kit.snare(at);
          kit.hat(at);
          if (!cut) kit.hat(at + spb / 2, 0.04);
        });
      } else if (inBar === 0) add(t, 0.2, (ctx, at, kit) => kit.hat(at, 0.05));
    }
  }
  for (const n of [...song.introNotes, ...song.notes]) guide.push({ at: n.start, end: n.start + n.dur + 0.2, play: (ctx, at) => {
    tone(ctx, ctx.destination, { type: 'triangle', freq: hz(n.midi), at, dur: n.dur, gain: 0.3, attack: 0.02 });
    tone(ctx, ctx.destination, { type: 'sine', freq: hz(n.midi + 12), at, dur: n.dur, gain: 0.12, attack: 0.02 });
  } });
  const long = song.duration + 0.5;
  return { band: await renderPieces(band, 2, long, true), guide: await renderPieces(guide, 1, long, false) };
}
