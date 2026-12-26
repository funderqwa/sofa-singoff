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

  get score() {
    const lines = this.lineIdx.filter(([a, b]) => this.weight.slice(a, b).some((w) => w > 0)).length || 1;
    return Math.round((9000 * this.points) / this.max + (1000 * this.bonus) / lines);
  }
}

export const word = (acc) => (acc >= 0.9 ? 'Perfect!' : acc >= 0.7 ? 'Great' : acc >= 0.45 ? 'Good' : acc >= 0.2 ? 'Okay' : 'Missed');

export const title = (s) =>
  s >= 9000 ? 'Superstar' : s >= 7500 ? 'Headliner' : s >= 6000 ? 'Lead singer' : s >= 4000 ? 'Backing vocals' : s >= 2000 ? 'Shower singer' : 'Tone deaf';
