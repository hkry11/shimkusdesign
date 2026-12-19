// Makes sharp, light copies of the site's photos. The capture saved each image at
// about its on-screen width on a 1x screen, so on Retina screens they look soft.
// For every image media-item this measures the widest it is shown (at several
// viewport sizes, with all features applied), downloads it from Cargo at twice that
// width (capped at the original and at MAX), and saves it as a JPEG, or as a WebP
// when it has transparent pixels. Animated images (GIF, WebP, PNG) and SVGs are left alone.
// Writes site/assets/portfolio/features/media/sharp/ and its index.json;
// apply-features.mjs then points the pages at these files.
//   node tools/sharpen.mjs            (run npm run features afterwards)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { launch, SITE, ROOT } from './lib/common.mjs';

const PORT = 4175;
const OUT = path.join(SITE, 'assets/portfolio/features/media/sharp');
const INDEX = path.join(OUT, 'index.json');
const WEB = '/assets/portfolio/features/media/sharp/';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-sharpen-'));
const VIEWPORTS = [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844]];
const SCALE = 2; // Retina
const STEP = 100; // round widths up to this, so small layout changes reuse the same file
const MAX = 2880; // 2x a 1440px-wide content area; bigger files cost more than they show
const QUALITY = 82;
const WEBP_QUALITY = 0.86;
const CONVERT = /\.(png|jpe?g|webp)$/i;

const routes = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!p.startsWith(path.join(SITE, 'assets')) && !e.name.startsWith('_')) walk(p); }
    else if (e.name === 'index.html') {
      const rel = path.relative(SITE, dir).split(path.sep).join('/');
      routes.push(rel ? `/${rel}/` : '/');
    }
  }
})(SITE);

const media = JSON.parse(fs.readFileSync(path.join(SITE, 'assets/portfolio/media.json'), 'utf8'));
const previous = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : {};

function sourceName(hash, src) {
  const m = src.match(/\/i\/[^/]+\/([^/?#]+)/);
  if (m) return decodeURIComponent(m[1]);
  const v = media[hash] && media[hash].variants && media[hash].variants[0];
  if (v) return decodeURIComponent(v.url.split('/').pop());
  return previous[hash] && previous[hash].source;
}

const server = spawn(process.execPath, [path.join(ROOT, 'tools/serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const browser = await launch();

// 1. Widest displayed width of each image, in CSS pixels.
const seen = new Map();
try {
  for (const route of routes) {
    for (const [w, h] of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      await page.goto(`http://localhost:${PORT}${route}`, { waitUntil: 'load' });
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      });
      await page.waitForTimeout(800);
      const items = await page.evaluate(() => [...document.querySelectorAll('media-item[hash]')].map((m) => {
        const root = m.shadowRoot;
        if (!root || root.querySelector('video, iframe')) return null;
        const img = root.querySelector('img');
        if (!img) return null;
        return { hash: m.getAttribute('hash'), src: img.getAttribute('src') || '', css: m.getBoundingClientRect().width,
          w: +img.getAttribute('width') || 0, h: +img.getAttribute('height') || 0 };
      }).filter(Boolean));
      await page.close();
      for (const it of items) {
        const s = seen.get(it.hash) || { css: 0, w: it.w, h: it.h, name: sourceName(it.hash, it.src), routes: new Set() };
        s.css = Math.max(s.css, it.css);
        s.routes.add(route);
        seen.set(it.hash, s);
      }
    }
  }
} finally {
  server.kill();
}

// 2. Download, check transparency, convert.
fs.mkdirSync(OUT, { recursive: true });
const index = {};
const checker = await browser.newPage();
await checker.route('http://sharpen.local/**', async (r) => {
  const f = decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  if (f === '') return r.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
  r.fulfill({ path: path.join(TMP, f) });
});
await checker.goto('http://sharpen.local/');

// Returns a WebP (as bytes) when the image has transparent pixels, otherwise null.
async function transparentWebp(file) {
  const b64 = await checker.evaluate(async ([f, q]) => {
    const img = new Image();
    img.src = '/' + encodeURIComponent(f);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let clear = false;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { clear = true; break; }
    if (!clear) return null;
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', q));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  }, [file, WEBP_QUALITY]);
  return b64 ? Buffer.from(b64, 'base64') : null;
}

let skipped = 0;
for (const [hash, s] of seen) {
  if (!s.name || !CONVERT.test(s.name) || !s.css) { skipped++; continue; }
  const want = Math.ceil((s.css * SCALE) / STEP) * STEP;
  const width = Math.min(MAX, s.w ? Math.min(s.w, want) : want);
  const url = `https://freight.cargo.site/w/${width}/i/${hash}/${encodeURIComponent(s.name)}`;
  const tmp = `${hash}${path.extname(s.name).toLowerCase()}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36' } });
  if (!res.ok) { console.warn(`  ${s.name}: download failed (${res.status}), left as captured`); skipped++; continue; }
  const bytes = Buffer.from(await res.arrayBuffer());
  // Animated WebP (ANIM chunk) or PNG (acTL chunk): converting would keep one frame.
  if (bytes.subarray(0, 4096).includes('ANIM') || bytes.subarray(0, 4096).includes('acTL')) { console.log(`  ${s.name}: animated, left as captured`); skipped++; continue; }
  fs.writeFileSync(path.join(TMP, tmp), bytes);
  const webp = /\.(png|webp)$/i.test(tmp) ? await transparentWebp(tmp) : null;
  const file = `${hash}.${webp ? 'webp' : 'jpg'}`;
  if (webp) fs.writeFileSync(path.join(OUT, file), webp);
  else execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(QUALITY), path.join(TMP, tmp), '--out', path.join(OUT, file)], { stdio: 'ignore' });
  fs.chmodSync(path.join(OUT, file), 0o644);
  const got = execFileSync('sips', ['-g', 'pixelWidth', path.join(OUT, file)]).toString().match(/pixelWidth: (\d+)/)[1];
  index[hash] = { file, width: +got, source: s.name, shown: Math.round(s.css), original: s.w || null, pages: [...s.routes].sort() };
  const note = +got < want ? (+got === MAX ? ' (capped)' : ' (original is smaller)') : '';
  console.log(`  ${s.name.slice(0, 44).padEnd(44)} shown ${String(Math.round(s.css)).padStart(4)}px  ->  ${file.split('.').pop().padEnd(4)} ${got}px  ${(fs.statSync(path.join(OUT, file)).size / 1e3).toFixed(0)} KB${note}`);
}
await browser.close();

for (const f of fs.readdirSync(OUT)) {
  if (f !== 'index.json' && !Object.values(index).some((v) => v.file === f)) fs.rmSync(path.join(OUT, f));
}
fs.writeFileSync(INDEX, JSON.stringify(index, null, 2) + '\n');
fs.rmSync(TMP, { recursive: true, force: true });
const bytes = Object.values(index).reduce((n, v) => n + fs.statSync(path.join(OUT, v.file)).size, 0);
console.log(`${Object.keys(index).length} images written (${(bytes / 1e6).toFixed(1)} MB), ${skipped} left as captured (GIF, SVG, animated or not downloadable). Run npm run features next.`);
