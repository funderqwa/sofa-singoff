import { Mic } from './mic.js';
import { cleanCode, makePeer, peerId } from './net.js';

const $ = (id) => document.getElementById(id);
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

let mic, peer, conn, code = '', offset = null, bestRtt = Infinity, retry = 0, wake;
let singing = false, bleedUntil = 0, video = false, queue = [], lobby = null, out = false;
let called = null, songs = [], incoming = [];
let myId = store('sofa-id');
if (!myId) { myId = crypto.randomUUID?.() || String(Math.random()).slice(2); store('sofa-id', myId); }

const show = (name) => {
  document.body.dataset.screen = name;
  for (const s of ['join', 'wait', 'sing', 'done']) $(s).hidden = s !== name;
  scrollTo(0, 0);
};
const say = (msg, bad) => { $('joinMsg').textContent = msg; $('joinMsg').className = bad ? 'bad' : ''; };
const send = (m) => { if (conn?.open) conn.send(m); };

$('name').value = store('sofa-name') || '';
$('room').value = cleanCode(location.hash);
addEventListener('hashchange', () => { $('room').value = cleanCode(location.hash); });

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  code = cleanCode($('room').value);
  if (code.length !== 4) return say('The room code is the 4 letters on the TV.', true);
  store('sofa-name', $('name').value.trim());
  $('joinBtn').disabled = true;
  say('Turning on your mic…');
  try {
    if (!mic) { const m = new Mic(onFrame); await m.start(); mic = m; }
  } catch (err) {
    $('joinBtn').disabled = false;
    return say({
      NotAllowedError: 'The microphone is blocked. Allow it for this site in your browser settings, then try again. If you opened this inside another app, open it in Safari or Chrome.',
      NotFoundError: 'No microphone found on this device.',
      InsecureContext: 'The browser only allows the microphone on a secure address (https). Open the https link shown on the TV.',
    }[err.name] || `Could not start the microphone (${err.name}).`, true);
  }
  say('Joining the room…');
  keepAwake();
  connect();
});

async function keepAwake() {
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* the phone may dim; nothing to do */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && mic) { keepAwake(); mic.ctx.resume(); if (!conn?.open) again(0); }
});

function connect() {
  peer?.destroy();
  const p = (peer = makePeer());
  offset = null; bestRtt = Infinity; conn = null;
  const waiting = () => p === peer && !conn?.open;
  clearTimeout(slow); clearTimeout(hint);
  hint = setTimeout(() => { if (waiting()) explain(p.open); }, 8000);
  slow = setTimeout(() => { if (waiting()) again(500); }, 16000);
  p.on('open', () => {
    clearTimeout(hint);
    hint = setTimeout(() => { if (waiting()) explain(true); }, 7000);
    const c = (conn = p.connect(peerId(code), { serialization: 'json', reliable: true }));
    c.on('open', () => {
      clearTimeout(slow); clearTimeout(hint);
      send({ k: 'hello', id: myId, name: $('name').value.trim() });
      for (let i = 0; i < 8; i++) setTimeout(ping, i * 150);
    });
    c.on('data', (m) => { if (c === conn) onMessage(m); });
    c.on('close', () => { if (c === conn) { mic.live = false; again(); } });
  });
  p.on('error', (e) => {
    if (p !== peer) return;
    if (e.type === 'peer-unavailable' && document.body.dataset.screen === 'join' && retry < 1) { retry++; return again(1500); }
    if (e.type === 'peer-unavailable' && document.body.dataset.screen === 'join') {
      retry = 0;
      clearTimeout(slow); clearTimeout(hint);
      $('joinBtn').disabled = false;
      return say(`No room called ${code}. Check the letters on the TV.`, true);
    }
    again();
  });
}

// Say why it isn't working, while it keeps trying. found: the TV answered, but there is no way through to it.
function explain(found) {
  if (document.body.dataset.screen !== 'join') return;
  $('joinBtn').disabled = false;
  say(found ? 'Found the TV, but this phone can\'t get through to it. Connect both to the same Wi-Fi (not a guest network), and turn off mobile data and any VPN on this phone.' + (/Android/.test(navigator.userAgent) ? ' On Android, also check Settings, Apps, Chrome, Permissions, and allow Nearby devices.' : '') + ' Still trying…'
    : "Can't reach the service that links phones to the TV. Check this phone's internet, and turn off any VPN or ad blocker. Still trying…", true);
}
let timer, slow, hint;
function again(wait = Math.min(6000, 800 * 2 ** retry++)) {
  if (document.body.dataset.screen !== 'join') $('lost').hidden = false;
  else if (retry > 2) explain(!!peer?.open);
  clearTimeout(timer);
  timer = setTimeout(connect, wait);
}

const ping = () => send({ k: 'ping', c: performance.now() });
setInterval(() => { if (conn?.open) ping(); }, 2000);
addEventListener('pagehide', () => conn?.close());

