import { builtinSongs } from './songs.js';
import { renderSong } from './synth.js';
import { Scorer, VoiceScorer, title as rankTitle, word } from './scoring.js';
import { readFiles, saveSong, deleteSong, loadSaved } from './ultrastar.js';
import { Mic, SYNC_HZ } from './mic.js';
import { drawStage, drawVoices } from './stage.js';
import { lookUp, lookUpPlaylist, openPlayer, parsePlaylist, parseYouTube } from './youtube.js';
import { drawScene } from './scenes.js';
import { Voices } from './voices.js';
import { makePeer, newCode, peerId } from './net.js';

const $ = (id) => document.getElementById(id);
const COLORS = ['#54c7ff', '#ffc83d', '#6be39a', '#ff8fc0', '#ff9a4d', '#c3a6ff', '#fff1d6', '#c6e94a'];
const LISTEN = 8000; // ms at the start of a video when phones measure how loud the TV is
const MAX = 8, DEFAULT_DELAY = 140; // ms from the TV's speakers to a phone's reading, until measured
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const mem = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem('sofa-' + k)) : localStorage.setItem('sofa-' + k, JSON.stringify(v)); } catch { return null; } };

const savedVideos = mem('youtube');
let songs = [...(Array.isArray(savedVideos) ? savedVideos : []), ...builtinSongs()], selected = songs[0].id, code, peer, ctx, bandGain, guideGain, voices, tape = null, game = null, screen = 'splash', starting = false;
const players = new Map(); // id -> {id, name, color, conn, out, delay, wins, total, level}
const now = () => performance.now();

// ---------- sound ----------
function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' });
    bandGain = ctx.createGain(); guideGain = ctx.createGain();
    bandGain.connect(ctx.destination); guideGain.connect(ctx.destination);
    voices = new Voices(ctx, [bandGain, guideGain]);
    for (const p of players.values()) plug(p);
    volumes();
  }
  return ctx.resume();
}
function volumes() {
  if (ctx) { bandGain.gain.value = $('volBand').value / 100; guideGain.gain.value = $('volGuide').value / 100; voices.bus.gain.value = ($('volVoice').value / 100) * 1.6; }
  game?.player?.setVolume?.(Number($('volBand').value));
  mem('vol', [$('volBand').value, $('volGuide').value, $('volVoice').value]);
}
function plug(p) {
  p.unplug?.();
  p.unplug = voices && p.stream ? voices.plug(p.stream, !p.mic) : null;
}
function chime(notes, gap = 0.11) {
  if (!ctx) return;
  notes.forEach((m, i) => [0, 12].forEach((up) => {
    const at = ctx.currentTime + 0.03 + i * gap, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((m + up - 69) / 12);
    g.gain.setValueAtTime(up ? 0.05 : 0.16, at); g.gain.exponentialRampToValueAtTime(0.0005, at + (i === notes.length - 1 ? 1.2 : 0.4));
    o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 1.3);
  }));
}
const vol = mem('vol');
if (vol) { $('volBand').value = vol[0]; $('volGuide').value = vol[1]; if (vol[2] !== undefined) $('volVoice').value = vol[2]; }
$('volBand').oninput = $('volGuide').oninput = $('volVoice').oninput = volumes;
$('level').value = mem('level') || 'easy';
$('level').onchange = () => mem('level', $('level').value);
// Browsers keep sound off until someone clicks, so a phone can only press Start after that.
let unlocked = false;
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { audio().then(() => { if (!unlocked) { unlocked = true; broadcast(); } }); });

