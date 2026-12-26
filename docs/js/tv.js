import { builtinSongs } from './songs.js';
import { renderSong } from './synth.js';
import { Scorer, VoiceScorer, title as rankTitle, word } from './scoring.js';
import { readFiles, saveSong, deleteSong, loadSaved } from './ultrastar.js';
import { Mic, SYNC_HZ } from './mic.js';
import { drawStage, drawVoices } from './stage.js';
import { lookUp, openPlayer } from './youtube.js';
import { makePeer, newCode, peerId } from './net.js';

const $ = (id) => document.getElementById(id);
const COLORS = ['#54c7ff', '#ffc83d', '#6be39a', '#ff8fc0', '#ff9a4d', '#c3a6ff', '#fff1d6', '#c6e94a'];
const LISTEN = 8000; // ms at the start of a video when phones measure how loud the TV is
const MAX = 8, DEFAULT_DELAY = 140; // ms from the TV's speakers to a phone's reading, until measured
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const mem = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem('sofa-' + k)) : localStorage.setItem('sofa-' + k, JSON.stringify(v)); } catch { return null; } };

const savedVideos = mem('youtube');
let songs = [...(Array.isArray(savedVideos) ? savedVideos : []), ...builtinSongs()], selected = songs[0].id, code, peer, ctx, bandGain, guideGain, game = null, screen = 'lobby', starting = false;
const players = new Map(); // id -> {id, name, color, conn, out, delay, wins, total, level}
const now = () => performance.now();

// ---------- sound ----------
function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    bandGain = ctx.createGain(); guideGain = ctx.createGain();
    bandGain.connect(ctx.destination); guideGain.connect(ctx.destination);
    volumes();
  }
  return ctx.resume();
}
function volumes() {
  if (ctx) { bandGain.gain.value = $('volBand').value / 100; guideGain.gain.value = $('volGuide').value / 100; }
  game?.player?.setVolume?.(Number($('volBand').value));
  mem('vol', [$('volBand').value, $('volGuide').value]);
}
const vol = mem('vol');
if (vol) { $('volBand').value = vol[0]; $('volGuide').value = vol[1]; }
$('volBand').oninput = $('volGuide').oninput = volumes;
$('level').value = mem('level') || 'easy';
$('level').onchange = () => mem('level', $('level').value);
// Browsers keep sound off until someone clicks, so a phone can only press Start after that.
let unlocked = false;
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { audio().then(() => { if (!unlocked) { unlocked = true; broadcast(); } }); });

// ---------- room ----------
function openRoom(tries = 0) {
  try { code = sessionStorage.getItem('sofa-code') || newCode(); sessionStorage.setItem('sofa-code', code); } catch { code = newCode(); }
  const url = new URL('sing.html', location.href);
  url.search = ''; url.hash = code;
  $('code').textContent = code;
  $('joinUrl').textContent = `or open ${url.host}${url.pathname}`;
  const qr = qrcode(0, 'M');
  qr.addData(url.href);
  qr.make();
  $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  const p = (peer = makePeer(peerId(code)));
  const local = /^(localhost|127\.|\[::1\])/.test(location.host);
  p.on('open', () => { $('net').textContent = local ? 'Only this computer can open this address. Put the site online so phones can join.' : 'Room is open'; });
  p.on('connection', accept);
  p.on('disconnected', () => { if (!p.destroyed && p === peer) { $('net').textContent = 'Reconnecting…'; setTimeout(() => !p.destroyed && p.reconnect(), 2000); } });
  p.on('error', (e) => {
    if (e.type === 'unavailable-id') {
      p.destroy();
      if (tries >= 3) try { sessionStorage.removeItem('sofa-code'); } catch { /* new code anyway */ }
      setTimeout(openRoom, 1500, tries + 1);
    } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
      $('net').textContent = 'No internet connection. Trying again…';
      if (!p.disconnected && !p.open) { p.destroy(); setTimeout(openRoom, 4000, tries); }
    }
  });
}

