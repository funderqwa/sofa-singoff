// Animated "music videos" for songs that don't come with one. Each is drawn in time with the beat.
const W = 960, H = 540, TAU = Math.PI * 2;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function sky(c, ...stops) {
  const g = c.createLinearGradient(0, 0, 0, H);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120);
}
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
function glow(c, x, y, r, rgb, a = 0.6) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
function ridge(c, base, amp, f, color, shift = 0) {
  c.fillStyle = color; c.beginPath(); c.moveTo(-60, H + 60);
  for (let x = -60; x <= W + 60; x += 12) c.lineTo(x, base - amp * (Math.sin((x + shift) * f) + 0.5 * Math.sin((x + shift) * f * 2.3 + 1)));
  c.lineTo(W + 60, H + 60); c.fill();
}
function stars(c, n, t, top = H * 0.7) {
  for (let i = 0; i < n; i++) disc(c, rnd(i) * W, rnd(i + 500) * top, 0.8 + rnd(i + 90) * 1.7, `rgba(255,250,225,${0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + rnd(i + 7)) + i))})`);
}
function person(c, x, y, s, color, lift = 0) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y - s * 1.45 - lift, s * 0.32, 0, TAU); c.fill();
  c.beginPath(); c.roundRect(x - s * 0.36, y - s * 1.08 - lift, s * 0.72, s * 1.3 + lift, s * 0.25); c.fill();
}
function crowd(c, beat, color, y, s, n, seed) {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * W + (rnd(i + seed) - 0.5) * 20, up = Math.abs(Math.sin((beat + rnd(i + seed) * 0.25) * Math.PI)) * s * 0.3;
    person(c, x, y, s, color, up);
    if (rnd(i + seed + 40) > 0.45) { c.strokeStyle = color; c.lineWidth = s * 0.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * 0.25, y - s * 0.9 - up); c.lineTo(x + s * (0.55 + 0.2 * Math.sin(beat * Math.PI)), y - s * 1.9 - up); c.stroke(); }
  }
}

