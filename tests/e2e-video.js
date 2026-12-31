// Your own songs with a video behind them: from a file, and from a YouTube link in the .txt.
import { readFile } from 'node:fs/promises';
import { SHOTS, check, done, join_, openTv } from './helpers.js';

const stub = `window.YT = { Player: class {
  constructor(el, o) { this.o = o; const f = document.createElement('iframe'); f.srcdoc = '<body style="margin:0;background:#123;color:#fff;font:700 7vw sans-serif;display:grid;place-items:center;height:100vh">karaoke video</body>'; el.replaceWith(f); this.f = f;
    setTimeout(() => { if (o.videoId === 'BLOCKED0000') return o.events.onError({ data: 150 }); o.events.onReady(); }, 50); }
  setVolume(v) { window.ytVolume = v; } playVideo() { setTimeout(() => { this.at = performance.now(); this.end = setTimeout(() => this.o.events.onStateChange({ data: 0 }), 26000); }, 300); }
  getCurrentTime() { return this.at ? Math.min(26, (performance.now() - this.at) / 1000) : 0; } getPlayerState() { return this.at ? 1 : 3; } getDuration() { return 26; }
  destroy() { clearTimeout(this.end); this.f.remove(); } } }; window.onYouTubeIframeAPIReady();`;
const tv = await openTv(), code = await tv.textContent('#code');
await tv.route('https://www.youtube.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: stub }));
const phone = await join_(code, 'Thandi');
const tune = [0, 2, 4, 5, 7, 5, 4, 2], sheet = (head, gap) => `#TITLE:${head[0]}\n#ARTIST:Us\n${head[1]}\n#BPM:120\n#GAP:${gap}\n${tune.map((p, i) => `${i === 3 ? '*' : ':'} ${i * 4 + (i > 3 ? 4 : 0)} 4 ${p} ${['Sing ', 'it ', 'loud ', 'now, ', 'all ', 'a', 'long ', 'now'][i]}${i === 3 ? '\n- 17' : ''}`).join('\n')}\nE\n`;
const file = (name, text) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
const clip = { name: 'clip.webm', mimeType: 'video/webm', buffer: await readFile(new URL('./media/clip.webm', import.meta.url)) };
await tv.setInputFiles('#files', [file('a.txt', sheet(['File song', '#VIDEO:clip.webm'], 1500)), clip]);
await tv.waitForFunction(() => /Added 1 song/.test(document.getElementById('songMsg').textContent));

const perform = async (shot) => {
  await tv.click('#start');
  await tv.waitForFunction(() => window.sofa.game && (!('begun' in window.sofa.game) || window.sofa.game.begun !== 0) && Number.isFinite(window.sofa.game.t0), null, { timeout: 15000 });
  const g = await tv.evaluate(() => window.sofa.game);
  await phone.evaluate((t) => window.voice(t, {}), g.notes.map((n) => ({ midi: n.midi, dur: n.dur, at: g.t0 + n.start * 1000 })));
  await tv.waitForTimeout(Math.max(0, g.t0 + g.notes[3].start * 1000 + 350 - Date.now()));
  await tv.screenshot({ path: `${SHOTS}/${shot}.png` });
  return g;
};
await perform('own-video');
const film = await tv.evaluate(() => { const f = document.getElementById('film'), g = window.sofa.game; return { hidden: f.hidden, paused: f.paused, off: f.currentTime - (performance.timeOrigin + performance.now() - g.t0) / 1000 }; });
console.log(film);
check(!film.hidden && !film.paused && Math.abs(film.off) < 0.4, 'the video file plays behind the bars, in time with the music');
const score = async () => { await tv.waitForSelector('#results[data-ready]', { timeout: 25000 }); return Number((await tv.textContent('#podium .s')).replace(/\D/g, '')); };
let s = await score();
check(s > 7500, `good singing scores high over a video file (${s})`);
await tv.click('#next');

await tv.setInputFiles('#files', [file('b.txt', sheet(['Link song', '#VIDEO:v=GOODsong123,co=x.jpg'], 2500))]);
await tv.waitForFunction(() => document.querySelector('.song[aria-pressed=true] b').textContent === 'Link song', null, { timeout: 5000 });
check(true, 'a .txt with a YouTube link needs no audio file');
await perform('youtube-notes');
const over = await tv.evaluate(() => { const v = document.querySelector('#video iframe').getBoundingClientRect(), l = document.getElementById('lanes').getBoundingClientRect(), y = document.getElementById('lyrics').getBoundingClientRect(); return l.top >= v.bottom - 1 && y.top >= l.bottom - 1; });
check(over, "bars and lyrics sit below YouTube's player, not on top of it");
await tv.keyboard.press('ArrowRight');
check(/0\.05 s later/.test(await tv.textContent('#nowArtist')), 'lyrics can be nudged');
s = await score();
check(s > 6500, `good singing scores high with a YouTube video (${s})`);
await tv.reload();
await tv.keyboard.press('Enter');
await tv.waitForFunction(() => /File song/.test(document.getElementById('songList').textContent) && /Link song/.test(document.getElementById('songList').textContent));
check(true, 'both are remembered after a reload');
await done();
