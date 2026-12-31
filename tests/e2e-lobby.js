// Sound sync, a phone that dies, and loading an UltraStar song.
import { SHOTS, URL_, check, devices, done, join_, openTv, page } from './helpers.js';

const tv = await openTv(), code = await tv.textContent('#code');
const join = await page(devices['iPhone 13'], 'join');
await join.goto(`${URL_}sing.html#${code}`);
check((await join.inputValue('#room')) === code, 'the QR link fills in the room code');
await join.screenshot({ path: `${SHOTS}/phone-join.png` });
const phones = await Promise.all(['Thandi', 'Marco', 'Dead phone'].map((n) => join_(code, n)));
await tv.click('h1');
await phones[2].context().setOffline(true);
await phones[2].evaluate(() => { for (let i = 1; i < 99999; i++) clearInterval(i); }); // goes silent without a goodbye
await tv.waitForFunction(() => /Disconnected/.test(document.getElementById('players').textContent), null, { timeout: 10000 });
check(true, 'a phone that dies is noticed');
const beeps = phones.slice(0, 2).map((p) => p.evaluate(() => new Promise((r) => { const w = new MutationObserver(() => { if (/listening/.test(document.getElementById('waitMsg').textContent)) r(performance.timeOrigin + performance.now()); }); w.observe(document.getElementById('waitMsg'), { childList: true }); })));
await tv.click('#sync');
for (const [i, b] of beeps.entries()) {
  const t = await b; // about 900 ms before the first beep
  await phones[i].evaluate((x) => window.voice([0, 700, 1700, 2300, 3500, 4400].map((k) => ({ midi: 93, dur: 0.09, at: x + 900 + k })), { gain: 0.1, delay: 230 }), t);
}
await tv.waitForFunction(() => /in sync/.test(document.getElementById('syncMsg').textContent), null, { timeout: 15000 });
console.log(await tv.textContent('#syncMsg'));
check(/Everyone/.test(await tv.textContent('#syncMsg')), 'sound sync works');
for (const [w, h] of [[1280, 720], [390, 844]]) { await tv.setViewportSize({ width: w, height: h }); await tv.screenshot({ path: `${SHOTS}/tv-${w}.png` }); check(await tv.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no sideways scroll at ${w}px`); }
for (const h of [720, 620]) { await tv.setViewportSize({ width: 1280, height: h }); check(await tv.evaluate(() => { const b = document.getElementById('start').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), `Start is in view on a 1280x${h} screen`); await tv.screenshot({ path: `${SHOTS}/tv-h${h}.png` }); }

// An UltraStar song: a .txt and an audio file, kept after a reload.
const wav = Buffer.alloc(44 + 8000 * 2 * 3);
wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
const txt = '#TITLE:My Own Song\n#ARTIST:Home <b>Band</b>\n#MP3:tune.wav\n#BPM:240\n#GAP:500\n: 0 8 0 La\n: 8 8 2  la\nE\n';
await tv.setInputFiles('#files', [{ name: 'song.txt', mimeType: 'text/plain', buffer: Buffer.from(txt) }, { name: 'tune.wav', mimeType: 'audio/wav', buffer: wav }]);
await tv.waitForFunction(() => /Added 1 song/.test(document.getElementById('songMsg').textContent));
await tv.click('#start');
await tv.waitForSelector('#stage:not([hidden])');
await tv.waitForSelector('#results[data-ready]', { timeout: 20000 });
check(true, 'an imported song plays to the end');
await tv.reload();
await tv.keyboard.press('Enter');
await tv.waitForFunction(() => /My Own Song/.test(document.getElementById('songList').textContent));
check((await tv.textContent('#code')) === code, 'after a reload the TV keeps its room and imported songs');
await tv.waitForFunction(() => document.querySelectorAll('#players li').length >= 2, null, { timeout: 20000 });
check(true, 'phones find their way back after the TV reloads');
await done();
