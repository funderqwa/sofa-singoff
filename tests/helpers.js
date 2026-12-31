// Shared set-up: a web server, a local introducer and fake microphones.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { PeerServer } from 'peer';
export const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');

export const SHOTS = process.env.SHOTS || '/tmp/sofa-shots';
const PORT = Number(process.env.PORT || 8123);
export const URL_ = `http://localhost:${PORT}/`;
await mkdir(SHOTS, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const root = new URL('../docs/', import.meta.url).pathname;
http.createServer(async (q, r) => {
  try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const b = await readFile(join(root, p === '/' ? 'index.html' : p)); r.setHeader('content-type', types[extname(p)] || 'text/html'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(PORT, '127.0.0.1');
PeerServer({ port: PORT + 1000, host: '127.0.0.1', path: '/' });

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
export const page = async (opts, name, expectErrors = false) => {
  const c = await browser.newContext(opts), p = await c.newPage();
  await p.addInitScript((port) => {
    window.SOFA_PEER_OPTIONS = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } };
    // A microphone we can sing into from the test.
    const get = async () => {
      const ctx = new AudioContext(), out = ctx.createMediaStreamDestination();
      await ctx.resume();
      window.voice = (list, { cents = () => 0, gain = 0.12, delay = 140 }) => {
        for (const n of list) {
          const at = ctx.currentTime + (n.at + delay - (performance.timeOrigin + performance.now())) / 1000;
          if (at < ctx.currentTime) continue;
          const g = ctx.createGain(), f = 440 * 2 ** ((n.midi - 69 + cents(n) / 100) / 12);
          g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.03); g.gain.setValueAtTime(gain, at + n.dur - 0.03); g.gain.linearRampToValueAtTime(0, at + n.dur);
          g.connect(out);
          for (const h of [1, 2, 3, 4]) { const o = ctx.createOscillator(), a = ctx.createGain(); a.gain.value = 1 / h; o.frequency.value = f * h; o.connect(a).connect(g); o.start(at); o.stop(at + n.dur); }
        }
      };
      return out.stream;
    };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: get });
  }, PORT + 1000);
  p.on('pageerror', (e) => expectErrors || errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (!expectErrors && m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|status of 40[14]/.test(m.text())) errors.push(`${name}: ${m.text()}`); });
  return p;
};
export const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; };

export const openTv = async () => {
  const tv = await page({ viewport: { width: 1920, height: 1080 } }, 'tv');
  await tv.goto(URL_);
  await tv.waitForFunction(() => /Only this|open/.test(document.getElementById('net').textContent));
  await tv.keyboard.press('Enter');
  await tv.waitForSelector('#lobby:not([hidden])');
  return tv;
};
export const join_ = async (code, name) => {
  const p = await page(devices['iPhone 13'], name);
  await p.goto(`${URL_}sing.html#${code}`);
  await p.fill('#name', name);
  await p.click('#joinBtn');
  await p.waitForSelector('#wait:not([hidden])', { timeout: 15000 });
  return p;
};
export const done = async () => {
  check(!errors.length, 'no page errors');
  if (errors.length) console.log(errors);
  await browser.close();
  process.exit();
};
