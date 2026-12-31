// Scoring: up to 9,000 points for hitting notes, 1,000 for finishing lines well.
// Octaves don't matter, so high and low voices compete fairly.

export const LEVELS = { easy: 2.2, medium: 1.3, hard: 0.7 }; // tolerance in semitones
const FULL = 0.75; // hold this much of a note to get all of it: nobody starts exactly on time

export const wrap = (d) => d - 12 * Math.round(d / 12);

export class Scorer {
  constructor(song, level = 'easy') {
    this.tol = LEVELS[level] ?? LEVELS.easy;
    this.lines = song.lines;
    this.notes = song.lines.flatMap((l) => l.notes);
    this.hit = new Float64Array(this.notes.length);
    this.scored = this.notes.map((n) => n.kind !== 'free');
    this.weight = this.notes.map((n, i) => (this.scored[i] ? n.dur * (n.golden ? 2 : 1) : 0));
    this.max = this.weight.reduce((a, b) => a + b, 0) || 1;
    this.lineIdx = [];
    let i = 0;
    for (const l of this.lines) { this.lineIdx.push([i, i + l.notes.length]); i += l.notes.length; }
    this.cursor = 0;
    this.last = -Infinity;
    this.points = 0;
    this.bonus = 0;
    this.closed = 0;
    this.ratings = [];
  }

  credit(i) {
    return Math.min(1, this.hit[i] / (this.notes[i].dur * FULL));
  }

  // t: song time in seconds. pitch: MIDI number, or null for silence.
  // Returns what to draw: {note, pitch, hit} or null.
  frame(t, pitch) {
    if (!(t > this.last)) return null;
    const dt = Math.min(t - this.last, 0.08);
    this.last = t;
    while (this.cursor < this.notes.length && this.notes[this.cursor].start + this.notes[this.cursor].dur < t) this.cursor++;
    const n = this.notes[this.cursor];
    if (pitch === null || !Number.isFinite(pitch)) return null;
    const near = n && n.start - t < 0.6 ? n : this.notes[Math.max(0, this.cursor - 1)];
    if (!near) return null;
    const diff = wrap(pitch - near.midi);
    const inside = n && t >= n.start;
    if (!inside || !this.scored[this.cursor]) return { note: near, pitch: near.midi + diff, hit: false, dt };
    const hit = n.kind === 'rap' || Math.abs(diff) <= this.tol;
    if (hit) {
      const before = this.credit(this.cursor);
      this.hit[this.cursor] += dt;
      this.points += (this.credit(this.cursor) - before) * this.weight[this.cursor];
    }
    return { note: n, pitch: hit ? n.midi : n.midi + diff, hit, dt };
  }

  // Closes every line that ended before t and returns their accuracies.
  closeLines(t) {
    const out = [];
    while (this.closed < this.lines.length && this.lines[this.closed].end < t) {
      const [a, b] = this.lineIdx[this.closed];
      let got = 0, all = 0;
      for (let i = a; i < b; i++) { got += this.credit(i) * this.weight[i]; all += this.weight[i]; }
      if (all > 0) {
        const acc = got / all;
        this.bonus += Math.max(0, Math.min(1, (acc - 0.4) / 0.5));
        this.ratings.push(acc);
        out.push({ line: this.closed, acc, word: word(acc) });
      }
      this.closed++;
    }
    return out;
  }

  get average() { return this.ratings.length ? this.ratings.reduce((a, b) => a + b, 0) / this.ratings.length : null; }

  get score() {
    const lines = this.lineIdx.filter(([a, b]) => this.weight.slice(a, b).some((w) => w > 0)).length || 1;
    return Math.round((9000 * this.points) / this.max + (1000 * this.bonus) / lines);
  }
}

export const word = (acc) => (acc >= 0.9 ? 'Perfect!' : acc >= 0.7 ? 'Great' : acc >= 0.45 ? 'Good' : acc >= 0.2 ? 'Okay' : 'Missed');

export const title = (s) =>
  s >= 9000 ? 'Superstar' : s >= 7500 ? 'Headliner' : s >= 6000 ? 'Lead singer' : s >= 4000 ? 'Backing vocals' : s >= 2000 ? 'Shower singer' : 'Tone deaf';

// For YouTube videos the tune isn't known, so this rewards what can be heard:
// notes that are held steady and in tune, that move, and singing enough of the song.
const TUNING = { easy: [0.16, 0.42], medium: [0.12, 0.34], hard: [0.07, 0.25] }; // semitones off: full marks, no marks

export class VoiceScorer {
  constructor(level = 'easy') {
    [this.full, this.zero] = TUNING[level] ?? TUNING.easy;
    this.last = -Infinity;
    this.recent = [];
    this.voiced = this.good = this.held = 0;
    this.note = null;
    this.cos = this.sin = this.n = 0;
    this.mark = { t: 0, voiced: 0, good: 0 };
  }

  frame(t, pitch) {
    if (!(t > this.last)) return null;
    const dt = Math.min(t - this.last, 0.08);
    this.last = t;
    this.recent = this.recent.filter((x) => x[0] > t - 0.24);
    if (pitch === null || !Number.isFinite(pitch)) return null;
    this.recent.push([t, pitch]);
    this.voiced += dt;
    const p = this.recent.map((x) => x[1]).sort((a, b) => a - b);
    if (p.length < 5 || p.at(-2) - p[1] > 1.1) return { pitch, q: 0, dt }; // sliding or talking
    const mid = p[p.length >> 1];
    // Old recordings are often a little sharp or flat: learn the singer's own tuning.
    const a = 2 * Math.PI * mid;
    this.cos = this.cos * 0.998 + Math.cos(a); this.sin = this.sin * 0.998 + Math.sin(a); this.n = this.n * 0.998 + 1;
    const sure = Math.hypot(this.cos, this.sin) / this.n;
    const shift = this.n > 80 && sure > 0.45 ? Math.atan2(this.sin, this.cos) / (2 * Math.PI) : 0;
    const off = Math.abs(mid - shift - Math.round(mid - shift));
    let q = Math.max(0, Math.min(1, (this.zero - off) / (this.zero - this.full)));
    // Humming one note all night doesn't win.
    if (this.note === null || Math.abs(mid - this.note) > 0.7) { this.note = mid; this.held = 0; }
    this.held += dt;
    if (this.held > 4) q *= 0.1;
    this.good += q * dt;
    return { pitch, q, dt };
  }

  // Accuracy since the last check, or null if there was too little singing to judge.
  check(t, every = 8) {
    if (t - this.mark.t < every) return null;
    const v = this.voiced - this.mark.voiced, g = this.good - this.mark.good;
    this.mark = { t, voiced: this.voiced, good: this.good };
    return v < 1.5 ? null : { acc: g / v, word: word(g / v) };
  }

  get accuracy() { return this.voiced ? this.good / this.voiced : 0; }

  // length: seconds of song. longest: most seconds sung by anyone, so skipping lines costs points.
  score(length, longest = this.voiced) {
    const target = Math.max(3, 0.25 * length, longest) * 0.92;
    return Math.round(10000 * Math.min(1, this.good / target));
  }
}
