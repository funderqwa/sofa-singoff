// Reads UltraStar songs (.txt with notes and lyrics + an audio file) from this
// computer, and keeps them in this browser. Nothing is uploaded. A music video can
// come along as a file, or as a YouTube link in the .txt (#VIDEO:v=... or #VIDEOURL).
import { finishLines } from './songs.js';
import { parseYouTube } from './youtube.js';

export function parseUltraStar(text) {
  const head = {}, lines = [];
  let line = { notes: [] }, relBase = 0, voice = 1;
  const push = () => { if (line.notes.length) lines.push(line); line = { notes: [] }; };
  const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  for (const row of rows) {
    const h = /^#([^:]+):(.*)$/.exec(row);
    if (h) head[h[1].trim().toUpperCase()] = h[2].trim();
  }
  const num = (s) => Number(String(s ?? '').replace(',', '.'));
  const bpm = num(head.BPM);
  if (!head.TITLE || !(bpm > 0)) throw new Error('Not an UltraStar song file (no title or tempo).');
  const beat = 60 / (bpm * 4), gap = (num(head.GAP) || 0) / 1000;
  const relative = /^yes$/i.test(head.RELATIVE || '');
  for (const row of rows) {
    if (/^E\s*$/.test(row)) break;
    const p = /^P\s*([123])/.exec(row);
    if (p) { push(); voice = Number(p[1]); relBase = 0; continue; }
    if (voice === 2) continue; // duets: everyone sings the first voice
    const n = /^([:*FRG])\s*(-?\d+)\s+(\d+)\s+(-?\d+)(?: (.*))?$/.exec(row);
    if (n) {
      const len = Number(n[3]);
      if (!len) continue;
      line.notes.push({
        start: gap + (relBase + Number(n[2])) * beat, dur: len * beat, midi: 60 + Number(n[4]), text: n[5] ?? '',
        kind: n[1] === 'F' ? 'free' : n[1] === 'R' || n[1] === 'G' ? 'rap' : 'note', golden: n[1] === '*' || n[1] === 'G',
      });
      continue;
    }
    const b = /^-\s*(-?\d+)(?:\s+(-?\d+))?/.exec(row);
    if (b) { push(); if (relative) relBase += Number(b[2] ?? b[1]); }
  }
  push();
  if (!lines.length) throw new Error('No notes found in the file.');
  lines.sort((a, b) => a.notes[0].start - b.notes[0].start);
  const done = finishLines(lines);
  done.forEach((l, i) => l.notes.forEach((x) => { x.line = i; }));
  return {
    title: head.TITLE, artist: head.ARTIST || 'Unknown artist', audioName: head.AUDIO || head.MP3 || '', videoName: head.VIDEO || '', videoGap: num(head.VIDEOGAP) || 0, link: findLink(head), spb: beat * 4,
    lines: done, notes: done.flatMap((l) => l.notes), builtin: false,
  };
}

function findLink(head) {
  for (const k of ['AUDIOURL', 'VIDEOURL', 'YOUTUBE']) { const id = head[k] && parseYouTube(head[k]); if (id) return id; }
  const tag = head.VIDEO || '', m = /(?:^|,)\s*a=([\w-]{11})(?:,|$)/.exec(tag) || /(?:^|,)\s*v=([\w-]{11})(?:,|$)/.exec(tag);
  return m ? m[1] : null;
}

const decode = (buf) => {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
};
const base = (s) => s.split(/[\\/]/).pop().toLowerCase();
const stem = (s) => base(s).replace(/\.[^.]+$/, '');

// Pairs each .txt with its audio. Returns {songs, problems}.
export async function readFiles(files) {
  const all = [...files], audio = all.filter((f) => /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.name));
  const video = all.filter((f) => /\.(mp4|m4v|webm|mov)$/i.test(f.name));
  const songs = [], problems = [];
  const dir = (f) => (f.webkitRelativePath || '').replace(/[^/]*$/, '');
  for (const f of all.filter((x) => /\.txt$/i.test(x.name))) {
    try {
      const text = decode(await f.arrayBuffer()), song = parseUltraStar(text);
      const near = audio.filter((a) => dir(a) === dir(f)), pool = near.length ? near : audio;
      const films = video.filter((v) => dir(v) === dir(f)), film = films.find((v) => base(v.name) === base(song.videoName) || base(v.name) === base(song.audioName)) || films.find((v) => stem(v.name) === stem(f.name)) || (films.length === 1 ? films[0] : null);
      const match = pool.find((a) => base(a.name) === base(song.audioName)) || pool.find((a) => stem(a.name) === stem(f.name)) || (pool.length === 1 ? pool[0] : null) || film; // a video file has its own sound
      if (!match && !song.link) { problems.push(`${song.title}: audio file "${song.audioName || 'unknown'}" was not selected.`); continue; }
      songs.push({ id: `us-${song.artist}-${song.title}`.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 120), ...song, text, audio: match || null, video: film || null, yt: match ? null : song.link });
    } catch (e) { problems.push(`${f.name}: ${e.message}`); }
  }
  if (!songs.length && !problems.length) problems.push('Choose a song\'s .txt file and its audio file together.');
  return { songs, problems };
}

const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('sofa-singoff', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => {
    const tx = db.transaction('songs', mode), q = fn(tx.objectStore('songs'));
    tx.oncomplete = () => ok(q?.result);
    tx.onerror = tx.onabort = () => no(tx.error);
  });
};
export const saveSong = (s) => run('readwrite', (st) => st.put({ id: s.id, text: s.text, audio: s.audio, video: s.video }));
export const deleteSong = (id) => run('readwrite', (st) => st.delete(id));
export async function loadSaved() {
  const rows = (await run('readonly', (st) => st.getAll())) || [];
  return rows.flatMap((r) => { try { const s = parseUltraStar(r.text); return [{ ...s, ...r, yt: r.audio ? null : s.link }]; } catch { return []; } });
}