function onMessage(m) {
  switch (m?.k) {
    case 'pong': {
      const now = performance.now(), rtt = now - m.c;
      if (rtt < bestRtt) { bestRtt = rtt; offset = m.s - (m.c + now) / 2; }
      break;
    }
    case 'welcome':
      retry = 0;
      $('lost').hidden = true;
      if (conn !== called) { called = conn; try { peer.call(peerId(code), mic.out.stream); } catch (e) { console.warn(e); } } // silent until a song is on
      $('me').textContent = m.name;
      $('ytAdd').disabled = false;
      document.body.style.setProperty('--c', m.color);
      if (document.body.dataset.screen === 'join' || !m.playing) { singing = mic.live = false; show('wait'); }
      break;
    case 'full': conn = null; peer.destroy(); $('joinBtn').disabled = false; show('join'); say('This room already has 8 singers.', true); break;
    case 'kick': conn = null; peer.destroy(); $('joinBtn').disabled = false; show('join'); say('The TV took you off the list. Join again any time.'); break;
    case 'songs': if (m.i === 0) incoming = []; incoming.push(...m.part); if (incoming.length >= m.of) { songs = incoming; incoming = []; drawLobby(); } break;
    case 'lobby': lobby = m; if (m.songs) songs = m.songs; drawLobby(); break;
    case 'note': $('ytMsg').textContent = m.text; $('ytAdd').disabled = !!m.busy; if (m.ok) $('ytLink').value = ''; break;
    case 'sync': runSync(m.times); break;
    case 'song':
      singing = true;
      mic.live = !!m.voices;
      queue = [];
      bleedUntil = m.firstNote;
      video = !!m.video;
      if (m.firstNote - tvNow() > 900) mic.startBleed(); else { bleedUntil = 0; if (m.gate > 0) mic.gate = m.gate; }
      $('singSong').textContent = m.title;
      $('score').textContent = '0';
      $('word').textContent = video && bleedUntil ? "Don't sing yet: listening to the music…" : 'Hold the phone close, like a real mic';
      show('sing');
      break;
    case 'live':
      $('score').textContent = Number(m.score).toLocaleString();
      if (m.word) $('word').textContent = m.word;
      break;
    case 'result':
      singing = mic.live = false;
      $('place').textContent = m.of > 1 ? `Place ${m.rank} of ${m.of}` : 'Your score';
      $('final').textContent = Number(m.score).toLocaleString();
      $('titleWon').textContent = m.title;
      show('done');
      break;
    case 'idle': singing = mic.live = false; if (['sing', 'done'].includes(document.body.dataset.screen)) show('wait'); break;
  }
}

const tvNow = () => performance.now() + (offset ?? 0);

function onFrame({ t, pitch, rms }) {
  const el = document.body.dataset.screen === 'sing' ? $('sing') : $('wait');
  el.style.setProperty('--v', (0.62 + Math.min(0.38, rms * 3) + (pitch ? 0.08 : 0)).toFixed(3));
  if (bleedUntil && tvNow() > bleedUntil - 250) {
    bleedUntil = 0;
    mic.endBleed(video ? 1.8 : 1.5);
    send({ k: 'gate', g: mic.gate });
    if (video) $('word').textContent = 'Now sing! Hold the phone close';
  }
  if (offset === null) return;
  queue.push([Math.round(t + offset), pitch === null ? null : Math.round(pitch * 100) / 100, Math.round(rms * 1000) / 1000]);
  // While singing, send every 60 ms; in the lobby only the level meter needs it.
  if (queue.length >= (singing ? 2 : 6)) { send({ k: 'f', f: singing ? queue : queue.slice(-1) }); queue = []; }
}

async function runSync(times) {
  $('waitMsg').textContent = 'Quiet please: listening for the TV…';
  const delay = offset === null ? null : await mic.measureDelay(times.map((t) => t - offset));
  $('waitMsg').textContent = delay === null ? "Couldn't hear the TV beeps. Turn it up and try again." : 'In sync with the TV.';
  send({ k: 'synced', delay });
}

function drawLobby() {
  if (!lobby) return;
  const find = $('find').value.trim().toLowerCase();
  $('find').hidden = songs.length <= 12 && !find;
  $('pick').replaceChildren(...songs.filter((s) => !find || s.title.toLowerCase().includes(find)).map((s) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.title;
    b.setAttribute('aria-pressed', s.id === lobby.selected);
    b.onclick = () => send({ k: 'pick', id: s.id });
    li.append(b);
    return li;
  }));
  out = !!lobby.out?.includes(myId);
  $('sit').textContent = out ? "I'm singing the next one" : 'Sit this one out';
  $('go').disabled = !lobby.ready;
}
$('find').oninput = drawLobby;
$('ytForm').onsubmit = (e) => {
  e.preventDefault();
  if (!$('ytLink').value.trim()) return;
  $('ytMsg').textContent = 'Checking the link…';
  $('ytAdd').disabled = true;
  send({ k: 'yt', url: $('ytLink').value.trim().slice(0, 500) });
};
$('sit').onclick = () => send({ k: 'out', out: !out });
$('go').onclick = () => send({ k: 'start' });
$('back').onclick = () => { show('wait'); send({ k: 'next' }); };
