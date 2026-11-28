// Run after `npm run build`:  node scripts/check-pwa.mjs
// Checks that the build contains everything an installable, offline-capable app needs. Good evidence for the PDF.
import { existsSync, readFileSync } from 'node:fs';

const ok = (pass, text) => { console.log(`${pass ? 'PASS' : 'FAIL'}  ${text}`); return pass; };
let all = true;
const need = (pass, text) => { all = ok(pass, text) && all; };

need(existsSync('dist/index.html'), 'dist/index.html exists');
need(existsSync('dist/sw.js'), 'dist/sw.js (service worker) exists');
const manifestFile = ['dist/manifest.webmanifest', 'dist/manifest.json'].find(existsSync);
need(!!manifestFile, `web app manifest exists (${manifestFile ?? 'not found'})`);

if (manifestFile) {
  const m = JSON.parse(readFileSync(manifestFile, 'utf8'));
  need(!!m.name && !!m.short_name, `name and short_name set (${m.short_name})`);
  need(m.display === 'standalone' || m.display === 'fullscreen', `display = ${m.display}`);
  need(!!m.start_url, `start_url = ${m.start_url}`);
  const sizes = (m.icons || []).map((i) => i.sizes);
  need(sizes.includes('192x192') && sizes.includes('512x512'), `icons include 192x192 and 512x512 (${sizes.join(', ')})`);
  need((m.icons || []).some((i) => (i.purpose || '').includes('maskable')), 'a maskable icon is declared');
  for (const i of m.icons || []) need(existsSync('dist' + i.src), `icon file exists: ${i.src}`);
}

if (existsSync('dist/sw.js')) {
  const sw = readFileSync('dist/sw.js', 'utf8');
  need(sw.includes('index.html'), 'service worker lists index.html in its app-shell cache');
  need(/\.js["']/.test(sw) && /assets\//.test(sw), 'service worker lists the built JS/CSS files (assets/)');
  need(sw.includes('/api/v1/'), 'service worker has the API caching rule (/api/v1/)');
  need(sw.includes('x-spiro-from-cache'), 'service worker marks saved copies (x-spiro-from-cache)');
}

console.log(all ? '\nAll checks passed.' : '\nSome checks failed. Fix them and build again.');
process.exit(all ? 0 : 1);
