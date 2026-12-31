// Gives every script and stylesheet address a version, so a browser never mixes old and new files.
// Run "npm run stamp" after changing anything in docs/js, docs/css or docs/vendor.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const docs = new URL('../docs/', import.meta.url), list = (d) => readdirSync(new URL(d, docs)).filter((f) => /\.(js|css)$/.test(f)).sort().map((f) => d + f);
export function stamped() {
  const hash = createHash('sha256');
  for (const f of ['js/', 'css/', 'vendor/'].flatMap(list)) hash.update(f).update(readFileSync(new URL(f, docs)));
  const v = hash.digest('hex').slice(0, 10), imports = Object.fromEntries(list('js/').map((f) => [`./${f}`, `./${f}?v=${v}`]));
  return ['index.html', 'sing.html'].map((page) => {
    const url = new URL(page, docs), now = readFileSync(url, 'utf8');
    const next = now.replace(/((?:src|href)="(?:js|css|vendor)\/[\w.-]+?\.(?:js|css))(?:\?v=\w*)?"/g, `$1?v=${v}"`)
      .replace(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${JSON.stringify({ imports })}</script>`);
    return { url, now, next };
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const p of stamped()) writeFileSync(p.url, p.next);
