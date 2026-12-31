// A whole song: one TV, three phones, simulated voices.
import { SHOTS, check, done, join_, openTv } from './helpers.js';
const SONG = process.env.SONG || 'Happy Birthday';

const tv = await openTv(), code = await tv.textContent('#code');
check(/^[A-Z]{4}$/.test(code), `room ${code} opens`);
const phones = await Promise.all(['Thandi', 'Marco', 'Table phone'].map((n) => join_(code, n)));
check((await tv.locator('#players li').count()) === 3, 'three phones joined');
await tv.click('h1'); // the click that lets the browser play sound
await phones[1].click(`#pick button:text-is("${SONG}")`);
await tv.waitForFunction((s) => document.querySelector('.song[aria-pressed=true] b').textContent === s, SONG);
check(true, 'a phone can pick the song');
await tv.screenshot({ path: `${SHOTS}/tv-lobby.png` });
await phones[0].screenshot({ path: `${SHOTS}/phone-lobby.png` });

await phones[0].waitForFunction(() => !document.getElementById('go').disabled);
await phones[0].click('#go');
await tv.waitForSelector('#stage:not([hidden])', { timeout: 60000 });
const g = await tv.evaluate(() => window.sofa.game);
const at = (n) => ({ midi: n.midi, dur: n.dur, at: g.t0 + n.start * 1000 });
const tune = g.notes.map(at), heard = [...g.intro.map(at), ...tune];
await phones[0].evaluate((t) => window.voice(t.map((n) => ({ ...n, midi: n.midi - 12 })), { cents: () => 20 }), tune);
await phones[1].evaluate((t) => window.voice(t.map((n, i) => ({ ...n, off: i % 2 ? 400 : 60 })), { cents: (n) => n.off }), tune);
await phones[2].evaluate((t) => window.voice(t, { gain: 0.015 }), heard);

// Listen to what the TV plays from the phones.
await tv.evaluate(() => { const v = window.sofa.voices, an = v.ctx.createAnalyser(); an.fftSize = 2048; v.bus.connect(an); const b = new Float32Array(2048); window.peak = 0; window.early = 0; const first = window.sofa.game.t0 + window.sofa.game.notes[0].start * 1000;
  setInterval(() => { an.getFloatTimeDomainData(b); const m = Math.max(...b.map(Math.abs)); if (performance.timeOrigin + performance.now() < first - 100) window.early = Math.max(window.early, m); else window.peak = Math.max(window.peak, m); }, 50); });
const total = (g.notes.at(-1).start + g.t0 / 1000) - Date.now() / 1000;
await tv.waitForTimeout(total * 550);
await tv.screenshot({ path: `${SHOTS}/tv-stage.png` });
await phones[0].screenshot({ path: `${SHOTS}/phone-sing.png` });
// Marco's phone drops off the Wi-Fi for a moment and comes back.
await phones[2].reload();
await phones[2].fill('#name', 'Table phone');
await phones[2].click('#joinBtn');
await phones[2].waitForSelector('#sing:not([hidden])', { timeout: 15000 });
check(true, 'a phone that reloads mid-song gets back in');
await tv.waitForSelector('#results[data-ready]', { timeout: 120000 });
await tv.screenshot({ path: `${SHOTS}/tv-results.png` });
await phones[0].screenshot({ path: `${SHOTS}/phone-done.png` });
const res = await tv.$$eval('#podium li', (l) => l.map((x) => [x.querySelector('b').textContent, Number(x.querySelector('.s').textContent.replace(/\D/g, ''))]));
console.log(res);
const by = Object.fromEntries(res);
const loud = await tv.evaluate(() => [window.early, window.peak]);
console.log('voices on the TV, before and during singing:', loud.map((x) => x.toFixed(4)));
check(loud[1] > 0.02 && loud[0] < 0.002, 'singing comes out of the TV, and nothing before it');
await tv.waitForSelector('#replay:not([hidden])');
await tv.click('#replay');
const size = await tv.evaluate(async () => (await (await fetch(window.sofa.tape)).blob()).size);
check(size > 20000 && (await tv.textContent('#replay')) === 'Stop', `the performance can be played back (${size} bytes)`);
await tv.click('#replay');
check(by.Thandi > 8500, 'good singer scores high, an octave down');
check(by.Marco > 2500 && by.Marco < 7000, 'half the notes right scores in the middle');
check(by['Table phone'] < 800, 'a phone that only hears the TV scores next to nothing');
check((await tv.textContent('#winner')) === 'Thandi wins!', 'winner shown');
await phones[0].click('#back');
await tv.waitForSelector('#lobby:not([hidden])');
check(true, 'a phone can go to the next song');

await done();