// ---------- room ----------
let netText = '';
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
  netText = local ? 'Only this computer can open this address. Put the site online so phones can join.' : 'Room is open';
  p.on('open', () => { $('net').textContent = netText; });
  p.on('connection', accept);
  p.on('call', (call) => {
    const who = () => [...players.values()].find((x) => x.conn?.peer === call.peer);
    if (!who()) return call.close(); // only singers in the room
    call.on('stream', (s) => {
      const me = who();
      if (!me || me.stream === s) return;
      for (const r of call.peerConnection.getReceivers()) { try { r.jitterBufferTarget = 0; r.playoutDelayHint = 0; } catch { /* the browser decides */ } }
      me.stream = s;
      plug(me);
    });
    call.answer();
  });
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
  setTimeout(() => { if (!conn.open && !me) $('net').textContent = "A phone found this room but can't get through. Connect it to the same Wi-Fi as this screen, not a guest network, with mobile data and VPN off."; }, 7000);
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
      $('net').textContent = netText;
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
  conn.on('close', () => { if (me?.conn === conn) { me.conn = null; me.level = 0; me.unplug?.(); me.unplug = me.stream = null; broadcast(); } });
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
  else if (m.k === 'yt') {
    const tell = (r) => { if (p.conn?.open) p.conn.send({ k: 'note', ...r }); };
    addVideo(String(m.url), (text) => tell({ text, busy: true })).then(tell);
  }
  else if (m.k === 'next' && screen === 'results') showLobby();
  else if (screen !== 'lobby') return;
  else if (m.k === 'pick' && songs.some((s) => s.id === m.id)) { selected = m.id; broadcast(); }
  else if (m.k === 'out') { p.out = !!m.out; broadcast(); }
  else if (m.k === 'start') start();
}

