import test from 'node:test';
import assert from 'node:assert/strict';
import { builtinSongs, midi, syllables } from '../docs/js/songs.js';
import { Scorer } from '../docs/js/scoring.js';
import { detectPitch, hzToMidi, delayFromTrace } from '../docs/js/mic.js';
import { parseUltraStar } from '../docs/js/ultrastar.js';

const sing = (song, level, pitchOf, step = 0.03) => {
  const s = new Scorer(song, level);
  for (let t = 0; t < song.lines.at(-1).end + 1; t += step) {
    const n = song.notes.find((x) => t >= x.start && t < x.start + x.dur);
    s.frame(t, pitchOf(n, t));
  }
  s.closeLines(Infinity);
  return s.score;
};

test('every built-in song has matching syllables, notes and chords', () => {
  const songs = builtinSongs(); // throws on a mismatch
  assert.equal(songs.length, 8);
  for (const s of songs) {
    for (let i = 1; i < s.notes.length; i++) assert.ok(s.notes[i].start >= s.notes[i - 1].start + s.notes[i - 1].dur - 1e-6, s.id);
    assert.ok(s.duration > 25 && s.duration < 120, `${s.id} ${s.duration}`);
    for (const n of s.introNotes) assert.ok(n.dur > 0);
    console.log(`  ${s.title}: ${Math.round(s.duration)} s, ${s.lines.length} lines`);
  }
});
test('note names and syllables', () => {
  assert.equal(midi('A4'), 69); assert.equal(midi('Bb4'), 70); assert.equal(midi('F#4'), 66);
  assert.deepEqual(syllables('Twin-kle ~ star'), ['Twin', 'kle ', '~', 'star ']);
});
test('perfect singing scores 10,000, silence 0, any octave counts', () => {
  for (const song of builtinSongs()) {
    assert.ok(sing(song, 'hard', (n) => n?.midi ?? null) >= 9900, song.id);
    assert.ok(sing(song, 'hard', (n) => (n ? n.midi - 12 : null)) >= 9900);
    assert.equal(sing(song, 'easy', () => null), 0);
  }
});
test('difficulty matters, and droning one note does badly', () => {
  const song = builtinSongs()[0], off = (n) => (n ? n.midi + 1 : null);
  assert.ok(sing(song, 'easy', off) > 9900);
  assert.equal(sing(song, 'hard', off), 0);
  for (const s of builtinSongs()) assert.ok(sing(s, 'medium', () => 62) < 5000, s.id);
});
test('pitch detection is within 0.2 semitones on voice-like sound', () => {
  for (const rate of [44100, 48000]) for (const hz of [90, 131, 220, 330, 523, 880]) {
    const b = Float32Array.from({ length: 2048 }, (_, i) => {
      let v = 0;
      for (let h = 1; h < 8; h++) v += Math.sin((2 * Math.PI * hz * h * i) / rate + h) / h;
      return v * 0.1 + (Math.random() - 0.5) * 0.03;
    });
    const got = detectPitch(b, rate);
    assert.ok(got && Math.abs(hzToMidi(got) - hzToMidi(hz)) < 0.2, `${hz} at ${rate}: ${got}`);
  }
  assert.equal(detectPitch(Float32Array.from({ length: 2048 }, () => Math.random() - 0.5), 48000), null);
});
test('sound delay is measured from the beeps, and refused when there are none', () => {
  const times = [1000, 1850, 2700, 3550, 4400, 5250], trace = [];
  for (let t = 900; t < 6000; t += 8) trace.push([t, times.some((x) => t >= x + 180 && t < x + 270) ? 0.05 : 0.0005 * Math.random()]);
  const d = delayFromTrace(trace, times);
  assert.ok(d >= 180 && d < 195, String(d));
  assert.equal(delayFromTrace(trace.map(([t]) => [t, Math.random() * 1e-3]), times), null);
});
test('UltraStar files', () => {
  const s = parseUltraStar('#TITLE:Test\n#ARTIST:Me\n#MP3:a.mp3\n#BPM:240,0\n#GAP:1000\n: 0 4 0 Hel\n* 4 4 2 lo\n- 10\nR 16 4 0  you\nF 20 4 0  oh\nE\n');
  assert.equal(s.lines.length, 2);
  assert.equal(s.notes[0].start, 1); assert.equal(s.notes[0].midi, 60);
  assert.equal(s.notes[1].start, 1.25); assert.equal(s.notes[1].golden, true);
  assert.equal(s.notes[2].kind, 'rap'); assert.equal(s.notes[2].text, ' you');
  assert.throws(() => parseUltraStar('hello'));
});