function accept(conn) {
  let me = null;
  conn.on('data', (m) => {
    if (!m || typeof m !== 'object') return;
    if (me) { me.seen = now(); if (me.away) { me.away = false; broadcast(); } }
    if (m.k === 'ping') return conn.send({ k: 'pong', c: m.c, s: now() });
    if (m.k === 'hello') {
      const id = String(m.id).slice(0, 64);
      me = players.get(id);
      if (!me) {
        if (players.size >= MAX) return conn.send({ k: 'full' });
        me = addPlayer(id);
      }
      if (me.conn && me.conn !== conn) me.conn.close();
      me.conn = conn;
      me.seen = now();
      me.away = false;
      me.name = cleanName(m.name, me);
      const playing = game?.entries.has(id);
      conn.send({ k: 'welcome', name: me.name, color: me.color, playing });
      if (playing && (!game.video || game.begun)) conn.send(songMessage(me));
      return broadcast();
    }
    if (me && me.conn === conn) fromPhone(me, m);
  });
  conn.on('close', () => { if (me?.conn === conn) { me.conn = null; me.level = 0; broadcast(); } });
}

const cleanName = (s, me) => {
  const n = String(s || '').replace(/[\p{C}]/gu, '').trim().slice(0, 14) || 'Mystery singer';
  const taken = [...players.values()].some((p) => p !== me && p.name === n);
  return taken ? `${n.slice(0, 12)} 2` : n;
};
function addPlayer(id) {
  const used = new Set([...players.values()].map((p) => p.color));
  const p = { id, name: '', color: COLORS.find((c) => !used.has(c)), conn: null, out: false, delay: null, wins: 0, total: 0, level: 0 };
  players.set(id, p);
  return p;
}
function fromPhone(p, m) {
  if (m.k === 'f' && Array.isArray(m.f)) {
    for (const f of m.f.slice(0, 20)) if (Array.isArray(f)) frame(p, Number(f[0]), f[1] === null ? null : Number(f[1]), Number(f[2]) || 0);
  } else if (m.k === 'synced') synced(p, m.delay);
  else if (m.k === 'gate') p.gate = Number(m.g) || 0;
  else if (m.k === 'yt') addVideo(m.url).then((r) => { if (p.conn?.open) p.conn.send({ k: 'note', ...r }); });
  else if (m.k === 'next' && screen === 'results') showLobby();
  else if (screen !== 'lobby') return;
  else if (m.k === 'pick' && songs.some((s) => s.id === m.id)) { selected = m.id; broadcast(); }
  else if (m.k === 'out') { p.out = !!m.out; broadcast(); }
  else if (m.k === 'start') start();
}

const here = (p) => !!p.mic || (!!p.conn?.open && !p.away);
const active = () => [...players.values()].filter((p) => !p.out && here(p));
function broadcast() {
  drawPlayers(); drawSongs();
  const msg = {
    k: 'lobby', selected, songs: songs.map((s) => ({ id: s.id, title: s.title })),
    out: [...players.values()].filter((p) => p.out).map((p) => p.id), ready: unlocked && active().length > 0,
  };
  for (const p of players.values()) if (p.conn?.open) p.conn.send(msg);
  $('start').disabled = !active().length || starting;
}

