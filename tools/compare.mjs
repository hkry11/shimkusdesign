// Visual + content comparison between the Cargo original and the copy.
// Screenshots every route at every compare viewport, diffs pixels, diffs visible
// text, and records console errors, failed requests and unloaded fonts.
//   node tools/compare.mjs                     Cargo vs local build (site/)
//   node tools/compare.mjs --target live       Cargo vs https://<domain>
//   node tools/compare.mjs --target https://user.github.io
//   node tools/compare.mjs --route /about      one route only
//   node tools/compare.mjs --source <url>      compare against a different original
//   node tools/compare.mjs --original-fonts    show Cargo with its own fonts (ignore fonts.mode "replace")
// Output: reports/compare/index.html (open in a browser) and summary.json.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { config, launch, newContext, readJSON, normalizeRoute, ensureDir, writeJSON, SITE, REPORTS } from './lib/common.mjs';
import { startServer } from './serve.mjs';

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const targetArg = arg('--target') || 'local';
const sourceBase = (arg('--source') || config.source).replace(/\/$/, '');
const onlyRoute = arg('--route') ? normalizeRoute(arg('--route')) : null;

let server = null;
let target;
if (targetArg === 'local') {
  server = await startServer(4173);
  target = 'http://localhost:4173';
} else if (targetArg === 'live') {
  target = `https://${config.domain}`;
} else {
  target = targetArg.replace(/\/$/, '');
}

const manifest = readJSON(path.join(SITE, '_mirror', 'manifest.json'), { routes: [] });
let routes = manifest.routes.filter((r) => !r.error).map((r) => r.route);
if (!routes.length) routes = config.startRoutes.map(normalizeRoute);
if (onlyRoute) routes = [onlyRoute];

const OUT = path.join(REPORTS, 'compare');
fs.rmSync(OUT, { recursive: true, force: true });
ensureDir(OUT);

// Animated images (multi-frame GIF, animated WebP, APNG) among the localized assets.
// They are masked like videos, since each screenshot catches a different frame.
function isAnimated(file) {
  const buf = fs.readFileSync(file);
  if (buf.slice(0, 3).toString() === 'GIF') {
    let frames = 0;
    for (let i = 0; i < buf.length - 2 && frames < 2; i++) if (buf[i] === 0x21 && buf[i + 1] === 0xf9 && buf[i + 2] === 0x04) frames++;
    return frames > 1;
  }
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return buf.indexOf('ANIM') !== -1;
  if (buf[0] === 0x89 && buf.slice(1, 4).toString() === 'PNG') return buf.indexOf('acTL') !== -1;
  return false;
}
function animatedNames(dir, out = new Set()) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) animatedNames(p, out);
    else if (/\.(gif|webp|png)$/i.test(e.name) && isAnimated(p)) out.add(e.name);
  }
  return out;
}
const ANIMATED = [...animatedNames(path.join(SITE, 'assets', 'remote'))];