const SCENES = {
  fireworks(c, t, beat) {
    sky(c, '#0a1033', '#26265e', '#7a3b63'); stars(c, 70, t, 260);
    for (let k = 0; k < 5; k++) {
      const cycle = beat / 4 + k * 0.4, n = Math.floor(cycle), p = cycle - n, s = n * 7 + k * 31;
      const x = 120 + rnd(s) * 720, y = 70 + rnd(s + 1) * 170, col = ['255,200,61', '84,199,255', '255,120,150', '120,235,160', '255,241,214'][Math.floor(rnd(s + 2) * 5)];
      if (p < 0.2) { disc(c, x, H - 130 - (H - 130 - y) * (p / 0.2), 2.5, `rgba(${col},.9)`); continue; }
      const q = (p - 0.2) / 0.8, r = 150 * (1 - (1 - q) ** 3), a = 1 - q;
      if (q < 0.25) glow(c, x, y, 220, col, 0.5 * (1 - q * 4));
      for (let i = 0; i < 40; i++) { const an = (i / 40) * TAU, rr = r * (0.55 + 0.45 * rnd(i + s)); disc(c, x + Math.cos(an) * rr, y + Math.sin(an) * rr + 50 * q * q, 2.6, `rgba(${col},${a})`); }
    }
    for (let i = 0; i < 22; i++) {
      const w = 36 + rnd(i) * 34, h = 60 + rnd(i + 30) * 150, x = i * 46 - 20;
      c.fillStyle = i % 2 ? '#120d2b' : '#1a1338'; c.fillRect(x, H - 40 - h, w, h + 100);
      for (let wy = 0; wy < h - 14; wy += 16) for (let wx = 6; wx < w - 8; wx += 12) if (rnd(i * 99 + wy * 3 + wx) > 0.55) { c.fillStyle = 'rgba(255,214,130,.75)'; c.fillRect(x + wx, H - 32 - h + wy, 5, 8); }
    }
  },
  snow(c, t, beat) {
    sky(c, '#16356b', '#4f7fb8', '#f3c6a5'); disc(c, 760, 110, 44, '#fff6df'); glow(c, 760, 110, 170, '255,246,223', 0.4);
    ridge(c, 330, 34, 0.006, '#8fb2d6', t * 12); ridge(c, 385, 24, 0.009, '#c4d9ec', t * 30);
    for (let i = 0; i < 9; i++) {
      const x = W + 80 - ((t * 62 + i * 131) % (W + 200)), y = 402 + rnd(i) * 14, s = 38 + rnd(i + 5) * 36;
      for (let k = 0; k < 3; k++) { c.fillStyle = k ? '#21543f' : '#1a4534'; c.beginPath(); c.moveTo(x, y - s * (1.9 - k * 0.45)); c.lineTo(x - s * (0.34 + k * 0.13), y - s * (0.95 - k * 0.42)); c.lineTo(x + s * (0.34 + k * 0.13), y - s * (0.95 - k * 0.42)); c.fill(); }
      c.fillStyle = '#3b2417'; c.fillRect(x - 4, y - s * 0.13, 8, s * 0.2);
    }
    const bob = Math.sin(beat * Math.PI) * 5, x = 430 + Math.sin(t * 0.3) * 60, y = 432 + bob;
    c.save(); c.translate(x, y); c.strokeStyle = '#4a1b10'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-140, 26); c.lineTo(-20, 26); c.quadraticCurveTo(0, 26, 0, 8); c.stroke();
    c.fillStyle = '#c1263c'; c.beginPath(); c.moveTo(-138, -40); c.quadraticCurveTo(-128, 12, -100, 14); c.lineTo(-24, 14); c.quadraticCurveTo(-4, 10, -2, -18); c.quadraticCurveTo(-26, -10, -48, -10); c.lineTo(-104, -10); c.quadraticCurveTo(-118, -14, -122, -44); c.fill();
    person(c, -88, -2, 26, '#1d3f73'); person(c, -58, -2, 26, '#e8b23a');
    c.lineWidth = 2.5; c.beginPath(); c.moveTo(-6, -4); c.lineTo(96, -20); c.stroke();
    c.fillStyle = '#6a3a1e'; c.beginPath(); c.ellipse(116, -18, 42, 19, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(142, -28); c.lineTo(166, -66); c.lineTo(196, -54); c.lineTo(192, -44); c.lineTo(176, -46); c.lineTo(156, -8); c.fill();
    c.strokeStyle = '#6a3a1e'; c.lineWidth = 8;
    for (const [lx, ph] of [[86, 0], [98, 1.6], [134, 3.1], [146, 4.7]]) { const k = Math.sin(beat * Math.PI + ph) * 16; c.beginPath(); c.moveTo(lx, -8); c.lineTo(lx + k * 0.5, 10); c.lineTo(lx + k, 27 - Math.max(0, k) * 0.4); c.stroke(); }
    c.restore();
    ridge(c, 480, 12, 0.012, '#f6fbff', t * 120);
    for (let i = 0; i < 130; i++) { const v = 30 + rnd(i) * 60; disc(c, (rnd(i + 9) * W + Math.sin(t + i) * 18 - t * 40 + W * 99) % W, (rnd(i + 70) * H + t * v) % H, 1.2 + rnd(i + 3) * 2.6, 'rgba(255,255,255,.85)'); }
  },
  parade(c, t, beat) {
    sky(c, '#f5a742', '#f9d27c', '#f7e6b8');
    c.save(); c.translate(W / 2, 330); c.rotate(t * 0.05);
    for (let i = 0; i < 18; i++) { c.fillStyle = 'rgba(214,84,43,.25)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 760, (i / 18) * TAU, ((i + 0.5) / 18) * TAU); c.fill(); }
    c.restore(); disc(c, W / 2, 330, 120 + 7 * Math.abs(Math.cos(beat * Math.PI)), '#e4572e');
    const cols = ['#2f6f73', '#c9563c', '#57407c', '#d58a2c', '#3f7d5a', '#a83a55'];
    for (let i = 0; i < 9; i++) {
      const x = ((i * 140 - t * 24) % 1260 + 1260) % 1260 - 150; c.fillStyle = cols[i % 6]; c.fillRect(x, 215, 134, 240);
      for (let k = 0; k < 2; k++) for (let r = 0; r < 2; r++) { c.fillStyle = '#ffe9b3'; c.beginPath(); c.roundRect(x + 22 + k * 56, 238 + r * 88, 32, 54, [16, 16, 0, 0]); c.fill(); }
      c.strokeStyle = '#1f1a2c'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 312); c.lineTo(x + 134, 312); for (let k = 0; k <= 134; k += 11) { c.moveTo(x + k, 312); c.lineTo(x + k, 298); } c.moveTo(x, 298); c.lineTo(x + 134, 298); c.stroke();
    }
    c.fillStyle = '#4b2a3a'; c.fillRect(-60, 440, W + 120, 200);
    for (let i = 0; i < 9; i++) {
      const x = ((i * 122 + t * 46) % 1100) - 70, up = Math.abs(Math.sin((beat / 2 + i * 0.5) * Math.PI)) * 14, y = 480; person(c, x, y, 46, '#22152b', up);
      c.strokeStyle = '#22152b'; c.lineWidth = 9; c.lineCap = 'round'; const k = Math.sin(beat * Math.PI + i * Math.PI) * 16; c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x - 8 + k, y + 40); c.moveTo(x + 8, y); c.lineTo(x + 8 - k, y + 40); c.stroke();
      if (i % 3 === 0) { c.fillStyle = '#ffc83d'; c.beginPath(); c.moveTo(x + 14, y - 66 - up); c.lineTo(x + 58, y - 80 - up); c.lineTo(x + 74, y - 98 - up); c.lineTo(x + 78, y - 58 - up); c.lineTo(x + 58, y - 70 - up); c.lineTo(x + 14, y - 60 - up); c.fill(); }
      else if (i % 3 === 1) { c.lineWidth = 4; c.beginPath(); c.moveTo(x + 14, y - 40 - up); c.lineTo(x + 22, y - 122 - up); c.stroke(); c.fillStyle = i % 2 ? '#c1263c' : '#2f6f73'; c.beginPath(); c.arc(x + 22, y - 116 - up, 42, Math.PI, 0); c.fill(); }
      else { disc(c, x + 26, y - 26 - up, 25, '#fff1d6'); c.strokeStyle = '#c1263c'; c.lineWidth = 5; c.beginPath(); c.arc(x + 26, y - 26 - up, 25, 0, TAU); c.stroke(); }
    }
  },
  sea(c, t, beat) {
    sky(c, '#0f3b4c', '#2f7f86', '#f0c987'); disc(c, 210, 190, 50, '#ffe9b8'); glow(c, 210, 190, 220, '255,233,184', 0.45);
    for (let i = 0; i < 6; i++) { const x = (rnd(i) * W + t * (8 + i * 2)) % (W + 240) - 120, y = 50 + rnd(i + 4) * 120; c.fillStyle = 'rgba(255,241,214,.35)'; c.beginPath(); c.ellipse(x, y, 80, 14, 0, 0, TAU); c.ellipse(x + 34, y - 12, 42, 14, 0, 0, TAU); c.fill(); }
    const wave = (base, amp, col, sp) => ridge(c, base + Math.sin(t * 1.3 + base) * 7, amp, 0.011, col, t * sp);
    wave(345, 13, '#2c7a80', 40);
    c.save(); c.translate(560 + Math.sin(t * 0.25) * 90, 352 + Math.sin(beat * Math.PI * 0.5) * 11); c.rotate(Math.sin(beat * Math.PI * 0.5 + 0.8) * 0.11);
    c.fillStyle = '#4a2416'; c.beginPath(); c.moveTo(-150, -30); c.lineTo(160, -36); c.quadraticCurveTo(130, 52, 80, 56); c.lineTo(-92, 56); c.quadraticCurveTo(-140, 30, -150, -30); c.fill(); c.fillStyle = '#ffc83d'; c.fillRect(-140, -18, 290, 7);
    c.strokeStyle = '#2e150c'; c.lineWidth = 8; for (const [mx, mh] of [[-80, 190], [5, 235], [88, 180]]) { c.beginPath(); c.moveTo(mx, -30); c.lineTo(mx, -mh); c.stroke(); }
    const puff = 16 + 6 * Math.sin(t * 2); for (const [mx, y, w, h] of [[-80, -180, 68, 60], [-80, -112, 78, 62], [5, -222, 74, 70], [5, -142, 92, 86], [88, -170, 62, 56], [88, -106, 72, 58]]) { c.fillStyle = '#fff1d6'; c.beginPath(); c.moveTo(mx - w / 2, y); c.lineTo(mx + w / 2, y); c.quadraticCurveTo(mx + w / 2 + puff, y + h / 2, mx + w / 2, y + h); c.lineTo(mx - w / 2, y + h); c.quadraticCurveTo(mx - w / 2 + puff, y + h / 2, mx - w / 2, y); c.fill(); }
    c.fillStyle = '#c1263c'; c.beginPath(); c.moveTo(5, -235); c.lineTo(48, -226 + Math.sin(t * 6) * 4); c.lineTo(5, -214); c.fill(); c.restore();
    wave(405, 17, '#1f666f', 85); wave(450, 19, '#174f5b', -60); wave(505, 17, '#0f3b47', 130);
  },
  stadium(c, t, beat) {
    sky(c, '#1c4f8f', '#6fb0da', '#ffe0a8');
    c.fillStyle = '#4a2b3d'; c.beginPath(); c.moveTo(-60, 190); c.quadraticCurveTo(W / 2, 250, W + 60, 190); c.lineTo(W + 60, 370); c.lineTo(-60, 370); c.fill();
    for (let r = 0; r < 7; r++) for (let i = 0; i < 62; i++) { const x = i * 16 + (r % 2) * 8, w = Math.sin(beat * Math.PI * 0.25 - i * 0.12); disc(c, x, 226 + r * 20 + 24 * Math.sin((x / W) * Math.PI) - 24 - Math.max(0, w) * 12, 6.5, ['#f7e3c0', '#c1263c', '#ffc83d', '#54a7d8', '#e98f5a'][Math.floor(rnd(r * 77 + i) * 5)]); }
    for (const x of [70, W - 70]) { c.fillStyle = '#27324a'; c.fillRect(x - 5, 60, 10, 200); c.fillRect(x - 44, 36, 88, 46); for (let k = 0; k < 8; k++) disc(c, x - 33 + (k % 4) * 22, 48 + Math.floor(k / 4) * 22, 8, '#fffbe6'); glow(c, x, 58, 170, '255,251,230', 0.45); }
    c.fillStyle = '#3f8f46'; c.fillRect(-60, 350, W + 120, 260); for (let i = 0; i < 9; i += 2) { c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.moveTo(W / 2 + (i - 4.5) * 90, 350); c.lineTo(W / 2 + (i - 3.5) * 90, 350); c.lineTo(W / 2 + (i - 3.5) * 220, H + 60); c.lineTo(W / 2 + (i - 4.5) * 220, H + 60); c.fill(); }
    c.fillStyle = '#c98850'; c.beginPath(); c.moveTo(W / 2, 372); c.lineTo(W - 190, 440); c.lineTo(W / 2, 560); c.lineTo(190, 440); c.fill(); c.fillStyle = '#4b9a50'; c.beginPath(); c.moveTo(W / 2, 390); c.lineTo(W - 270, 440); c.lineTo(W / 2, 515); c.lineTo(270, 440); c.fill();
    for (const [x, y] of [[W / 2, 372], [W - 200, 440], [200, 440]]) { c.fillStyle = '#fff'; c.save(); c.translate(x, y); c.scale(1, 0.5); c.rotate(Math.PI / 4); c.fillRect(-11, -11, 22, 22); c.restore(); }
    const p = (beat / 12) % 1, bx = W / 2 + 300 * (p - 0.1), by = 440 - Math.sin(p * Math.PI) * 390, r = 9 + 15 * Math.sin(p * Math.PI);
    disc(c, bx, by, r, '#fffdf5'); c.strokeStyle = '#c1263c'; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.arc(bx + s * r * 1.1, by, r * 0.8, s > 0 ? 2.3 : -0.85, s > 0 ? 4 : 0.85); c.stroke(); }
  },
  dawn(c, t) {
    const rise = Math.min(1, t / 60); sky(c, '#394b87', '#e58f78', '#ffe2a3'); const y = 350 - rise * 170;
    c.save(); c.translate(W / 2, y); c.rotate(t * 0.02); for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,240,200,.16)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 760, (i / 14) * TAU, ((i + 0.42) / 14) * TAU); c.fill(); } c.restore();
    glow(c, W / 2, y, 330, '255,236,180', 0.8); disc(c, W / 2, y, 52, '#fffbe8');
    ridge(c, 322, 46, 0.007, '#8b6f9c', t * 3); ridge(c, 358, 32, 0.011, '#5f5385', t * 7 + 300);
    c.fillStyle = '#e8a98a'; c.fillRect(-60, 384, W + 120, 110); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,248,220,${0.2 + 0.3 * rnd(i)})`; const w = (30 + rnd(i) * 120) * (0.7 + 0.3 * Math.sin(t + i)); c.fillRect(W / 2 - w / 2 + (rnd(i + 8) - 0.5) * 260, 390 + i * 2.6, w, 2); }
    for (let i = 0; i < 7; i++) { const x = (t * 22 + i * 34) % (W + 200) - 100, by = 140 + Math.abs(i - 3) * 15, f = Math.sin(t * 5 + i) * 7; c.strokeStyle = '#2c2547'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 13, by - f); c.quadraticCurveTo(x - 5, by - 5, x, by); c.quadraticCurveTo(x + 5, by - 5, x + 13, by - f); c.stroke(); }
    ridge(c, 492, 14, 0.008, '#2c2547', 90); for (let i = 0; i < 60; i++) { const x = i * 17, s = Math.sin(t * 1.4 + i * 0.4) * 5; c.strokeStyle = '#2c2547'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, 500); c.quadraticCurveTo(x, 474, x + s, 450 + rnd(i) * 26); c.stroke(); }
  },
  party(c, t, beat) {
    sky(c, '#e9546b', '#f58a5e', '#ffd27a'); for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(255,241,214,.13)'; c.beginPath(); c.moveTo(i * 140 - 60, -60); c.lineTo(i * 140 + 10, -60); c.lineTo(i * 140 - 130, H + 60); c.lineTo(i * 140 - 200, H + 60); c.fill(); }
    const cols = ['#2f7f86', '#ffc83d', '#c1263c', '#54a7d8', '#fff1d6', '#57407c'];
    for (let i = 0; i < 15; i++) { const x = rnd(i) * W + Math.sin(t * 0.8 + i) * 22, y = H + 90 - ((t * (28 + rnd(i + 4) * 30) + rnd(i + 20) * 700) % 760), r = 28 + rnd(i + 8) * 15; c.strokeStyle = 'rgba(70,20,40,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + r * 1.2); c.quadraticCurveTo(x + 9 * Math.sin(t * 2 + i), y + r * 2.2, x, y + r * 3); c.stroke(); c.fillStyle = cols[i % 6]; c.beginPath(); c.ellipse(x, y, r, r * 1.2, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.5, r * 0.18, r * 0.32, 0.5, 0, TAU); c.fill(); }
    const y = 420 - Math.abs(Math.sin(beat * Math.PI)) * 7; c.fillStyle = '#7a2740'; c.beginPath(); c.ellipse(W / 2, 512, 330, 34, 0, 0, TAU); c.fill();
    for (const [w, yy, h, a, b] of [[360, y, 90, '#fff1d6', '#ff8fa3'], [240, y - 78, 80, '#ffe0c2', '#c1263c']]) { c.fillStyle = a; c.beginPath(); c.roundRect(W / 2 - w / 2, yy, w, h, 12); c.fill(); c.fillStyle = b; c.beginPath(); c.roundRect(W / 2 - w / 2 - 5, yy - 6, w + 10, 24, 12); c.fill(); for (let k = 0; k < w / 30; k++) { c.beginPath(); c.roundRect(W / 2 - w / 2 + 4 + k * 30, yy, 20, 26 + rnd(k + w) * 20, 10); c.fill(); } }
    for (let i = 0; i < 5; i++) { const x = W / 2 - 80 + i * 40; c.fillStyle = cols[i]; c.fillRect(x - 4, y - 124, 8, 42); glow(c, x, y - 136, 44, '255,220,120', 0.6); c.fillStyle = '#ffd84d'; c.beginPath(); c.ellipse(x + Math.sin(t * 9 + i) * 2, y - 136, 5, 11 + Math.sin(t * 13 + i * 2) * 2, 0, 0, TAU); c.fill(); }
    for (let i = 0; i < 70; i++) { c.save(); c.translate(rnd(i + 3) * W + Math.sin(t * 2 + i) * 14, (rnd(i + 60) * H + t * (50 + rnd(i) * 60)) % H); c.rotate(t * 3 + i); c.fillStyle = cols[i % 6]; c.fillRect(-5, -2.5, 10, 5); c.restore(); }
  },
  night(c, t, beat) {
    sky(c, '#0b1440', '#27367c', '#6d5a9c'); stars(c, 190, t, 420);
    for (let i = 0; i < 9; i++) { const x = 60 + i * 108, y = 70 + rnd(i) * 180, r = (11 + rnd(i + 3) * 9) * (0.8 + 0.35 * Math.abs(Math.sin((beat / 2 + i * 0.25) * Math.PI))); glow(c, x, y, r * 4, '255,240,180', 0.4); star(c, x, y, r, '#fff3c4', t * 0.3 + i); }
    disc(c, 790, 120, 62, '#fff3cf'); glow(c, 790, 120, 220, '255,243,207', 0.35); disc(c, 770, 108, 11, '#ecd9a4'); disc(c, 808, 142, 15, '#ecd9a4');
    const p = (t % 9) / 1.1; if (p < 1) { const x = 160 + p * 460, y = 40 + p * 190, g = c.createLinearGradient(x, y, x - 130, y - 54); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 130, y - 54); c.stroke(); }
    for (let i = 0; i < 5; i++) { const x = (rnd(i) * W + t * (6 + i * 3)) % (W + 260) - 130, y = 250 + i * 26; c.fillStyle = 'rgba(190,195,240,.22)'; c.beginPath(); c.ellipse(x, y, 110, 20, 0, 0, TAU); c.ellipse(x + 40, y - 17, 56, 22, 0, 0, TAU); c.fill(); }
    ridge(c, 420, 30, 0.008, '#25305f', t * 4); ridge(c, 470, 20, 0.007, '#161c42', 200);
    c.fillStyle = '#0c1130'; c.fillRect(214, 398, 92, 74); c.beginPath(); c.moveTo(200, 402); c.lineTo(260, 350); c.lineTo(320, 402); c.fill(); c.fillStyle = '#ffd87a'; c.fillRect(246, 416, 28, 28); glow(c, 260, 430, 60, '255,216,122', 0.5);
  },
  disco(c, t, beat) {
    const pulse = 1 - (beat % 1); sky(c, '#1d1440', '#5a1f5c', '#b2364f');
    const cols = ['84,199,255', '255,200,61', '255,120,160', '107,227,154', '255,154,77'];
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const x = 90 + i * 156, a = Math.sin(t * 0.9 + i * 1.7) * 0.5, g = c.createLinearGradient(x, 0, x + Math.sin(a) * 460, 460); g.addColorStop(0, `rgba(${cols[i % 5]},${0.35 + 0.35 * pulse})`); g.addColorStop(1, `rgba(${cols[i % 5]},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(x - 7, -20); c.lineTo(x + 7, -20); c.lineTo(x + Math.sin(a + 0.13) * 620, 600); c.lineTo(x + Math.sin(a - 0.13) * 620, 600); c.fill(); }
    for (let i = 0; i < 60; i++) { const an = (i / 60) * TAU + t * 0.25, r = 150 + rnd(i) * 420; disc(c, W / 2 + Math.cos(an) * r, 110 + Math.sin(an) * r * 0.75, 4 + rnd(i + 5) * 5, `rgba(${cols[i % 5]},${0.25 + 0.3 * Math.abs(Math.sin(t * 2 + i))})`); }
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#ccc'; c.fillRect(W / 2 - 1.5, -60, 3, 100);
    c.save(); c.beginPath(); c.arc(W / 2, 92, 58, 0, TAU); c.clip(); for (let r = 0; r < 12; r++) for (let k = 0; k < 13; k++) { const v = rnd(Math.floor(k + t * 3) * 17 + r * 5); c.fillStyle = `rgb(${120 + v * 135},${125 + v * 120},${165 + v * 90})`; c.fillRect(W / 2 - 60 + k * 10 - ((t * 30) % 10), 34 + r * 10, 9, 9); } c.restore();
    c.fillStyle = '#250f2b'; c.fillRect(-60, 398, W + 120, 200); for (let i = 0; i < 24; i++) disc(c, i * 42, 400, 5, `rgba(255,214,130,${(i + Math.floor(beat)) % 2 ? 1 : 0.3})`);
    crowd(c, beat, '#170a1e', 500, 40, 19, 3); crowd(c, beat + 0.5, '#0d0512', 552, 54, 14, 80);
  },
};