// ---------- lobby ----------
function drawPlayers() {
  $('noPlayers').hidden = players.size > 0;
  $('players').replaceChildren(...[...players.values()].map((p) => {
    const li = el('li', { className: p.out || !here(p) ? 'out' : '' },
      el('i', { className: 'dot' }), el('b', { textContent: p.name }),
      el('small', { textContent: !here(p) ? 'Disconnected' : p.out ? 'Sitting out' : p.total ? `${p.wins} ${p.wins === 1 ? 'win' : 'wins'}, ${p.total.toLocaleString()} points` : p.delay !== null ? 'Ready, in sync' : 'Ready' }),
      el('button', { type: 'button', textContent: '×', title: `Remove ${p.name}`, ariaLabel: `Remove ${p.name}`, onclick: () => remove(p) }),
      el('div', { className: 'lvl' }, (p.bar = el('i'))));
    li.style.setProperty('--c', p.color);
    return li;
  }));
}
function remove(p) {
  if (p.conn?.open) { const c = p.conn; c.send({ k: 'kick' }); setTimeout(() => c.close(), 300); }
  p.mic?.stop();
  players.delete(p.id);
  $('localMic').disabled = players.has('local');
  broadcast();
}
function drawSongs() {
  $('songList').replaceChildren(...songs.map((s) => {
    const b = el('button', { type: 'button', className: 'song', onclick: () => { selected = s.id; broadcast(); } }, el('b', { textContent: s.title }), el('span', { textContent: s.artist }));
    b.setAttribute('aria-pressed', s.id === selected);
    const li = el('li', {}, b);
    if (!s.builtin) li.append(el('button', { type: 'button', className: 'del', textContent: '×', ariaLabel: `Remove ${s.title}`, onclick: () => { songs = songs.filter((x) => x !== s); if (s.yt) keepVideos(); else deleteSong(s.id).catch(() => {}); if (selected === s.id) selected = songs[0].id; broadcast(); } }));
    return li;
  }));
}
const keepVideos = () => mem('youtube', songs.filter((s) => s.yt));
async function addVideo(link) {
  try {
    if (songs.filter((s) => s.yt).length >= 100) throw new Error('The list is full. Remove some videos first.');
    const s = await lookUp(link);
    songs = [s, ...songs.filter((x) => x.id !== s.id)];
    if (screen === 'lobby') selected = s.id;
    keepVideos();
    broadcast();
    return { ok: true, text: `Added ${s.title}` };
  } catch (e) { return { ok: false, text: e.message }; }
}
$('ytForm').onsubmit = async (e) => {
  e.preventDefault();
  if (!$('ytLink').value.trim()) return;
  $('ytAdd').disabled = true;
  $('songMsg').textContent = 'Checking the video…';
  const r = await addVideo($('ytLink').value);
  $('songMsg').textContent = r.text;
  if (r.ok) $('ytLink').value = '';
  $('ytAdd').disabled = false;
};
async function addFiles(files) {
  const { songs: got, problems } = await readFiles(files);
  for (const s of got) {
    songs = [s, ...songs.filter((x) => x.id !== s.id)];
    selected = s.id;
    await saveSong(s).catch(() => problems.push(`${s.title} works now, but there was no space to keep it for next time.`));
  }
  $('songMsg').textContent = [got.length ? `Added ${got.length} ${got.length === 1 ? 'song' : 'songs'}.` : '', ...problems.slice(0, 4)].filter(Boolean).join(' ');
  broadcast();
}
$('addSongs').onclick = () => $('files').click();
$('files').onchange = async (e) => { await addFiles(e.target.files); e.target.value = ''; };
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('drop'); });
addEventListener('dragleave', () => document.body.classList.remove('drop'));
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('drop'); if (screen === 'lobby' && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

$('localMic').onclick = async () => {
  if (players.has('local')) return;
  $('localMic').disabled = true;
  const mic = new Mic((f) => { const p = players.get('local'); if (p) frame(p, f.t, f.pitch, f.rms); });
  try { await mic.start(); } catch (e) {
    $('localMic').disabled = false;
    $('syncMsg').textContent = e.name === 'NotFoundError' ? 'This computer has no microphone.' : 'The microphone is blocked for this page. Allow it in the browser, then try again.';
    return;
  }
  if (players.size >= MAX) { mic.stop(); return; }
  const p = addPlayer('local');
  p.name = cleanName('This computer', p);
  p.mic = mic;
  broadcast();
};

// The TV beeps, every phone times how late it hears them. That covers the TV's
// own sound lag and each phone's microphone lag in one go.
$('sync').onclick = async () => {
  const who = active();
  if (!who.length) { $('syncMsg').textContent = 'Join with a phone first.'; return; }
  await audio();
  $('sync').disabled = true;
  $('syncMsg').textContent = 'Quiet please: playing six beeps…';
  const t0 = ctx.currentTime + 0.9, base = now() - ctx.currentTime * 1000, times = [];
  for (let i = 0; i < 6; i++) {
    const at = t0 + i * 0.85, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = SYNC_HZ;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.7, at + 0.004);
    g.gain.setValueAtTime(0.7, at + 0.07);
    g.gain.linearRampToValueAtTime(0, at + 0.09);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + 0.1);
    times.push(base + at * 1000);
  }
  for (const p of who) {
    p.syncing = true;
    if (p.mic) p.mic.measureDelay(times).then((d) => synced(p, d));
    else p.conn.send({ k: 'sync', times });
  }
  setTimeout(() => {
    $('sync').disabled = false;
    const ok = who.filter((p) => p.syncing === 'ok');
    $('syncMsg').textContent = ok.length === who.length ? 'Everyone is in sync.' : `${ok.length} of ${who.length} in sync. For the rest, turn the TV up, hold the phone out and try again.`;
    who.forEach((p) => { p.syncing = false; });
    drawPlayers();
  }, 7400);
};
function synced(p, delay) {
  if (!p.syncing || typeof delay !== 'number' || !(delay >= 0 && delay <= 700)) return;
  p.delay = delay;
  p.syncing = 'ok';
}

