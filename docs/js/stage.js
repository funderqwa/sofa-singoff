// The singers' lanes, drawn over the video. One lyric line is one page: empty bars
// show the notes, and fill up in the singer's colour as they are sung.
import { star } from './scenes.js';
const CREAM = '#fff1d6', GOLD = '#ffc83d';

function fit(cv, wide) {
  const dpr = Math.min(devicePixelRatio || 1, 2, wide / cv.clientWidth), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  return [c, W, H];
}
function pill(c, x, y, w, h, fill, stroke, lw = 2) {
  c.beginPath(); c.roundRect(x, y, Math.max(w, 2), h, Math.min(h, Math.max(w, 2)) / 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function sung(c, x, y, w, h, color) {
  pill(c, x, y, w, h, color);
  pill(c, x + h * 0.25, y + h * 0.16, w - h * 0.5, h * 0.24, 'rgba(255,255,255,.5)');
}
function header(c, e, x, y, w, size, { best, many, t }) {
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = e.p.color;
  c.font = `800 ${size}px Figtree, sans-serif`; c.fillText(e.p.name, x + 20, y);
  const nw = c.measureText(e.p.name).width;
  if (e.rating) { c.fillStyle = CREAM; c.font = `600 ${size * 0.68}px Figtree, sans-serif`; if (w > 520) c.fillText(e.rating, x + 32 + nw, y + 1); }
  c.textAlign = 'right'; c.font = `${size * 1.25}px Shrikhand, serif`; c.fillStyle = CREAM;
  const s = Math.round(e.shown).toLocaleString(); c.fillText(s, x + w - 20, y);
  if (many && best > 0 && e.score === best) star(c, x + w - 36 - c.measureText(s).width - size * 0.3, y - 2, size * 0.52, GOLD, Math.sin(t * 2) * 0.2);
}
function message(c, e, x, y, size, t) {
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (!e.p.mic && (e.p.away || !e.p.conn?.open)) { c.font = `700 ${size * 0.6}px Figtree, sans-serif`; c.fillStyle = CREAM; c.fillText('Phone disconnected', x, y); return; }
  const age = e.pop ? t - e.pop.at : 9;
  if (age < 0 || age > 1.7) return;
  const grow = age < 0.14 ? 0.7 + (age / 0.14) * 0.4 : age < 0.24 ? 1.1 - (age - 0.14) : 1;
  c.globalAlpha = age < 1.3 ? 1 : (1.7 - age) / 0.4;
  c.font = `${size * grow}px Shrikhand, serif`; c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = '#2a0810';
  c.strokeText(e.pop.word, x, y); c.fillStyle = e.pop.acc >= 0.7 ? GOLD : CREAM; c.fillText(e.pop.word, x, y);
  if (e.pop.acc >= 0.9) for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28, r = size * (1 + age * 2.2); star(c, x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 0.7, size * 0.16, GOLD, age * 4); }
  c.globalAlpha = 1;
}

// t: song time. game.line: the lyric line on screen.
export function drawStage(cv, game, t, wide = 1920) {
  const [c, W, H] = fit(cv, wide), list = [...game.entries.values()], line = game.song.lines[game.line];
  if (!line) return;
  const cols = list.length > 4 && W > 700 ? 2 : 1, rows = Math.ceil(list.length / cols), w = W / cols;
  const h = Math.min(H / rows, H * (game.player ? 1 : 0.44)); // up to two singers leave the middle of the video clear
  const best = Math.max(...list.map((e) => e.score)), notes = line.notes, tuned = notes.filter((n) => n.kind === 'note').map((n) => n.midi);
  let lo = Math.min(...tuned), hi = Math.max(...tuned);
  if (!tuned.length) { lo = 60; hi = 67; }
  const spare = Math.max(0, 11 - (hi - lo)) / 2; lo -= 1 + spare; hi += 1 + spare;

  list.forEach((e, i) => {
    const row = Math.floor(i / cols), x0 = (i % cols) * w, y0 = rows === 1 ? H - h : rows === 2 ? row * (H - h) : row * h;
    const head = Math.max(26, Math.min(56, h * 0.2)), top = y0 + head, body = h - head - 8, pad = Math.max(24, w * 0.05);
    const bar = Math.max(8, Math.min(34, (body / (hi - lo)) * 1.75)), len = line.end - line.start;
    const y = (m) => top + (1 - (Math.max(lo, Math.min(hi, m)) - lo) / (hi - lo)) * (body - bar), x = (s) => x0 + pad + ((s - line.start) / len) * (w - pad * 2);
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    c.fillStyle = 'rgba(30,5,14,.58)'; c.fillRect(x0, y0, w, h - 3);
    c.fillStyle = 'rgba(255,241,214,.16)'; for (let k = 0; k < 5; k++) c.fillRect(x0, top + (body * (k + 0.5)) / 5, w, 1.5);
    c.fillStyle = e.p.color; c.fillRect(x0, y0, 7, h - 3);
    const at = (n) => (n.kind === 'note' ? y(n.midi) : y((lo + hi) / 2));
    for (const n of notes) {
      const nx = x(n.start), nw = Math.max(5, x(n.start + n.dur) - nx - 3);
      pill(c, nx, at(n), nw, bar, n.kind === 'free' ? 'rgba(255,241,214,.12)' : n.golden ? 'rgba(255,200,61,.38)' : 'rgba(255,241,214,.3)', n.golden ? GOLD : 'rgba(255,241,214,.75)');
    }
    // What was sung off the note, on the row where it landed
    c.globalAlpha = 0.6; for (const m of e.miss) if (m.b > line.start - 0.2 && m.a < line.end + 0.2) pill(c, x(m.a), y(m.m) + bar * 0.2, x(m.b) - x(m.a), bar * 0.6, e.p.color); c.globalAlpha = 1;
    for (const f of e.fills) {
      if (f.note.line !== game.line) continue;
      const a = Math.max(f.a, f.note.start), b = Math.min(f.b, f.note.start + f.note.dur - 0.01); if (b <= a) continue;
      sung(c, x(a), at(f.note), Math.max(4, x(b) - x(a) - 3), bar, e.p.color);
      if (f.note.golden) for (let k = 0; k < 6; k++) { const q = (t * 1.4 + k * 0.37) % 1; star(c, x(a) + (((k * 0.618) % 1) * (x(b) - x(a))), at(f.note) + bar / 2 + Math.sin(k * 5) * bar * (0.5 + q), bar * 0.42 * Math.sin(q * Math.PI), '#fff7d6', q * 2); }
    }
    if (t > line.start - 0.4 && t < line.end + 0.25) { const px = x(t); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(px - 1.5, top - 4, 3, body + 8); c.beginPath(); c.moveTo(px - 8, top - 8); c.lineTo(px + 8, top - 8); c.lineTo(px, top + 3); c.fill(); }
    header(c, e, x0, y0 + head * 0.52, w, head * 0.56, { best, many: list.length > 1, t });
    message(c, e, x0 + w / 2, top + body / 2, Math.min(62, h * 0.24), t);
    c.restore();
  });
}

// YouTube videos without notes: bars appear where each singer sings, solid when in tune.
export function drawVoices(cv, game, t, wide = 1920) {
  const [c, W, H] = fit(cv, wide), list = [...game.entries.values()], rows = list.length > 4 ? 2 : 1, cols = Math.ceil(list.length / rows);
  const w = W / cols, h = H / rows, best = Math.max(...list.map((e) => e.score)), secs = 6;
  list.forEach((e, i) => {
    const x0 = (i % cols) * w, y0 = Math.floor(i / cols) * h, head = Math.max(26, Math.min(48, h * 0.28)), size = Math.min(head * 0.58, w / 14);
    const top = y0 + head, body = h - head - 6, last = e.trail.at(-1), bar = Math.max(6, Math.min(20, body / 9));
    if (last) e.mid = e.mid === undefined ? last[1] : e.mid + (last[1] - e.mid) * 0.04;
    const mid = e.mid ?? 60, y = (m) => top + (body - bar) / 2 - (Math.max(-9, Math.min(9, m - mid)) / 18) * (body - bar), k = (w - 30) / secs, x = (s) => x0 + w - 14 - (t - s) * k;
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    c.fillStyle = i % 2 ? '#350b16' : '#3f0e1b'; c.fillRect(x0, y0, w, h);
    c.fillStyle = 'rgba(255,241,214,.12)'; for (let q = 0; q < 5; q++) c.fillRect(x0, top + (body * (q + 0.5)) / 5, w, 1.5);
    // Join frames on the same note into one bar
    let run = null; const flush = () => { if (run && run.b - run.a > 0.04) { if (run.good) sung(c, x(run.a), y(run.m), (run.b - run.a) * k - 2, bar, e.p.color); else { c.globalAlpha = 0.5; pill(c, x(run.a), y(run.m) + bar * 0.25, (run.b - run.a) * k, bar * 0.5, CREAM); c.globalAlpha = 1; } } run = null; };
    for (const [s, m, dt, q] of e.trail) { const good = q > 0.45, r = Math.round(m); if (run && run.m === r && run.good === good && s - dt - run.b < 0.05) run.b = s; else { flush(); run = { a: s - dt, b: s, m: r, good }; } }
    flush();
    c.fillStyle = e.p.color; c.fillRect(x0, y0, 7, h);
    header(c, e, x0, y0 + head * 0.55, w, size, { best, many: list.length > 1, t });
    message(c, e, x0 + w / 2, top + body / 2, Math.min(48, h * 0.26), t);
    c.restore();
  });
}
