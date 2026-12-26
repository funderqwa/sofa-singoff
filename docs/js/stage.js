// Draws one lane per singer: the tune scrolls right to left past the "now" line.
const AHEAD = 4, BEHIND = 1.8; // seconds visible either side of "now"
const CREAM = '#fff1d6';

function round(c, x, y, w, h) {
  c.beginPath();
  c.roundRect(x, y, Math.max(w, 1), h, Math.min(h, Math.max(w, 1)) / 2);
  c.fill();
}

export function drawStage(cv, game, t) {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#2a0810';
  c.fillRect(0, 0, W, H);

  const list = [...game.entries.values()], cols = list.length > 4 && W > 700 ? 2 : 1, rows = Math.ceil(list.length / cols);
  const lw = W / cols, lh = H / rows, best = Math.max(...list.map((e) => e.scorer.score));
  if (!game.range) {
    const m = game.song.notes.filter((n) => n.kind === 'note').map((n) => n.midi);
    game.range = m.length ? [Math.min(...m) - 3, Math.max(...m) + 3] : [57, 75];
  }
  const [lo, hi] = game.range;

  list.forEach((e, i) => {
    const x0 = (i % cols) * lw, y0 = Math.floor(i / cols) * lh, color = e.p.color;
    const head = Math.max(26, Math.min(54, lh * 0.2)), top = y0 + head, h = lh - head - 10;
    const bar = Math.max(7, Math.min(30, (h / (hi - lo)) * 1.7));
    const y = (m) => top + bar / 2 + (1 - (Math.max(lo, Math.min(hi, m)) - lo) / (hi - lo)) * (h - bar);
    const nowX = x0 + lw * 0.27, scale = (lw * 0.73) / AHEAD, x = (s) => nowX + (s - t) * scale;
    const fade = scale * BEHIND;

    c.save();
    c.beginPath();
    c.rect(x0, y0, lw, lh);
    c.clip();
    c.fillStyle = i % 2 ? '#350b16' : '#3f0e1b';
    c.fillRect(x0, y0, lw, lh);
    c.fillStyle = '#fff1d614';
    for (let k = 0; k < 5; k++) c.fillRect(x0, top + (h * (k + 0.5)) / 5, lw, 1.5);

    for (const n of game.song.notes) {
      if (n.start > t + AHEAD + 0.2) break;
      const right = x(n.start + n.dur);
      if (right < nowX - fade) continue;
      const rap = n.kind !== 'note', yy = rap ? y((lo + hi) / 2) : y(n.midi);
      c.fillStyle = n.kind === 'free' ? '#fff1d62e' : n.golden ? '#ffc83d' : '#fff1d6';
      c.globalAlpha = n.golden ? 0.62 : 0.4;
      round(c, x(n.start), yy - bar / 2, right - x(n.start) - 2, bar);
      c.globalAlpha = 1;
    }
    c.fillStyle = color;
    for (const f of e.fills) {
      const a = Math.max(f.a, f.note.start), b = Math.min(f.b, f.note.start + f.note.dur);
      if (x(b) < nowX - fade || b <= a) continue;
      const yy = f.note.kind === 'note' ? y(f.note.midi) : y((lo + hi) / 2);
      round(c, x(a), yy - bar / 2, (b - a) * scale - 2, bar);
      if (f.note.golden) { c.fillStyle = '#fff'; round(c, x(a) + 3, yy - bar * 0.12, (b - a) * scale - 8, bar * 0.24); c.fillStyle = color; }
    }
    c.globalAlpha = 0.75;
    for (const [s, m, dt] of e.trail) if (x(s) > nowX - fade) c.fillRect(x(s - dt), y(m) - 2.5, dt * scale + 1, 5);
    c.globalAlpha = 1;

    c.fillStyle = CREAM;
    c.fillRect(nowX - 1.5, top, 3, h);

    // name, score
    const fs = head * 0.62;
    c.fillStyle = color;
    c.fillRect(x0, y0, 8, lh);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.font = `800 ${fs}px Figtree, sans-serif`;
    c.fillText(e.p.name, x0 + 24, y0 + head * 0.58);
    const nameW = c.measureText(e.p.name).width;
    if (list.length > 1 && best > 0 && e.scorer.score === best) {
      c.fillStyle = '#ffc83d';
      c.beginPath();
      const cx = x0 + 24 + nameW + fs * 0.5, cy = y0 + head * 0.36, u = fs * 0.85;
      c.moveTo(cx, cy); c.lineTo(cx + u * 0.25, cy + u * 0.35); c.lineTo(cx + u * 0.5, cy - u * 0.05); c.lineTo(cx + u * 0.75, cy + u * 0.35);
      c.lineTo(cx + u, cy); c.lineTo(cx + u * 0.9, cy + u * 0.7); c.lineTo(cx + u * 0.1, cy + u * 0.7);
      c.fill();
    }
    c.fillStyle = CREAM;
    c.textAlign = 'right';
    c.font = `${fs * 1.15}px Shrikhand, serif`;
    c.fillText(Math.round(e.shown).toLocaleString(), x0 + lw - 22, y0 + head * 0.6);
    if (!e.p.mic && (e.p.away || !e.p.conn?.open)) {
      c.textAlign = 'center';
      c.font = `700 ${fs * 0.7}px Figtree, sans-serif`;
      c.fillText('Phone disconnected', x0 + lw / 2, y0 + head * 0.58);
    } else if (e.pop && t - e.pop.at < 1.6) {
      const k = (t - e.pop.at) / 1.6;
      c.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      c.textAlign = 'center';
      c.fillStyle = e.pop.acc >= 0.7 ? '#ffc83d' : CREAM;
      c.fillText(e.pop.word, x0 + lw / 2, y0 + head * 0.6);
    }
    c.restore();
  });
}

