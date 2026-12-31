// Phones that can't get in: they must say why, and join by themselves once it's fixed.
import { devices, URL_, SHOTS, check, done, openTv, page } from './helpers.js';
const tv = await openTv(), code = await tv.textContent('#code');
const phone = async (name, init, device = 'iPhone 13') => { const p = await page(devices[device], name, true); await p.addInitScript(init); await p.goto(`${URL_}sing.html#${code}`); await p.fill('#name', name); return p; };
const asked = [];
tv.context().on('request', (r) => asked.push(r.url()));
await tv.reload(); await tv.keyboard.press('Enter');
await tv.waitForSelector('#lobby:not([hidden])');
check(asked.filter((u) => /\/(js|css|vendor)\//.test(u)).every((u) => /\?v=\w{10}$/.test(u)) && asked.some((u) => u.includes('scenes.js?v=')), 'every script is asked for by version');
await tv.waitForFunction((c) => /Only this/.test(document.getElementById('net').textContent) && document.getElementById('code').textContent === c, code, { timeout: 20000 });

const [far, lost, broken] = await Promise.all([
  phone('Far', () => { window.SOFA_PEER_OPTIONS.config.iceTransportPolicy = 'relay'; }, 'Pixel 7'), // no direct route to the TV
  phone('Lost', () => { window.SOFA_PEER_OPTIONS.port = 9; }), // the introducer can't be reached
  (async () => { const p = await page(devices['iPhone 13'], 'broken', true); await p.route('**/vendor/peerjs*', (r) => r.fulfill({ contentType: 'text/javascript', body: '' })); await p.goto(`${URL_}sing.html#${code}`); return p; })(),
]);
const says = (p, x) => p.waitForFunction((t) => document.getElementById('joinMsg').textContent.includes(t), x, { timeout: 15000 }).then(() => true, () => false);
await Promise.all([far, lost].map((p) => p.click('#joinBtn')));
check(await says(far, "can't get through to it"), 'a phone on another network is told to use the same Wi-Fi');
check(await says(far, 'Nearby devices'), 'an Android phone is told about the Nearby devices permission');
check(await tv.waitForFunction(() => /can't get through/.test(document.getElementById('net').textContent), null, { timeout: 10000 }).then(() => true, () => false), 'the TV says a phone is stuck too');
await far.screenshot({ path: `${SHOTS}/join-far.png` });
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.screenshot({ path: `${SHOTS}/join-tv.png` });
check(await says(lost, "Can't reach the service"), 'a phone that cannot reach the introducer is told so');
await far.evaluate(() => { window.SOFA_PEER_OPTIONS.config.iceTransportPolicy = 'all'; });
await far.waitForSelector('#wait:not([hidden])', { timeout: 25000 });
check(await tv.waitForFunction(() => !/can't get through/.test(document.getElementById('net').textContent)).then(() => true), 'it joins by itself once the network is fixed, and the TV message clears');
await broken.fill('#name', 'x');
await broken.click('#joinBtn');
check(await says(broken, 'did not load properly'), 'a page with a missing file says to refresh');
await done();