// Freeze motion so screenshots are deterministic, and mask regions that move.
async function prepare(page) {
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.floor(innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await sleep(100); }
    scrollTo(0, 0);
    await document.fonts.ready;
    await sleep(800);
  });
  return page.evaluate((animated) => {
    const walk = (root, out) => {
      root.querySelectorAll('*').forEach((el) => { out.push(el); if (el.shadowRoot) walk(el.shadowRoot, out); });
      return out;
    };
    const els = walk(document, []);
    const masks = [];
    const isAnimatedImg = (el) => el.tagName === 'IMG' &&
      animated.includes(decodeURIComponent((el.getAttribute('src') || '').split('?')[0].split('/').pop()));
    for (const el of els) {
      if (el.tagName === 'VIDEO') { try { el.pause(); el.currentTime = 0; } catch {} }
      if (el.tagName === 'VIDEO' || el.tagName === 'MARQUEE-SET' || isAnimatedImg(el)) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height) masks.push({ x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, tag: el.tagName });
      }
    }
    const fonts = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}`);
    const text = document.body.innerText.replace(/\s+/g, ' ').trim();
    return { masks, fonts: [...new Set(fonts)], text, height: document.documentElement.scrollHeight };
  }, ANIMATED);
}

// Cargo unloads images far from the viewport, so a single full-page screenshot shows
// placeholders there. Shoot viewport-sized tiles while scrolling (each region is on
// screen, with its media loaded, when it is captured) and stitch them. Both sides are
// captured the same way.
async function tiledScreenshot(page, file) {
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = await page.evaluate(() => innerHeight);
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  const out = new PNG({ width: vw, height: total });
  out.data.fill(255);
  for (let y = 0; y < total; y += vh) {
    const actual = await page.evaluate(async (y) => {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 900));
      const imgs = [];
      const walk = (root) => root.querySelectorAll('*').forEach((el) => {
        if (el.tagName === 'IMG') imgs.push(el);
        if (el.shadowRoot) walk(el.shadowRoot);
      });
      walk(document);
      await Promise.all(imgs.filter((i) => {
        const r = i.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight && !i.complete;
      }).map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 4000); })));
      document.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} });
      return scrollY;
    }, y);
    const tile = PNG.sync.read(await page.screenshot({ animations: 'disabled' }));
    PNG.bitblt(tile, out, 0, 0, Math.min(tile.width, vw), Math.min(tile.height, total - actual), 0, actual);
  }
  fs.writeFileSync(file, PNG.sync.write(out));
}

// With fonts.mode "replace" (decision D-1) the copy intentionally uses different fonts,
// so Cargo is shown with the same replacement. Everything else is still compared as is.
const fontsCfg = config.assets.fonts;
const replaceFonts = fontsCfg.mode === 'replace' && !args.includes('--original-fonts');
async function applyFontReplacement(page) {
  const fontFile = (u) => path.join(SITE, /italic/i.test(u) ? fontsCfg.replace.italic : fontsCfg.replace.normal);
  await page.route('https://type.cargo.site/files/**', (r) => r.fulfill({ path: fontFile(r.request().url()), contentType: 'font/woff2' }));
  await page.route(`**${path.posix.dirname(fontsCfg.replace.normal)}/**`, (r) => {
    const local = path.join(SITE, new URL(r.request().url()).pathname);
    return fs.existsSync(local) ? r.fulfill({ path: local }) : r.continue();
  });
}

async function shoot(browser, url, vp, file, isSource = false) {
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  const errors = [];
  const failed = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfailed', (r) => failed.push(`${r.url()} (${r.failure()?.errorText})`));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.url()} (HTTP ${r.status()})`); });
  if (isSource && replaceFonts) await applyFontReplacement(page);
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90_000 });
  if (isSource && replaceFonts && fontsCfg.stylesheet) {
    await page.addStyleTag({ url: fontsCfg.stylesheet });
    await page.evaluate(() => document.fonts.ready);
  }
  await page.waitForTimeout(config.settleMs);
  const info = await prepare(page);
  await tiledScreenshot(page, file);
  await ctx.close();
  return { ...info, errors, failed };
}

function maskPng(png, masks) {
  for (const m of masks) {
    for (let y = Math.max(0, Math.floor(m.y)); y < Math.min(png.height, m.y + m.h); y++) {
      for (let x = Math.max(0, Math.floor(m.x)); x < Math.min(png.width, m.x + m.w); x++) {
        const i = (png.width * y + x) << 2;
        png.data[i] = 255; png.data[i + 1] = 0; png.data[i + 2] = 255; png.data[i + 3] = 255;
      }
    }
  }
}

function pad(png, w, h) {
  if (png.width === w && png.height === h) return png;
  const out = new PNG({ width: w, height: h });
  out.data.fill(255);
  PNG.bitblt(png, out, 0, 0, Math.min(png.width, w), Math.min(png.height, h), 0, 0);
  return out;
}

function textDiff(a, b) {
  const wa = a.split(' '); const wb = b.split(' ');
  const sa = new Set(wa); const sb = new Set(wb);
  return {
    missing: [...sa].filter((w) => !sb.has(w)).slice(0, 40),
    extra: [...sb].filter((w) => !sa.has(w)).slice(0, 40),
    identical: a === b,
  };
}

const browser = await launch();
const results = [];
for (const route of routes) {
  for (const vp of config.compareViewports) {
    const id = `${route === '/' ? 'home' : route.replace(/^\/|\/$/g, '').replace(/\//g, '_')}--${vp.name}`;
    process.stdout.write(`${route} @ ${vp.name} ... `);
    try {
      const srcFile = path.join(OUT, `${id}.source.png`);
      const tgtFile = path.join(OUT, `${id}.target.png`);
      const srcUrl = sourceBase + (route === '/' ? '/' : route.replace(/\/$/, ''));
      const src = await shoot(browser, srcUrl, vp, srcFile, true);
      const tgt = await shoot(browser, target + encodeURI(route), vp, tgtFile);

      const a = PNG.sync.read(fs.readFileSync(srcFile));
      const b = PNG.sync.read(fs.readFileSync(tgtFile));
      maskPng(a, [...src.masks, ...tgt.masks]);
      maskPng(b, [...src.masks, ...tgt.masks]);
      const w = Math.max(a.width, b.width); const h = Math.max(a.height, b.height);
      const pa = pad(a, w, h); const pb = pad(b, w, h);
      const diff = new PNG({ width: w, height: h });
      const px = pixelmatch(pa.data, pb.data, diff.data, w, h, { threshold: 0.1 });
      fs.writeFileSync(path.join(OUT, `${id}.diff.png`), PNG.sync.write(diff));
      const pct = (px / (w * h)) * 100;
      const td = textDiff(src.text, tgt.text);
      const fontsMissing = src.fonts.filter((f) => !tgt.fonts.includes(f));
      const pass = pct <= config.compareThresholdPercent && td.identical && !fontsMissing.length && a.height === b.height;
      results.push({
        id, route, viewport: vp.name, pass,
        diffPercent: +pct.toFixed(3),
        heights: { source: a.height, target: b.height },
        text: td, fontsMissing,
        targetConsoleErrors: tgt.errors, targetFailedRequests: tgt.failed,
      });
      console.log(`${pass ? 'PASS' : 'FAIL'} ${pct.toFixed(2)}% pixels${td.identical ? '' : ', text differs'}${fontsMissing.length ? ', fonts missing' : ''}${a.height !== b.height ? `, height ${a.height} vs ${b.height}` : ''}`);
    } catch (err) {
      results.push({ id, route, viewport: vp.name, pass: false, error: err.message });
      console.log(`ERROR ${err.message}`);
    }
  }
}
await browser.close();
if (server) server.close();

const summary = {
  comparedAt: new Date().toISOString(), source: sourceBase, target,
  passed: results.filter((r) => r.pass).length, total: results.length, results,
};
writeJSON(path.join(OUT, 'summary.json'), summary);

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const rows = results.map((r) => `
<section class="${r.pass ? 'pass' : 'fail'}">
  <h2>${esc(r.route)} <small>${esc(r.viewport)}</small> <b>${r.pass ? 'PASS' : 'FAIL'}</b></h2>
  ${r.error ? `<p>Error: ${esc(r.error)}</p>` : `
  <p>${r.diffPercent}% pixels differ (masked: video, marquee, animated images). Height ${r.heights.source} vs ${r.heights.target}.
  ${r.text.identical ? 'Text identical.' : `Text differs. Missing: ${esc(r.text.missing.join(' '))} | Extra: ${esc(r.text.extra.join(' '))}`}
  ${r.fontsMissing.length ? `Fonts not loaded on copy: ${esc(r.fontsMissing.join(', '))}` : ''}</p>
  ${r.targetFailedRequests.length ? `<details><summary>${r.targetFailedRequests.length} failed requests on copy</summary><pre>${esc(r.targetFailedRequests.join('\n'))}</pre></details>` : ''}
  ${r.targetConsoleErrors.length ? `<details><summary>${r.targetConsoleErrors.length} console errors on copy</summary><pre>${esc(r.targetConsoleErrors.join('\n'))}</pre></details>` : ''}
  <div class="imgs"><figure><figcaption>Cargo</figcaption><img loading="lazy" src="${r.id}.source.png"></figure>
  <figure><figcaption>Copy</figcaption><img loading="lazy" src="${r.id}.target.png"></figure>
  <figure><figcaption>Diff</figcaption><img loading="lazy" src="${r.id}.diff.png"></figure></div>`}
</section>`).join('\n');
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><meta charset="utf-8"><title>Compare report</title>
<style>body{font:14px system-ui;margin:24px}section{border-top:1px solid #ccc;padding:12px 0}.pass b{color:#1a7f37}.fail b{color:#cf222e}
.imgs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;align-items:start}img{width:100%;border:1px solid #ddd}figure{margin:0}small{color:#666}</style>
<h1>${summary.passed}/${summary.total} passed</h1><p>Source: ${esc(sourceBase)}<br>Copy: ${esc(target)}<br>${esc(summary.comparedAt)}</p>${rows}`);

console.log(`\n${summary.passed}/${summary.total} passed. Report: reports/compare/index.html`);
process.exit(summary.passed === summary.total ? 0 : 1);
