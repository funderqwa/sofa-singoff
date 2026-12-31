// Whole YouTube playlists, with a stand-in for YouTube.
import { SHOTS, check, done, join_, openTv } from './helpers.js';

const LIST = 'PLgoodgoodgoodgood', SHUT = 'PLshutshutshutshut', GONE = 'PLgonegonegonegone', url = (l) => `https://www.youtube.com/playlist?list=${l}`;
const ids = Array.from({ length: 150 }, (_, i) => (i % 50 === 7 ? `NOEMBED${String(i).padStart(4, '0')}` : `song000${String(i).padStart(4, '0')}`));
const stub = `window.YT = { Player: class {
  constructor(el, o) { this.o = o; this.list = o.playerVars.list; this.f = document.createElement('iframe'); this.f.srcdoc = 'video'; el.replaceWith(this.f);
    setTimeout(() => { if (this.list === '${SHUT}') return o.events.onError({ data: 150 }); if (this.list) this.ids = ${JSON.stringify(ids)}; o.events.onReady?.(); }, 100); }
  getPlaylist() { return this.ids; } setVolume() {} playVideo() { this.at = performance.now(); } getCurrentTime() { return this.at ? (performance.now() - this.at) / 1000 : 0; } getPlayerState() { return this.at ? 1 : 3; } getDuration() { return 60; }
  destroy() { this.f.remove(); } } }; window.onYouTubeIframeAPIReady();`;
const tv = await openTv(), code = await tv.textContent('#code');
const cors = { 'access-control-allow-origin': '*' };
await tv.route('https://www.youtube.com/**', (r) => {
  const u = decodeURIComponent(r.request().url());
  if (u.includes('iframe_api')) return r.fulfill({ contentType: 'text/javascript', body: stub });
  if (u.includes(GONE)) return r.fulfill({ status: 404, headers: cors, body: 'Not Found' });
  if (u.includes('NOEMBED')) return r.fulfill({ status: 401, headers: cors, body: 'Unauthorized' });
  if (u.includes('playlist?list=')) return r.fulfill({ headers: cors, json: { title: '80s <i>night</i>' } });
  // Long titles in a three-byte script: the whole list is far too big for one message to a phone
  return r.fulfill({ headers: cors, json: { title: `Song ${Number(/song000(\d+)/.exec(u)?.[1] ?? 999)} ${'カラオケ'.repeat(20)}` } });
});
const phone = await join_(code, 'Thandi');
const msg = (x) => tv.waitForFunction((t) => document.getElementById('songMsg').textContent.includes(t), x, { timeout: 15000 });
const add = async (link, expect) => { await tv.fill('#ytLink', link); await tv.click('#ytAdd'); await msg(expect); };
await add(url(GONE), "can't find that playlist");
await add(url(SHUT), "doesn't let other sites open this playlist");
await add(url('RDsomething123'), "mix YouTube makes");
await add(url('WL'), 'private to your YouTube account');
await tv.setViewportSize({ width: 1280, height: 720 });
const clear = () => tv.evaluate(() => { const m = document.getElementById('songMsg').getBoundingClientRect(), f = document.querySelector('#lobby footer').getBoundingClientRect(), l = document.getElementById('songList').getBoundingClientRect(); return m.height > 0 && m.bottom <= f.top && l.bottom <= f.top + 1; });
check(await clear(), 'the message is in view on a small screen');
check(true, 'playlists that cannot be opened are explained');

await phone.fill('#ytLink', url(LIST));
await phone.click('#ytAdd');
await phone.waitForFunction(() => /Added 147 songs from 80s/.test(document.getElementById('ytMsg').textContent), null, { timeout: 15000 });
console.log(await phone.textContent('#ytMsg'));
check(/Skipped 3 songs/.test(await phone.textContent('#ytMsg')), 'a phone can add a playlist, and blocked videos are skipped');
await phone.waitForFunction(() => document.querySelectorAll('#pick li').length === 155, null, { timeout: 5000 });
check(await tv.locator('#songList .song').count() === 155, 'TV and phone both show all 155 songs');
check((await tv.textContent('#songList .list b')) === '80s <i>night</i>' && (await tv.locator('.offstage').count()) === 0, 'the playlist name is plain text, and the helper player is gone');
check(/^Song 0 /.test(await tv.textContent('.song[aria-pressed=true] b')) && /^Song 1 /.test(await tv.textContent('#songList .song >> nth=1')), 'songs keep the playlist order');
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.screenshot({ path: `${SHOTS}/pl-tv.png` });
await phone.locator('#find').scrollIntoViewIfNeeded();
await phone.screenshot({ path: `${SHOTS}/pl-phone.png` });

await phone.fill('#find', 'song 123 ');
await phone.waitForFunction(() => document.querySelectorAll('#pick li').length === 1);
await phone.click('#pick button');
await tv.waitForFunction(() => /^Song 123 /.test(document.querySelector('.song[aria-pressed=true] b')?.textContent));
await phone.click('#go');
await tv.waitForFunction(() => window.sofa.game?.begun, null, { timeout: 15000 });
check(/^Song 123 /.test(await tv.textContent('#nowTitle')), 'a phone can search the playlist and start a song');
await tv.click('#stop');

await add(url(LIST), 'Added 147 songs');
check(await tv.locator('#songList .song').count() === 155, 'adding a playlist twice does not double it');
await add(`https://youtu.be/song0009999?list=${LIST}`, "playlist's own page");
check(await clear(), 'message and song list stay clear of the bottom bar with a playlist loaded');
check(await tv.locator('#songList .song').count() === 156, 'a video link from inside a playlist adds just that video');
await tv.reload();
await tv.keyboard.press('Enter');
check(await tv.locator('#songList .song').count() === 156, 'the playlist is remembered after a reload');
await tv.click('text=Remove playlist');
check(await tv.locator('#songList .song').count() === 9, 'Remove playlist removes just that playlist');
await done();