// YouTube songs: the video has the lyrics, so each singer gets a small live pitch trace.
export function drawVoices(cv, game, t) {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#2a0810';
  c.fillRect(0, 0, W, H);
  const list = [...game.entries.values()], rows = list.length > 4 ? 2 : 1, cols = Math.ceil(list.length / rows);
  const w = W / cols, h = H / rows, best = Math.max(...list.map((e) => e.score));
  list.forEach((e, i) => {
    const x0 = (i % cols) * w, y0 = Math.floor(i / cols) * h, head = Math.max(26, Math.min(48, h * 0.3)), fs = Math.min(head * 0.62, w / 13);
    const top = y0 + head, body = h - head - 6, color = e.p.color, last = e.trail.at(-1);
    if (last) e.mid = e.mid === undefined ? last[1] : e.mid + (last[1] - e.mid) * 0.04;
    const mid = e.mid ?? 60, y = (m) => top + body / 2 - (Math.max(-9, Math.min(9, m - mid)) / 18) * (body - 8), x = (s) => x0 + w - 14 - (t - s) * ((w - 24) / 6);
    c.save();
    c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    c.fillStyle = (i + Math.floor(i / cols)) % 2 ? '#350b16' : '#3f0e1b';
    c.fillRect(x0, y0, w, h);
    c.fillStyle = '#fff1d612';
    for (let m = Math.ceil(mid - 9); m <= mid + 9; m += 2) c.fillRect(x0, y(m), w, 1.5);
    for (const [s, m, dt, q] of e.trail) {
      const tall = 4 + 7 * q;
      c.globalAlpha = 0.35 + 0.65 * q;
      c.fillStyle = q > 0.5 ? color : CREAM;
      c.fillRect(x(s - dt), y(m) - tall / 2, dt * ((w - 24) / 6) + 1, tall);
    }
    c.globalAlpha = 1;
    c.fillStyle = color;
    c.fillRect(x0, y0, 8, h);
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `800 ${fs}px Figtree, sans-serif`;
    c.fillText(e.p.name, x0 + 20, y0 + head * 0.56);
    c.textAlign = 'right'; c.font = `${fs * 1.1}px Shrikhand, serif`;
    c.fillStyle = list.length > 1 && best > 0 && e.score === best ? '#ffc83d' : CREAM;
    c.fillText(Math.round(e.shown).toLocaleString(), x0 + w - 16, y0 + head * 0.56);
    c.textAlign = 'center';
    if (!e.p.mic && (e.p.away || !e.p.conn?.open)) {
      c.font = `700 ${fs * 0.85}px Figtree, sans-serif`; c.fillStyle = CREAM;
      c.fillText('Phone disconnected', x0 + w / 2, top + body / 2);
    } else if (e.pop && t - e.pop.at < 1.8) {
      c.font = `${fs * 1.2}px Shrikhand, serif`; c.fillStyle = e.pop.acc >= 0.7 ? '#ffc83d' : CREAM;
      c.fillText(e.pop.word, x0 + w / 2, top + fs);
    }
    c.restore();
  });
}