// ---------- the song ----------
function go(name) {
  screen = name;
  document.body.dataset.screen = name;
  for (const s of ['lobby', 'stage', 'results']) $(s).hidden = s !== name;
}
const songMessage = (p) => ({ k: 'song', title: game.song.title, video: !!game.video, gate: p?.gate, firstNote: game.video ? game.begun + LISTEN : game.t0 + game.song.lines[0].start * 1000 });

async function start() {
  if (starting || screen === 'stage' || !active().length) return;
  const song = songs.find((s) => s.id === selected) || songs[0];
  starting = true;
  $('start').disabled = true;
  $('start').textContent = 'Getting ready…';
  try {
    for (const p of players.values()) p.gate = 0;
    if (song.yt) return await startVideo(song);
    await audio();
    let buf = song.cache;
    if (!buf) {
      buf = song.builtin ? await renderSong(song) : { band: await ctx.decodeAudioData(await song.audio.arrayBuffer()) };
      for (const s of songs) s.cache = null; // decoded audio is big: keep one song
      song.cache = buf;
    }
    const lead = Math.max(1.2, 3.5 - song.lines[0].start), at = ctx.currentTime + lead;
    const nodes = [[buf.band, bandGain], [buf.guide, guideGain]].filter(([b]) => b).map(([b, g]) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(g);
      s.start(at);
      return s;
    });
    game = {
      song, at, nodes, t0: now() + lead * 1000, line: -1,
      end: Math.min(song.duration ?? Infinity, Math.max(song.lines.at(-1).end + 4, 0)),
      entries: new Map(active().slice(0, MAX).map((p) => [p.id, { p, scorer: new Scorer(song, $('level').value), trail: [], fills: [], pop: null, shown: 0 }])),
    };
    $('nowTitle').textContent = song.title;
    $('nowArtist').textContent = song.artist;
    layout(false);
    go('stage');
    for (const { p } of game.entries.values()) {
      if (p.mic) { p.mic.startBleed(); p.bleed = true; } else p.conn?.send(songMessage());
    }
    requestAnimationFrame(tick);
  } catch (e) {
    console.error(e);
    $('songMsg').textContent = `Could not play ${song.title}. ${song.yt ? e.message : "The audio file may be in a format this browser can't read."}`;
    showLobby();
    game = null;
  } finally {
    starting = false;
    $('start').textContent = 'Start the song';
    broadcast();
  }
}