export function star(c, x, y, r, color, turn = 0) {
  c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = turn - Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.fill();
}

const FOR = { 'auld-lang-syne': 'fireworks', 'jingle-bells': 'snow', saints: 'parade', 'drunken-sailor': 'sea', 'ball-game': 'stadium', 'amazing-grace': 'dawn', 'happy-birthday': 'party', twinkle: 'night' };

// size: 1 is sharpest; slow screens get a smaller picture, stretched.
export function drawScene(cv, song, t, size = 1) {
  if (cv.width !== W * size) { cv.width = W * size; cv.height = H * size; }
  const c = cv.getContext('2d'), beat = Math.max(0, t) / (song.spb || 0.5);
  t += 5; // lead-in: never negative
  c.setTransform(size, 0, 0, size, 0, 0);
  c.save();
  // A slow camera: drifts, and changes framing every eight bars like cuts in a video.
  const shot = Math.floor(beat / 32) % 3, zoom = [1.03, 1.16, 1.09][shot] + 0.015 * Math.sin(t * 0.2);
  c.translate(W / 2 + Math.sin(t * 0.13) * 12, H / 2 + [0, -14, 10][shot]); c.scale(zoom, zoom); c.translate(-W / 2, -H / 2);
  SCENES[FOR[song.id] || 'disco'](c, t, beat);
  c.restore();
}
