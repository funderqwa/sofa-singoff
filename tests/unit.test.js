import test from 'node:test';
import assert from 'node:assert/strict';
import { builtinSongs, midi, syllables } from '../docs/js/songs.js';
import { Scorer, VoiceScorer } from '../docs/js/scoring.js';
import { stamped } from '../tools/stamp.js';
import { parsePlaylist, parseYouTube } from '../docs/js/youtube.js';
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

test('YouTube links', () => {
  for (const l of ['https://www.youtube.com/watch?v=M7lc1UVf-VE&t=5', 'youtu.be/M7lc1UVf-VE?si=x', 'https://m.youtube.com/watch?app=x&v=M7lc1UVf-VE', 'https://music.youtube.com/watch?v=M7lc1UVf-VE', 'https://youtube.com/shorts/M7lc1UVf-VE']) assert.equal(parseYouTube(l), 'M7lc1UVf-VE', l);
  for (const l of ['', 'hello', 'https://evil.example/watch?v=M7lc1UVf-VE', 'https://youtube.com/', 'https://youtu.be/<script>', 'javascript:alert(1)']) assert.equal(parseYouTube(l), null, l);
});
test('scoring without a known tune: singing beats sloppy singing, talking, droning and silence', () => {
  const tune = [60, 62, 64, 65, 67, 65, 64, 62], D = 120;
  const run = (level, f) => { const s = new VoiceScorer(level); for (let t = 0; t < D; t += 0.03) s.frame(t, t % 10 < 5 ? f(t, tune[Math.floor(t / 0.6) % 8]) : null); return s; };
  const wobble = (t) => 0.3 * Math.sin(t * 36), rand = (k) => ((Math.sin(k * 91.7) * 43758.5) % 1 + 1) % 1 - 0.5;
  const good = run('easy', (t, n) => n + wobble(t)), sharp = run('easy', (t, n) => n + 0.4 + wobble(t));
  const sloppy = run('easy', (t, n) => n + rand(Math.floor(t / 0.6))), talk = run('easy', (t) => 55 + 5 * Math.sin(t * 9)), drone = run('easy', () => 60), half = run('easy', (t, n) => (t < 60 ? n : null));
  const out = Object.fromEntries(Object.entries({ good, sharp, sloppy, talk, drone, half }).map(([k, s]) => [k, s.score(D, good.voiced)]));
  console.log(' ', JSON.stringify(out));
  assert.ok(out.good > 8000 && out.sharp > 7000);
  assert.ok(out.sloppy < out.good * 0.75 && out.talk < 1500 && out.drone < 2000 && out.half < out.good * 0.6);
  assert.equal(new VoiceScorer().score(D, 60), 0);
  assert.ok(run('hard', (t, n) => n + rand(Math.floor(t / 0.6))).score(D) < out.sloppy);
});

test('YouTube playlist links', () => {
  const id = 'PLgZRnMuRhwLSo6SNfyAaKLG7iyngSORN5';
  for (const l of [`https://www.youtube.com/playlist?list=${id}`, `youtube.com/playlist?list=${id}&si=x`, `https://youtu.be/M7lc1UVf-VE?list=${id}`, `https://music.youtube.com/playlist?list=${id}`]) assert.equal(parsePlaylist(l), id, l);
  for (const l of ['', `https://evil.example/playlist?list=${id}`, `https://notyoutube.com/playlist?list=${id}`, 'https://youtube.com/playlist?list=<b>', 'https://youtu.be/M7lc1UVf-VE']) assert.equal(parsePlaylist(l), null, l);
});

test('files are stamped with the current version (npm run stamp)', () => {
  for (const { url, now, next } of stamped()) { assert.equal(now, next, url.pathname); assert.match(now, /js\/mic\.js\?v=\w{10}/); }
});

test('sound delay, from HDMI to casting', () => {
  const times = [0, 700, 1700, 2300, 3500, 4400].map((x) => x + 1000);
  for (const d of [30, 190, 640, 900, 1700, 2400, 3900]) {
    const trace = [];
    for (let t = 0; t < 10500; t += 8) trace.push([t, times.some((x) => t >= x + d && t < x + d + 90) ? 0.01 + Math.random() * 0.004 : Math.random() * 3e-4]);
    const got = delayFromTrace(trace, times);
    assert.ok(got !== null && Math.abs(got - d) < 12, `${d}: ${got}`);
  }
});