function layout(video) {
  document.body.classList.toggle('video', video);
  $('video').hidden = $('finish').hidden = !video;
  $('lyrics').hidden = video;
  $('count').textContent = '';
}
async function startVideo(song) {
  const g = (game = {
    song, video: true, nodes: [], begun: 0, pos: 0, moved: 0, running: false, asked: now(),
    entries: new Map(active().slice(0, MAX).map((p) => [p.id, { p, scorer: new VoiceScorer($('level').value), trail: [], pop: null, shown: 0, score: 0 }])),
  });
  $('nowTitle').textContent = song.title;
  $('nowArtist').textContent = '';
  layout(true);
  go('stage');
  const player = await openPlayer($('video'), song.yt, {
    volume: Number($('volBand').value),
    ended: () => { if (game === g) finish(); },
    failed: (why) => { if (game === g) { showLobby(); $('songMsg').textContent = `${song.title}: ${why}`; } },
  });
  if (game !== g) return player.destroy(); // stopped while it was loading
  g.player = player;
  requestAnimationFrame(tickVideo);
}
function tickVideo() {
  const g = game;
  if (!g?.video) return;
  const T = now(), pos = g.player.getCurrentTime?.() ?? 0;
  if (pos !== g.pos) { g.pos = pos; g.moved = T; }
  g.running = g.player.getPlayerState?.() === 1 && pos > 0 && T - g.moved < 1000; // not in ads, pauses or buffering
  if (g.running && !g.begun) {
    g.begun = T;
    for (const { p } of g.entries.values()) {
      if (p.mic) { p.mic.startBleed(); p.bleed = true; } else if (p.conn?.open) p.conn.send(songMessage(p));
    }
  }
  const t = g.begun ? (T - g.begun) / 1000 : 0, list = [...g.entries.values()];
  $('nowArtist').textContent = !g.begun ? (T - g.asked > 6000 ? "If the video hasn't started, press play on it" : 'Loading the video…') : T < g.begun + LISTEN ? "Don't sing yet: the phones are listening to the music" : '';
  const longest = Math.max(...list.map((e) => e.scorer.voiced));
  for (const e of list) {
    if (e.p.bleed && T > g.begun + LISTEN - 250) { e.p.mic?.endBleed(1.8); e.p.bleed = false; }
    const r = e.scorer.check(t);
    if (r) e.pop = { ...r, at: t };
    e.score = e.scorer.score(g.player.getDuration?.() || 240, longest);
    if (r || (e.score !== e.sent && t - (e.sentAt ?? -9) > 0.4)) {
      e.sent = e.score; e.sentAt = t;
      if (e.p.conn?.open) e.p.conn.send({ k: 'live', score: e.score, word: r?.word });
    }
    e.shown += (e.score - e.shown) * 0.15;
    e.trail = e.trail.filter((x) => x[0] > t - 6.2);
  }
  drawVoices($('lanes'), g, t);
  requestAnimationFrame(tickVideo);
}
// How each singer did, in the same shape for both kinds of song.
function outcome(g) {
  const list = [...g.entries.values()];
  if (!g.video) return list.map((e) => { e.scorer.closeLines(Infinity); const r = e.scorer.ratings; return { p: e.p, score: e.scorer.score, detail: `${r.filter((a) => word(a) === 'Perfect!').length} of ${r.length} lines perfect` }; });
  const longest = Math.max(...list.map((e) => e.scorer.voiced));
  return list.map((e) => { const s = Math.round(e.scorer.voiced); return { p: e.p, score: e.scorer.score(g.pos, longest), detail: `${Math.round(e.scorer.accuracy * 100)}% in tune, sang for ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }; });
}

function frame(p, t, pitch, rms) {
  p.level = rms;
  const e = game?.entries.get(p.id);
  if (!e || !Number.isFinite(t) || (pitch !== null && !(pitch > 20 && pitch < 110))) return;
  if (game.video) {
    if (!game.running || t < game.begun + LISTEN) return;
    const r = e.scorer.frame((t - game.begun) / 1000, pitch);
    if (r) e.trail.push([(t - game.begun) / 1000, r.pitch, r.dt, r.q]);
    return;
  }
  const s = (t - game.t0 - (p.delay ?? DEFAULT_DELAY)) / 1000;
  const r = e.scorer.frame(s, pitch);
  if (!r) return;
  if (r.hit) {
    const last = e.fills.at(-1);
    if (last && last.note === r.note && s - last.b < 0.12) last.b = s; else e.fills.push({ note: r.note, a: s - r.dt, b: s });
  } else e.trail.push([s, r.pitch, r.dt]);
}

function tick() {
  if (!game || game.video) return;
  const g = game, t = ctx.currentTime - g.at;
  g.t0 += (now() - t * 1000 - g.t0) * 0.05; // follow the sound card's clock
  for (const e of g.entries.values()) {
    if (e.p.bleed && t > g.song.lines[0].start - 0.25) { e.p.mic?.endBleed(); e.p.bleed = false; }
    let w = null;
    for (const r of e.scorer.closeLines(t - 0.45)) { e.pop = { ...r, at: t }; w = r.word; }
    const score = e.scorer.score;
    if (w || (score !== e.sent && t - (e.sentAt ?? -9) > 0.4)) {
      e.sent = score; e.sentAt = t;
      if (e.p.conn?.open) e.p.conn.send({ k: 'live', score, word: w });
    }
    e.shown += (score - e.shown) * 0.15;
    e.trail = e.trail.filter((x) => x[0] > t - 4);
    e.fills = e.fills.filter((x) => x.b > t - 4);
  }
  lyrics(t);
  drawStage($('lanes'), g, t);
  if (t > g.end + 0.6) return finish();
  requestAnimationFrame(tick);
}

function lyrics(t) {
  const g = game, L = g.song.lines;
  // Switch lines halfway through the gap, but never more than 1.2 s after a line ends.
  let i = L.findIndex((l, k) => t < (k + 1 < L.length ? Math.min(l.end + 1.2, (l.end + L[k + 1].start) / 2) : Infinity));
  if (i !== g.line) {
    g.line = i;
    $('line1').replaceChildren(...L[i].notes.map((n) => (n.span = el('span', { textContent: n.text.replace('~', ''), className: n.golden ? 'gold' : n.kind === 'free' ? 'free' : '' }))));
    $('line2').textContent = L[i + 1] ? L[i + 1].notes.map((n) => n.text.replace('~', '')).join('') : '';
  }
  for (const n of L[i].notes) n.span.style.backgroundPositionX = `${100 - 100 * Math.max(0, Math.min(1, (t - n.start) / n.dur))}%`;
  const wait = L[i].start - t, gap = L[i].start - (i ? L[i - 1].end : -9);
  $('bar').style.transform = `scaleX(${gap > 2.5 && wait > 0 ? Math.min(1, wait / 4) : 0})`;
  const c = i === 0 && wait > 0 && wait < 3 ? String(Math.ceil(wait)) : '';
  if ($('count').textContent !== c) $('count').textContent = c;
}

function halt() {
  game?.nodes.forEach((n) => { try { n.stop(); } catch { /* already ended */ } });
  try { game?.player?.destroy(); } catch { /* already gone */ }
  $('video').replaceChildren();
}
function finish() {
  const g = game;
  if (g.video) g.pos = g.player?.getCurrentTime?.() || g.pos;
  halt();
  for (const e of g.entries.values()) if (e.p.bleed) { e.p.mic?.endBleed(); e.p.bleed = false; }
  const list = outcome(g).sort((a, b) => b.score - a.score);
  game = null;
  const top = list[0].score, winners = list.filter((x) => x.score === top);
  list.forEach((e) => {
    e.rank = 1 + list.filter((x) => x.score > e.score).length;
    e.p.total += e.score;
    if (list.length > 1 && e.score === top && top > 0) e.p.wins++;
    if (e.p.conn?.open) e.p.conn.send({ k: 'result', score: e.score, rank: e.rank, of: list.length, title: rankTitle(e.score) });
  });
  $('winner').textContent = !top ? 'Nobody sang!' : list.length === 1 ? rankTitle(top) : winners.length > 1 ? "It's a tie!" : `${list[0].p.name} wins!`;
  $('resSong').textContent = `${g.song.title}, ${$('level').selectedOptions[0].textContent.toLowerCase()}`;
  $('podium').replaceChildren(...list.map((e) => {
    const li = el('li', {}, el('span', { className: 'n', textContent: e.rank }), el('b', { textContent: e.p.name }),
      el('small', { textContent: `${rankTitle(e.score)}, ${e.detail}` }), el('span', { className: 's', textContent: e.score.toLocaleString() }), el('i'));
    li.style.setProperty('--c', e.p.color);
    li.lastChild.style.width = `${e.score / 100}%`;
    return li;
  }));
  go('results');
  drawPlayers();
}
function showLobby() {
  halt();
  if (game) for (const e of game.entries.values()) if (e.p.mic) { e.p.mic.endBleed(); e.p.bleed = false; }
  game = null;
  go('lobby');
  for (const p of players.values()) if (p.conn?.open) p.conn.send({ k: 'idle' });
  broadcast();
}

$('start').onclick = start;
$('finish').onclick = () => { if (game?.begun) finish(); };
$('stop').onclick = $('next').onclick = showLobby;
$('again').onclick = () => { if (active().length) start(); else showLobby(); };
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && screen !== 'lobby') showLobby();
});
setInterval(() => {
  if (screen === 'lobby') for (const p of players.values()) if (p.bar) p.bar.style.transform = `scaleX(${Math.min(1, p.level * 5)})`;
}, 90);
// A phone that dies or loses Wi-Fi doesn't say goodbye, but it does go quiet.
setInterval(() => {
  let changed = false;
  for (const p of players.values()) if (p.conn?.open && !p.away && now() - p.seen > 6000) { p.away = true; p.level = 0; changed = true; }
  if (changed) broadcast();
}, 1000);

openRoom();
broadcast();
loadSaved().then((s) => { if (s.length) { songs = [...s, ...songs]; broadcast(); } }).catch(() => {});

// Read-only peek for the automated tests.
window.sofa = { get game() { return game && { t0: game.t0 + performance.timeOrigin, video: game.video, begun: game.begun && game.begun + performance.timeOrigin, notes: (game.song.notes || []).map(({ start, dur, midi }) => ({ start, dur, midi })), intro: game.song.introNotes }; } };