const here = (p) => !!p.mic || (!!p.conn?.open && !p.away);
const active = () => [...players.values()].filter((p) => !p.out && here(p));
// One message can hold about 16 KB, so a long song list goes out in parts, and only when it changed.
function sendSongs(conn) {
  if (conn.songs === songs) return;
  conn.songs = songs;
  for (let i = 0; i < songs.length; i += 20) conn.send({ k: 'songs', i, of: songs.length, part: songs.slice(i, i + 20).map((s) => ({ id: s.id, title: s.title.slice(0, 90) })) });
}
function broadcast() {
  drawPlayers(); drawSongs();
  const msg = {
    k: 'lobby', selected,
    out: [...players.values()].filter((p) => p.out).map((p) => p.id), ready: unlocked && active().length > 0,
  };
  for (const p of players.values()) if (p.conn?.open) { sendSongs(p.conn); p.conn.send(msg); }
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
  p.unplug?.();
  players.delete(p.id);
  $('localMic').disabled = players.has('local');
  broadcast();
}
function drawSongs() {
  const find = $('find').value.trim().toLowerCase(), counts = new Map();
  $('find').hidden = songs.length <= 12 && !find;
  for (const s of songs) if (s.from) counts.set(s.from.id, (counts.get(s.from.id) || 0) + 1);
  const shown = songs.filter((s) => !find || `${s.title} ${s.artist}`.toLowerCase().includes(find));
  let group = null;
  const rows = shown.flatMap((s) => {
    const b = el('button', { type: 'button', className: 'song', onclick: () => { selected = s.id; broadcast(); } }, el('b', { textContent: s.title }), el('span', { textContent: s.artist }));
    b.setAttribute('aria-pressed', s.id === selected);
    const li = el('li', {}, b), g = s.from?.id ?? null, head = [];
    if (g !== group) {
      group = g;
      head.push(g ? el('li', { className: 'list' }, el('b', { textContent: s.from.title }), el('span', { textContent: `${counts.get(g)} songs` }), el('button', { type: 'button', textContent: 'Remove playlist', onclick: () => removeWhere((x) => x.from?.id === g) }))
        : el('li', { className: 'list' }, el('b', { textContent: 'More songs' })));
    }
    if (!s.builtin) li.append(el('button', { type: 'button', className: 'del', textContent: '×', ariaLabel: `Remove ${s.title}`, onclick: () => { songs = songs.filter((x) => x !== s); if (s.yt && !s.lines) keepVideos(); else deleteSong(s.id).catch(() => {}); if (selected === s.id) selected = songs[0].id; broadcast(); } }));
    return [...head, li];
  });
  $('songList').replaceChildren(...(rows.length ? rows : [el('li', { className: 'list', textContent: 'No songs match that search.' })]));
}
$('find').oninput = drawSongs;
function removeWhere(test) {
  songs = songs.filter((x) => !test(x));
  if (!songs.some((s) => s.id === selected)) selected = songs[0].id;
  $('find').value = '';
  keepVideos();
  broadcast();
}
const MAX_VIDEOS = 400;
const keepVideos = () => mem('youtube', songs.filter((s) => s.yt && !s.lines));
async function addVideo(link, say = () => {}) {
  try {
    const list = parsePlaylist(link), one = parseYouTube(link);
    if (list && !one) return await addPlaylist(list, say);
    if (songs.filter((s) => s.yt).length >= MAX_VIDEOS) throw new Error('The list is full. Remove some videos first.');
    const s = await lookUp(link);
    songs = [s, ...songs.filter((x) => x.id !== s.id)];
    if (screen === 'lobby') selected = s.id;
    keepVideos();
    broadcast();
    return { ok: true, text: `Added ${s.title}.${list && !/^RD/.test(list) ? " For the whole playlist, copy the link from the playlist's own page." : ''}` };
  } catch (e) { return { ok: false, text: e.message }; }
}
async function addPlaylist(list, say) {
  say('Opening the playlist…');
  const { name, songs: got, skipped } = await lookUpPlaylist(list, (n, of) => say(`Checking the songs: ${n} of ${of}`));
  const rest = songs.filter((s) => s.from?.id !== list), have = new Set(rest.map((s) => s.id)); // adding it again refreshes it
  const room = MAX_VIDEOS - rest.filter((s) => s.yt).length, fresh = got.filter((s) => !have.has(s.id)), add = fresh.slice(0, Math.max(0, room));
  if (fresh.length && !add.length) throw new Error('The list is full. Remove some videos first.');
  songs = [...add, ...rest];
  if (screen === 'lobby') selected = (add[0] || got[0]).id;
  $('find').value = '';
  keepVideos();
  broadcast();
  const n = (x) => `${x} ${x === 1 ? 'song' : 'songs'}`;
  return { ok: true, text: [add.length ? `Added ${n(add.length)} from ${name}.` : `You already have every song in ${name}.`,
    skipped ? `Skipped ${n(skipped)} that can't be played on other sites.` : '', fresh.length > add.length ? 'The list is full, so the rest were left out.' : ''].filter(Boolean).join(' ') };
}
$('ytForm').onsubmit = async (e) => {
  e.preventDefault();
  if (!$('ytLink').value.trim()) return;
  $('ytAdd').disabled = true;
  $('songMsg').textContent = 'Checking the link…';
  const r = await addVideo($('ytLink').value, (text) => { $('songMsg').textContent = text; });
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
  p.stream = mic.out.stream;
  await audio();
  plug(p);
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
  for (const gap of [0, 0.7, 1.7, 2.3, 3.5, 4.4]) {
    const at = t0 + gap, o = ctx.createOscillator(), g = ctx.createGain();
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
  // Done when every phone has answered; a cast screen can take four more seconds.
  const began = now(), wait = setInterval(() => {
    if (now() - began < 10800 && who.some((p) => p.syncing === true)) return;
    clearInterval(wait);
    $('sync').disabled = false;
    const ok = who.filter((p) => p.syncing === 'ok'), late = Math.max(0, ...ok.map((p) => p.delay)) / 1000;
    $('syncMsg').textContent = late > 0.45 ? `This screen is ${late.toFixed(1)} seconds behind. Casting or mirroring does that. For no lag, use an HDMI cable or open the game in the TV's own browser. Voices stay off until then.`
      : ok.length === who.length ? 'Everyone is in sync.' : `${ok.length} of ${who.length} in sync. For the rest, turn the TV up, hold the phone out and try again.`;
    who.forEach((p) => { p.syncing = false; });
    drawPlayers();
  }, 200);
};
function synced(p, delay) {
  if (p.syncing && delay === null) p.syncing = 'no';
  if (!p.syncing || typeof delay !== 'number' || !(delay >= 0 && delay <= 4200)) return;
  p.delay = delay;
  p.syncing = 'ok';
}

// ---------- keeping up on slow screens ----------
// When frames come late, draw less: a smaller background, then a still one. Late
// drawing also holds up the phones' messages, so this is what keeps the bars live.
const LOOKS = [
  { scene: 1, every: 2, wide: 1920 }, { scene: 0.5, every: 4, wide: 1280 }, { scene: 0.5, every: 0, wide: 960 }, { scene: 0.5, every: 0, wide: 800, half: true },
];
const pace = { look: Math.max(0, Math.min(3, (mem('look') || 0) - 1)), gaps: [], last: 0, before: null, fixed: false, n: 0 };
function keepPace() {
  const T = now(), gap = T - pace.last;
  pace.last = T; pace.n++;
  if (gap > 1000 || pace.fixed) return;
  pace.gaps.push(gap);
  if (pace.gaps.length < 40) return;
  const mid = pace.gaps.sort((a, b) => a - b)[20];
  pace.gaps = [];
  if (pace.before && mid > pace.before * 0.85) { pace.look = pace.from; pace.fixed = true; mem('look', pace.look); return; } // no help: the screen itself is slow, or 30 Hz
  pace.before = null;
  if (mid > 25 && pace.look < 3) { pace.before = mid; pace.from = pace.look; pace.look++; }
  mem('look', pace.look);
}
const lagging = () => Math.max(0, ...active().map((p) => p.delay || 0)) > 450;

// ---------- the song ----------
function go(name) {
  screen = name;
  document.body.dataset.screen = name;
  for (const s of ['splash', 'lobby', 'stage', 'results']) $(s).hidden = s !== name;
}
const firstNote = () => (game.video ? game.begun + LISTEN : game.t0 + (game.song.lines[0].start + game.nudge) * 1000);
const songMessage = (p) => ({ k: 'song', title: game.song.title, video: !!game.video, voices: $('volVoice').value > 0 && !lagging(), gate: p?.gate, firstNote: firstNote() });
const nudges = mem('nudge') || {};
const entriesFor = (make) => new Map(active().slice(0, MAX).map((p) => [p.id, { p, scorer: make(), trail: [], fills: [], miss: [], pop: null, shown: 0, score: 0 }]));
function callIn(g) {
  for (const { p } of g.entries.values()) {
    if (p.mic) { p.mic.live = $('volVoice').value > 0 && !lagging(); p.mic.startBleed(); p.bleed = true; } else if (p.conn?.open) p.conn.send(songMessage(p));
  }
}
function startTape() {
  tape = null;
  if ($('volVoice').value > 0) voices.record(DEFAULT_DELAY + 80);
}

async function start() {
  if (starting || screen === 'stage' || screen === 'splash' || !active().length) return;
  const song = songs.find((s) => s.id === selected) || songs[0];
  starting = true;
  $('start').disabled = true;
  $('start').textContent = 'Getting ready…';
  try {
    for (const p of players.values()) p.gate = 0;
    stopReplay();
    await audio();
    if (song.yt) return await startVideo(song);
    let buf = song.cache;
    if (!buf) {
      buf = song.builtin ? await renderSong(song) : { band: await ctx.decodeAudioData(await song.audio.arrayBuffer()) };
      for (const s of songs) s.cache = null; // decoded audio is big: keep one song
      song.cache = buf;
    }
    const lead = Math.max(1.2, 3.5 - song.lines[0].start), at = ctx.currentTime + lead;
    let bandOut = bandGain;
    if (song.builtin) { bandOut = ctx.createDynamicsCompressor(); bandOut.connect(bandGain); }
    const nodes = [[buf.band, bandOut], [buf.guide, guideGain]].filter(([b]) => b).map(([b, g]) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(g);
      s.start(at);
      return s;
    });
    game = {
      song, at, nodes, t0: now() + lead * 1000, line: -1, nudge: nudges[song.id] || 0,
      end: Math.min(song.duration ?? Infinity, Math.max(song.lines.at(-1).end + 4, 0)),
      entries: entriesFor(() => new Scorer(song, $('level').value)),
    };
    $('nowTitle').textContent = song.title;
    $('nowArtist').textContent = song.artist;
    layout(false, song.lines);
    if (song.video) {
      const f = $('film');
      f.src = filmUrl = URL.createObjectURL(song.video);
      f.hidden = false; $('scene').hidden = true;
      f.onerror = () => { f.hidden = true; $('scene').hidden = false; }; // this browser can't show it: draw one instead
    }
    go('stage');
    callIn(game);
    startTape();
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

// player: YouTube's own player is on screen, so nothing is drawn over it. words: we have the lyrics.
let filmUrl = null;
function layout(player, words) {
  document.body.classList.toggle('video', player);
  document.body.classList.toggle('words', !!words);
  $('video').hidden = $('finish').hidden = !player;
  $('film').hidden = true;
  $('scene').hidden = player;
  $('lyrics').hidden = !words;
  $('line1').textContent = $('line2').textContent = '';
  $('curtain').className = '';
  void $('curtain').offsetWidth; // restart the opening
  $('curtain').className = 'open';
  $('count').textContent = '';
}
async function startVideo(song) {
  const g = (game = {
    song, video: !song.lines, nodes: [], begun: 0, pos: 0, moved: 0, running: false, asked: now(), line: -1, nudge: nudges[song.id] || 0,
    end: song.lines ? song.lines.at(-1).end + 4 : Infinity,
    entries: entriesFor(() => (song.lines ? new Scorer(song, $('level').value) : new VoiceScorer($('level').value))),
  });
  $('nowTitle').textContent = song.title;
  $('nowArtist').textContent = '';
  layout(true, song.lines);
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
  if (!g?.player) return;
  const T = now(), pos = g.player.getCurrentTime?.() ?? 0;
  if (pos !== g.pos) {
    // YouTube reports its position a few times a second; smooth it into a steady clock.
    const est = T - pos * 1000;
    g.t0 = g.t0 === undefined || Math.abs(est - g.t0) > 400 ? est : g.t0 + (est - g.t0) * 0.1;
    g.pos = pos; g.moved = T;
  }
  g.running = g.player.getPlayerState?.() === 1 && pos > 0 && T - g.moved < 1000; // not in ads, pauses or buffering
  if (g.running && !g.begun) {
    g.begun = T;
    callIn(g);
    startTape();
  }
  if (!g.video) {
    if (!g.begun) $('nowArtist').textContent = T - g.asked > 6000 ? 'Ad playing? The song starts after it. If the video is stopped, press play' : 'Loading the video…';
    else if (!g.titled) { g.titled = true; $('nowArtist').textContent = g.song.artist; }
    if (g.running && step(g, (T - g.t0) / 1000)) return finish();
    return requestAnimationFrame(tickVideo);
  }
  const t = g.begun ? (T - g.begun) / 1000 : 0, list = [...g.entries.values()];
  $('nowArtist').textContent = !g.begun ? (T - g.asked > 6000 ? 'Ad playing? The song starts after it. If the video is stopped, press play' : 'Loading the video…') : T < g.begun + LISTEN ? "Don't sing yet: the phones are listening to the music" : '';
  const longest = Math.max(...list.map((e) => e.scorer.voiced));
  for (const e of list) {
    if (e.p.bleed && T > g.begun + LISTEN - 250) { e.p.mic?.endBleed(1.8); e.p.bleed = false; }
    const r = e.scorer.check(t);
    if (r) { e.pop = { ...r, at: t }; e.rating = rankTitle(e.scorer.accuracy * 10000); }
    e.score = e.scorer.score(g.player.getDuration?.() || 240, longest);
    if (r || (e.score !== e.sent && t - (e.sentAt ?? -9) > 0.4)) {
      e.sent = e.score; e.sentAt = t;
      if (e.p.conn?.open) e.p.conn.send({ k: 'live', score: e.score, word: r?.word });
    }
    e.shown += (e.score - e.shown) * 0.15;
    e.trail = e.trail.filter((x) => x[0] > t - 6.2);
  }
  keepPace();
  if (!LOOKS[pace.look].half || pace.n % 2) drawVoices($('lanes'), g, t, LOOKS[pace.look].wide);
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
  if (game.player && !game.running) return; // an ad, a pause or buffering
  const s = (t - game.t0 - (p.delay ?? DEFAULT_DELAY)) / 1000 - game.nudge;
  const r = e.scorer.frame(s, pitch);
  if (!r) return;
  if (r.hit) {
    const last = e.fills.at(-1);
    if (last && last.note === r.note && s - last.b < 0.12) last.b = s; else e.fills.push({ note: r.note, a: s - r.dt, b: s });
  } else {
    const m = Math.round(r.pitch), last = e.miss.at(-1);
    if (last && last.m === m && s - last.b < 0.12) last.b = s; else e.miss.push({ m, a: s - r.dt, b: s });
  }
}

function tick() {
  if (!game || game.asked) return;
  const g = game, t = ctx.currentTime - g.at;
  g.t0 += (now() - t * 1000 - g.t0) * 0.05; // follow the sound card's clock
  if ($('film').hidden) { const look = LOOKS[pace.look]; if (g.drawn !== look || (look.every && pace.n % look.every === 0)) { g.drawn = look; drawScene($('scene'), g.song, t, look.scene); } } else {
    const f = $('film'), want = t + g.song.videoGap;
    if (want >= 0 && f.paused && !f.ended) f.play().catch(() => {});
    if (want >= 0 && f.readyState > 1 && Math.abs(f.currentTime - want) > 0.25 && want < f.duration && now() - (g.sought || 0) > 1500) { g.sought = now(); f.currentTime = want; }
  }
  if (step(g, t)) return finish();
  requestAnimationFrame(tick);
}

// One frame of a song with notes, whatever is playing it. True when the song is over.
function step(g, clock) {
  const t = clock - g.nudge;
  for (const e of g.entries.values()) {
    if (e.p.bleed && t > g.song.lines[0].start - 0.25) { e.p.mic?.endBleed(); e.p.bleed = false; }
    let w = null;
    for (const r of e.scorer.closeLines(t - Math.max(0.45, 0.31 + (e.p.delay ?? 0) / 1000))) { e.pop = { ...r, at: t }; w = r.word; e.rating = rankTitle(e.scorer.average * 10000); }
    const score = (e.score = e.scorer.score);
    if (w || (score !== e.sent && t - (e.sentAt ?? -9) > 0.4)) {
      e.sent = score; e.sentAt = t;
      if (e.p.conn?.open) e.p.conn.send({ k: 'live', score, word: w });
    }
    e.shown += (score - e.shown) * 0.15;
    e.miss = e.miss.filter((x) => x.b > t - 20);
    e.fills = e.fills.filter((x) => x.b > t - 20);
  }
  lyrics(t);
  keepPace();
  if (!LOOKS[pace.look].half || pace.n % 2) drawStage($('lanes'), g, t, LOOKS[pace.look].wide);
  $('through').style.transform = `scaleX(${Math.max(0, Math.min(1, t / g.end))})`;
  return t > g.end + 0.6;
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
  $('film').pause(); $('film').onerror = null; $('film').removeAttribute('src');
  if (filmUrl) { URL.revokeObjectURL(filmUrl); filmUrl = null; }
  for (const p of players.values()) if (p.mic) p.mic.live = false;
}
function finish() {
  const g = game;
  voices?.keep((url) => { tape = url; $('replay').hidden = false; });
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
  $('replay').hidden = true;
  $('replay').textContent = g.player ? 'Hear our voices' : 'Hear it back';
  $('podium').replaceChildren(...list.map((e) => {
    const li = el('li', {}, el('span', { className: 'n', textContent: e.rank }), el('b', { textContent: e.p.name }),
      el('small', {}, el('strong', { textContent: rankTitle(e.score) }), ` ${e.detail}`), el('span', { className: 's', textContent: e.score.toLocaleString() }), el('i'));
    li.style.setProperty('--c', e.p.color);
    return li;
  }));
  go('results');
  drawPlayers();
  reveal(list);
}
// Scores climb together, then the winner is announced.
function reveal(list) {
  const rows = [...$('podium').children], t0 = now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 2200;
  delete $('results').dataset.ready;
  (function climb() {
    if (screen !== 'results') return;
    const k = Math.min(1, (now() - t0) / ms), top = list[0].score * (1 - (1 - k) ** 2);
    list.forEach((e, i) => { const s = k === 1 ? e.score : Math.min(e.score, Math.round(top)); rows[i].querySelector('.s').textContent = s.toLocaleString(); rows[i].lastChild.style.width = `${s / 100}%`; });
    if (k < 1) return requestAnimationFrame(climb);
    $('results').dataset.ready = '1';
    chime(list[0].score >= 6000 ? [60, 64, 67, 72, 76, 79] : list[0].score >= 2000 ? [60, 64, 67, 72] : [64, 62, 60, 55], 0.12);
  })();
}
const heard = new Audio();
function stopReplay() {
  if (!heard.src) return;
  heard.pause(); heard.removeAttribute('src');
  $('replay').textContent = $('replay').dataset.name;
}
heard.onended = stopReplay;
$('replay').onclick = () => {
  if (heard.src) return stopReplay();
  $('replay').dataset.name = $('replay').textContent;
  heard.src = tape;
  heard.play().catch(stopReplay);
  $('replay').textContent = 'Stop';
};
function showLobby() {
  halt();
  stopReplay();
  voices?.drop();
  if (game) for (const e of game.entries.values()) if (e.p.mic) { e.p.mic.endBleed(); e.p.bleed = false; }
  game = null;
  go('lobby');
  for (const p of players.values()) if (p.conn?.open) p.conn.send({ k: 'idle' });
  broadcast();
}

async function begin() {
  if (screen !== 'splash') return;
  go('lobby');
  await audio();
  chime([55, 60, 64, 67, 72]);
}
$('splash').onclick = begin;
$('start').onclick = start;
$('finish').onclick = () => { if (game?.begun) finish(); };
$('stop').onclick = $('next').onclick = showLobby;
$('again').onclick = () => { if (active().length) start(); else showLobby(); };
addEventListener('keydown', (e) => {
  if (screen === 'splash') { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) begin(); return; }
  if (e.key === 'Escape' && screen !== 'lobby') showLobby();
  // Lyrics early or late on your own song? Shift them, and remember it.
  if (screen === 'stage' && game?.song.lines && !game.song.builtin && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    game.nudge = nudges[game.song.id] = Math.round((game.nudge + (e.key === 'ArrowRight' ? 0.05 : -0.05)) * 100) / 100;
    mem('nudge', nudges);
    $('nowArtist').textContent = `Lyrics ${Math.abs(game.nudge).toFixed(2)} s ${game.nudge < 0 ? 'earlier' : 'later'}`;
  }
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
window.sofa = { get look() { return pace.look; }, get delays() { return [...players.values()].map((p) => p.delay); }, get voices() { return voices; }, get tape() { return tape; }, get game() { return game && { t0: game.t0 + performance.timeOrigin, video: game.video, begun: game.begun && game.begun + performance.timeOrigin, notes: (game.song.notes || []).map(({ start, dur, midi }) => ({ start, dur, midi })), intro: game.song.introNotes }; } };
