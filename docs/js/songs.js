// Built-in songs. Every tune and lyric here is in the public domain.
//
// Notes are written "PITCH/beats" (beats default to 1); "r" is a rest.
// Lyrics: "-" splits a word into syllables, "~" holds the previous syllable
// over one more note. Each part must fill exactly as many beats as its chords.

const SONGS = [
  {
    id: 'auld-lang-syne', title: 'Auld Lang Syne', artist: 'Robert Burns', bpm: 104, bpb: 4, pickup: 1,
    parts: {
      verse: {
        notes: [
          'C4 F4/1.5 F4/.5 F4 A4 G4/1.5 F4/.5 G4',
          'A4 F4/1.5 F4/.5 A4 C5 D5/3',
          'D5 C5/1.5 A4/.5 A4 F4 G4/1.5 F4/.5 G4',
          'A4 F4/1.5 D4/.5 D4 C4 F4/3',
        ],
        chords: 'F C7 F Bb F C7 Bb:2 C7:2 F',
      },
      chorus: {
        notes: [
          'D5 C5/1.5 A4/.5 A4 F4 G4/1.5 F4/.5 G4',
          'D5 C5/1.5 A4/.5 A4 C5 D5/3',
          'D5 C5/1.5 A4/.5 A4 F4 G4/1.5 F4/.5 G4',
          'A4 F4/1.5 D4/.5 D4 C4 F4/3',
        ],
        chords: 'F C7 F Bb F C7 Bb:2 C7:2 F',
      },
    },
    order: [
      ['verse', ['Should auld ac-quain-tance be for-got,', 'and nev-er brought to mind?', 'Should auld ac-quain-tance be for-got,', 'and days of auld lang syne?']],
      ['chorus', ['For auld ~ lang ~ syne, my dear,', 'for auld ~ lang ~ syne,', "we'll take a cup of kind-ness yet,", 'for auld ~ lang ~ syne.']],
      ['chorus', ['For auld ~ lang ~ syne, my dear,', 'for auld ~ lang ~ syne,', "we'll take a cup of kind-ness yet,", 'for auld ~ lang ~ syne.']],
    ],
  },
  {
    id: 'jingle-bells', title: 'Jingle Bells', artist: 'James Lord Pierpont', bpm: 184, bpb: 4, pickup: 0,
    parts: {
      verse: {
        notes: [
          'D4 B4 A4 G4 D4/3', 'D4/.5 D4/.5 D4 B4 A4 G4 E4/4', 'E4 C5 B4 A4 F#4/4', 'D5 D5 C5 A4 B4/4',
          'D4 B4 A4 G4 D4/4', 'D4 B4 A4 G4 E4/3', 'E4 E4 C5 B4 A4 D5 D5 D5', 'D5 E5 D5 C5 A4 G4/4',
        ],
        chords: 'G G G C Am D D7 G G G G C Am D D7 G',
      },
      chorus: {
        notes: [
          'B4 B4 B4/2 B4 B4 B4/2', 'B4 D5 G4/1.5 A4/.5 B4/4',
          'C5 C5 C5/1.5 C5/.5 C5 B4 B4', 'B4/.5 B4/.5 B4 A4 A4 B4 A4/2 D5/2',
          'B4 B4 B4/2 B4 B4 B4/2', 'B4 D5 G4/1.5 A4/.5 B4/4',
          'C5 C5 C5/1.5 C5/.5 C5 B4 B4', 'B4/.5 B4/.5 D5 D5 C5 A4 G4/4',
        ],
        chords: 'G G G G C G A7 D7 G G G G C G D7 G',
      },
    },
    order: [
      ['verse', ['Dash-ing through the snow', 'in a one horse o-pen sleigh,', "o'er the fields we go,", 'laugh-ing all the way.', 'Bells on bob-tail ring,', 'mak-ing spir-its bright,', 'what fun it is to ride and sing', 'a sleigh-ing song to-night!']],
      ['chorus', ['Jin-gle bells, jin-gle bells,', 'jin-gle all the way!', 'Oh what fun it is to ride', 'in a one horse o-pen sleigh, hey!', 'Jin-gle bells, jin-gle bells,', 'jin-gle all the way!', 'Oh what fun it is to ride', 'in a one horse o-pen sleigh!']],
      ['chorus', ['Jin-gle bells, jin-gle bells,', 'jin-gle all the way!', 'Oh what fun it is to ride', 'in a one horse o-pen sleigh, hey!', 'Jin-gle bells, jin-gle bells,', 'jin-gle all the way!', 'Oh what fun it is to ride', 'in a one horse o-pen sleigh!']],
    ],
  },
  {
    id: 'saints', title: 'When the Saints Go Marching In', artist: 'Traditional', bpm: 168, bpb: 4, pickup: 3,
    parts: {
      verse: {
        notes: [
          'C4 E4 F4 G4/4 r C4 E4 F4 G4/4',
          'r C4 E4 F4 G4/2 E4/2 C4/2 E4/2 D4/4',
          'r E4 E4 D4 C4/3 C4 E4/2 G4 G4 F4/2 F4/2',
          'r/2 E4 F4 G4/2 E4/2 C4/2 D4/2 C4/5',
        ],
        chords: 'C C C C C C G7 G7 C C7 F F C G7 C C',
      },
    },
    order: [
      ['verse', ['Oh when the saints go march-ing in,', 'oh when the saints go march-ing in,', 'oh Lord I want to be in that num-ber', 'when the saints go march-ing in.']],
      ['verse', ['Oh when the sun re-fuse to shine,', 'oh when the sun re-fuse to shine,', 'oh Lord I want to be in that num-ber', 'when the sun re-fuse to shine.']],
      ['verse', ['Oh when the saints go march-ing in,', 'oh when the saints go march-ing in,', 'oh Lord I want to be in that num-ber', 'when the saints go march-ing in!']],
    ],
  },
  {
    id: 'drunken-sailor', title: 'Drunken Sailor', artist: 'Sea shanty', bpm: 196, bpb: 4, pickup: 0,
    parts: {
      verse: {
        notes: [
          'A4 A4/.5 A4/.5 A4 A4/.5 A4/.5 A4 D4 F4 A4',
          'G4 G4/.5 G4/.5 G4 G4/.5 G4/.5 G4 C4 E4 G4',
          'A4 A4/.5 A4/.5 A4 A4/.5 A4/.5 A4 B4 C5 D5',
          'C5 A4 G4 E4 D4/2 D4/2',
        ],
        chords: 'Dm Dm C C Dm Dm C Dm',
      },
      chorus: {
        notes: ['A4/2 A4 A4 A4 D4 F4 A4', 'G4/2 G4 G4 G4 C4 E4 G4', 'A4/2 A4 A4 A4 B4 C5 D5', 'C5 A4 G4 E4 D4/2 D4/2'],
        chords: 'Dm Dm C C Dm Dm C Dm',
      },
    },
    order: [
      ['verse', ['What shall we do with the drunk-en sail-or,', 'what shall we do with the drunk-en sail-or,', 'what shall we do with the drunk-en sail-or', 'ear-ly in the morn-ing?']],
      ['chorus', ['Way hay and up she ri-ses,', 'way hay and up she ri-ses,', 'way hay and up she ri-ses', 'ear-ly in the morn-ing!']],
      ['verse', ["Put him in the long boat till he's so-ber,", "put him in the long boat till he's so-ber,", "put him in the long boat till he's so-ber", 'ear-ly in the morn-ing!']],
      ['chorus', ['Way hay and up she ri-ses,', 'way hay and up she ri-ses,', 'way hay and up she ri-ses', 'ear-ly in the morn-ing!']],
      ['verse', ['Shave his bel-ly with a rus-ty ra-zor,', 'shave his bel-ly with a rus-ty ra-zor,', 'shave his bel-ly with a rus-ty ra-zor', 'ear-ly in the morn-ing!']],
      ['chorus', ['Way hay and up she ri-ses,', 'way hay and up she ri-ses,', 'way hay and up she ri-ses', 'ear-ly in the morn-ing!']],
    ],
  },
  {
    id: 'ball-game', title: 'Take Me Out to the Ball Game', artist: 'Norworth & Von Tilzer, 1908', bpm: 168, bpb: 3, pickup: 0,
    parts: {
      chorus: {
        notes: [
          'C4/2 C5 A4 G4 E4 G4/3 D4/3', 'C4/2 C5 A4 G4 E4 G4/6',
          'A4 G#4 A4 E4 F4 G4 A4/2 F4 D4/3', 'A4/2 A4 A4 B4 C5 D5 B4 A4 G4',
          'E4 D4 C4/2 C5 A4 G4 E4 G4/3 D4/2', 'D4 C4/2 D4 E4 F4 G4 A4/3',
          'r A4 B4 C5/3 C5/3 C5 B4 A4 G4', 'F#4 G4 A4/3 B4/3 C5/6',
        ],
        chords: 'C C G7 G7 C C G7 G7 A7 A7 Dm Dm D7 D7 G7 G7 C C G7 G7 C C7 F F F D7 C A7 D7 G7 C C',
      },
    },
    order: [0, 1].map(() => ['chorus', ['Take me out to the ball game,', 'take me out with the crowd.', 'Buy me some pea-nuts and crack-er jack,', "I don't care if I nev-er get back.", 'Let me root, root, root for the home team,', "if they don't win it's a shame,", "for it's one, two, three strikes, you're out", 'at the old ball game!']]),
  },
  {
    id: 'amazing-grace', title: 'Amazing Grace', artist: 'John Newton', bpm: 88, bpb: 3, pickup: 1,
    parts: {
      verse: {
        notes: [
          'D4 G4/2 B4/.5 G4/.5 B4/2 A4 G4/2 E4 D4/2',
          'D4 G4/2 B4/.5 G4/.5 B4/2 A4 D5/5',
          'B4/.5 D5/.5 D5/2 B4/.5 G4/.5 B4/2 A4 G4/2 E4 D4/2',
          'D4 G4/2 B4/.5 G4/.5 B4/2 A4 G4/5',
        ],
        chords: 'G G C G G Em D D7 G G C G Em D7 G G',
      },
    },
    order: [
      ['verse', ['A-maz-ing ~ grace, how sweet the sound', 'that saved a ~ wretch like me.', 'I ~ once was ~ lost, but now am found,', 'was blind, but ~ now I see.']],
      ['verse', ["'Twas grace that ~ taught my heart to fear,", 'and grace my ~ fears re-lieved.', 'How ~ pre-cious ~ did that grace ap-pear', 'the hour I ~ first be-lieved.']],
    ],
  },
  {
    id: 'happy-birthday', title: 'Happy Birthday', artist: 'Traditional', bpm: 112, bpb: 3, pickup: 1,
    parts: {
      verse: {
        notes: ['C4/.75 C4/.25 D4 C4 F4 E4/2', 'C4/.75 C4/.25 D4 C4 G4 F4/2', 'C4/.75 C4/.25 C5 A4 F4 E4 D4', 'Bb4/.75 Bb4/.25 A4 F4 G4 F4/2'],
        chords: 'F C7 C7 F F Bb F:2 C7:1 F',
      },
    },
    order: [0, 1].map(() => ['verse', ['Hap-py birth-day to you,', 'hap-py birth-day to you,', 'hap-py birth-day, dear sing-er,', 'hap-py birth-day to you!']]),
  },
  {
    id: 'twinkle', title: 'Twinkle Twinkle Little Star', artist: 'Jane Taylor', bpm: 108, bpb: 4, pickup: 0,
    parts: {
      verse: {
        notes: ['C4 C4 G4 G4 A4 A4 G4/2', 'F4 F4 E4 E4 D4 D4 C4/2', 'G4 G4 F4 F4 E4 E4 D4/2', 'G4 G4 F4 F4 E4 E4 D4/2', 'C4 C4 G4 G4 A4 A4 G4/2', 'F4 F4 E4 E4 D4 D4 C4/2'],
        chords: 'C F:2 C:2 F:2 C:2 G7:2 C:2 C:2 F:2 C:2 G7:2 C:2 F:2 C:2 G7:2 C F:2 C:2 F:2 C:2 G7:2 C:2',
      },
    },
    order: [
      ['verse', ['Twin-kle, twin-kle, lit-tle star,', 'how I won-der what you are.', 'Up a-bove the world so high,', 'like a dia-mond in the sky.', 'Twin-kle, twin-kle, lit-tle star,', 'how I won-der what you are.']],
      ['verse', ['When the blaz-ing sun is gone,', 'when he noth-ing shines up-on,', 'then you show your lit-tle light,', 'twin-kle, twin-kle, all the night.', 'Twin-kle, twin-kle, lit-tle star,', 'how I won-der what you are.']],
    ],
  },
];

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const semis = (s) => STEP[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
export const midi = (s) => semis(s) + 12 * (Number(s.at(-1)) + 1);

function parseNotes(str) {
  return str.trim().split(/\s+/).map((tok) => {
    const [p, b] = tok.split('/');
    return { midi: p === 'r' ? null : midi(p), beats: b ? Number(b) : 1 };
  });
}

// "Twin-kle star" -> ["Twin", "kle ", "star "]
export function syllables(line) {
  return line.trim().split(/\s+/).flatMap((word) =>
    word === '~' ? ['~'] : word.split('-').map((s, i, a) => (i === a.length - 1 ? s + ' ' : s)));
}

export function parseChords(str, bpb) {
  return str.trim().split(/\s+/).map((tok) => {
    const [name, b] = tok.split(':');
    const m = /^([A-G][#b]?)(m?)(7?)$/.exec(name);
    if (!m) throw new Error(`Bad chord ${name}`);
    const tones = [0, m[2] ? 3 : 4, 7];
    if (m[3]) tones.push(10);
    return { root: semis(m[1]), tones, beats: b ? Number(b) : bpb };
  });
}

// Turns a song definition into a flat timeline in seconds.
export function buildSong(def) {
  const spb = 60 / def.bpm, notes = [], lines = [], chords = [];
  const introBeats = 4 * def.bpb;
  let beat = introBeats - def.pickup;
  let chordBeat = introBeats;
  for (const [name, lyrics] of def.order) {
    const part = def.parts[name];
    if (lyrics.length !== part.notes.length) throw new Error(`${def.id}/${name}: line count`);
    const from = beat;
    part.notes.forEach((src, i) => {
      const syl = syllables(lyrics[i]);
      const line = { notes: [] };
      for (const n of parseNotes(src)) {
        if (n.midi !== null) {
          const text = syl.shift();
          if (text === undefined) throw new Error(`${def.id}: too few syllables in "${lyrics[i]}"`);
          const note = { start: beat * spb, dur: n.beats * spb * 0.94, midi: n.midi, text, kind: 'note', golden: false, line: lines.length };
          line.notes.push(note);
          notes.push(note);
        }
        beat += n.beats;
      }
      if (syl.length) throw new Error(`${def.id}: too many syllables in "${lyrics[i]}"`);
      // The longest note of every second line is worth double.
      if (lines.length % 2) line.notes.reduce((a, b) => (b.dur > a.dur ? b : a)).golden = true;
      lines.push(line);
    });
    const cs = parseChords(part.chords, def.bpb);
    const total = cs.reduce((s, c) => s + c.beats, 0);
    if (Math.abs(total - (beat - from)) > 1e-6) throw new Error(`${def.id}/${name}: ${beat - from} beats of tune over ${total} of chords`);
    for (const c of cs) { chords.push({ ...c, beat: chordBeat }); chordBeat += c.beats; }
  }
  // The intro is the end of the song: it sets the key, and gives the phones
  // a few seconds of music without singing to measure how loud the TV is.
  const endBeat = chordBeat;
  const intro = chords.filter((c) => c.beat >= endBeat - introBeats).map((c) => ({ ...c, beat: c.beat - endBeat + introBeats }));
  const firstNote = notes[0].start;
  const introNotes = notes
    .map((n) => ({ ...n, start: n.start - (endBeat - introBeats) * spb }))
    .filter((n) => n.start >= 0 && n.start < firstNote - 0.05)
    .map((n) => ({ ...n, dur: Math.min(n.dur, firstNote - n.start - 0.05) }));
  return {
    id: def.id, title: def.title, artist: def.artist, bpm: def.bpm, bpb: def.bpb, builtin: true,
    notes, lines: finishLines(lines), chords: [...intro, ...chords], introNotes, endBeat, spb,
    duration: (endBeat + def.bpb) * spb,
  };
}

export function finishLines(lines) {
  return lines.filter((l) => l.notes.length).map((l) => ({
    ...l,
    start: l.notes[0].start,
    end: Math.max(...l.notes.map((n) => n.start + n.dur)),
  }));
}

export const builtinSongs = () => SONGS.map(buildSong);
