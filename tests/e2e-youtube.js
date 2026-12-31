// A YouTube song with a stand-in for YouTube's player, so the test is the same every time.
import { SHOTS, check, done, join_, openTv } from './helpers.js';

const stub = `window.YT = { Player: class {
  constructor(el, o) { this.o = o; const f = document.createElement('iframe'); f.srcdoc = '<body style="margin:0;background:#123;color:#fff;font:700 7vw sans-serif;display:grid;place-items:center;height:100vh">karaoke video</body>'; el.replaceWith(f); this.f = f;
    setTimeout(() => { if (o.videoId === 'BLOCKED0000') return o.events.onError({ data: 150 }); o.events.onReady(); }, 50); }
  setVolume(v) { window.ytVolume = v; } playVideo() { setTimeout(() => { this.at = performance.now(); this.end = setTimeout(() => this.o.events.onStateChange({ data: 0 }), 26000); }, 300); }
  getCurrentTime() { return this.at ? Math.min(26, (performance.now() - this.at) / 1000) : 0; } getPlayerState() { return this.at ? 1 : 3; } getDuration() { return 26; }
  destroy() { clearTimeout(this.end); this.f.remove(); } } }; window.onYouTubeIframeAPIReady();`;
const tv = await openTv(), code = await tv.textContent('#code');
await tv.route('https://www.youtube.com/**', (r) => {
  const u = r.request().url();
  if (u.includes('iframe_api')) return r.fulfill({ contentType: 'text/javascript', body: stub });
  if (u.includes('NOEMBED')) return r.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*' }, body: 'Unauthorized' });
  return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { title: u.includes('BLOCKED') ? 'Blocked one' : 'Big 80s Song <b>(Karaoke)</b>' } });
});
const [a, b, table] = await Promise.all(['Thandi', 'Marco', 'Table phone'].map((n) => join_(code, n)));
await tv.click('h1');
const add = async (link, expect) => { await tv.fill('#ytLink', link); await tv.click('#ytAdd'); await tv.waitForFunction((x) => document.getElementById('songMsg').textContent.includes(x), expect); };
await add('https://example.com/x', "isn't a link");
await add('https://youtu.be/NOEMBED0000', 'other sites');
check(true, 'bad and blocked links are explained');
await add('https://youtu.be/BLOCKED0000', 'Added');
await tv.click('#start');
await tv.waitForFunction(() => document.body.dataset.screen === 'lobby' && /other sites/.test(document.getElementById('songMsg').textContent));
check(true, 'a video that refuses to play returns to the song list with the reason');
await a.fill('#ytLink', 'https://www.youtube.com/watch?v=GOODsong123');
await a.click('#ytAdd');
await a.waitForFunction(() => /Added Big 80s/.test(document.getElementById('ytMsg').textContent));
check((await tv.textContent('.song[aria-pressed=true] b')) === 'Big 80s Song <b>(Karaoke)</b>', 'a phone can add a video, and its title is shown as plain text');
await tv.screenshot({ path: `${SHOTS}/yt-lobby.png` });
await a.locator('#ytForm').scrollIntoViewIfNeeded();
await a.screenshot({ path: `${SHOTS}/yt-phone.png` });
await a.click('#go');
await tv.waitForFunction(() => window.sofa.game?.begun, null, { timeout: 15000 });
const t0 = (await tv.evaluate(() => window.sofa.game.begun));
const tune = Array.from({ length: 34 }, (_, i) => ({ midi: [60, 62, 64, 67, 65, 64, 62][i % 7], dur: 0.45, at: t0 + 8500 + i * 500 }));
await a.evaluate((t) => window.voice(t, {}), tune);
await b.evaluate((t) => window.voice(t.map((n, i) => ({ ...n, off: [45, -40, 10, 50, -30][i % 5] })), { cents: (n) => n.off }), tune);
await table.evaluate((t) => window.voice(t, { gain: 0.015 }), Array.from({ length: 50 }, (_, i) => ({ midi: [60, 62, 64, 67][i % 4], dur: 0.45, at: t0 + 200 + i * 500 })));
await tv.waitForTimeout(t0 + 17500 - Date.now());
await tv.screenshot({ path: `${SHOTS}/yt-stage.png` });
await tv.waitForSelector('#results[data-ready]', { timeout: 20000 });
await tv.screenshot({ path: `${SHOTS}/yt-results.png` });
const res = await tv.$$eval('#podium li', (l) => l.map((x) => [x.querySelector('b').textContent, Number(x.querySelector('.s').textContent.replace(/\D/g, '')), x.querySelector('small').textContent]));
console.log(res);
const by = Object.fromEntries(res);
check(by.Thandi > 7500, 'in-tune singer scores high');
check(by.Marco < by.Thandi - 1500, 'out-of-tune singer scores lower');
check(by['Table phone'] < 500, 'a phone that only hears the TV scores next to nothing');
await tv.click('#next');
await tv.click('#start');
await tv.waitForFunction(() => window.sofa.game?.begun);
await tv.click('#finish');
await tv.waitForSelector('#results[data-ready]');
check((await tv.locator('#video iframe').count()) === 0, 'Finish and score ends the video early');
await tv.reload();
await tv.keyboard.press('Enter');
await tv.waitForSelector('.song b:text("Big 80s Song")');
check(true, 'videos are remembered after a reload');
await done();
