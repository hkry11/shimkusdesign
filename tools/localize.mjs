// Downloads every remote asset the captured pages use (images, video, Cargo's
// stylesheet, CDN libraries) into site/assets/remote/ and rewrites references,
// so the site no longer depends on Cargo's servers.
//   node tools/localize.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config, SITE, ROOT, ensureDir, writeJSON } from './lib/common.mjs';

const fontsHost = 'type.cargo.site';
const hosts = new Set(config.assets.localizeHosts);
if (config.assets.fonts.mode === 'self-host') hosts.add(fontsHost);

const URL_RE = /https?:\/\/([a-z0-9.-]+)(\/[^\s"'()<>\\]*)?/gi;
const LOCAL_PREFIX = '/assets/remote';
const MAX_WARN_BYTES = 50 * 1024 * 1024;

const downloaded = new Map();
const failures = [];
const remaining = new Map();

function localPathFor(u) {
  const url = new URL(u);
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index';
  if (url.search) {
    const ext = path.extname(p);
    const h = crypto.createHash('sha1').update(url.search).digest('hex').slice(0, 8);
    p = p.slice(0, p.length - ext.length) + `.${h}` + ext;
  }
  p = p.split('/').map((seg) => seg.replace(/[^\p{L}\p{N}._@-]/gu, '_')).join('/');
  return `${LOCAL_PREFIX}/${url.host}${p}`;
}

async function fetchWithRetry(u, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(u, { redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (i === tries) throw err;
      await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
}

async function download(u) {
  if (downloaded.has(u)) return downloaded.get(u);
  const local = localPathFor(u);
  const job = (async () => {
    const file = path.join(SITE, local);
    if (!fs.existsSync(file)) {
      const buf = await fetchWithRetry(u);
      ensureDir(path.dirname(file));
      let out = buf;
      if (/\.css$/i.test(file)) {
        out = Buffer.from(await rewriteText(buf.toString('utf8'), u));
      }
      fs.writeFileSync(file, out);
      if (out.length > MAX_WARN_BYTES) console.warn(`  large file (${(out.length / 1e6).toFixed(1)} MB): ${local}`);
    }
    return local;
  })();
  downloaded.set(u, job);
  return job;
}

// fonts.mode "replace": every Cargo font file is served by the site's own font files
// (fonts.replace.normal / fonts.replace.italic). Font family names stay as Cargo wrote them.
function replaceFonts(text) {
  const fonts = config.assets.fonts;
  if (fonts.mode !== 'replace') return text;
  const re = new RegExp(`url\\(\\s*["']?https?://${fontsHost.replace(/\./g, '\\.')}/files/([^"')]+)["']?\\s*\\)(\\s*format\\([^)]*\\))?`, 'g');
  return text.replace(re, (m, file) => {
    const local = /italic/i.test(file) ? fonts.replace.italic : fonts.replace.normal;
    return `url("${local}") format("woff2")`;
  });
}

// System fonts the site names directly (e.g. Georgia) are mapped to the same files by
// @font-face rules, which take precedence over installed fonts of the same name.
function writeFontStylesheet() {
  const fonts = config.assets.fonts;
  if (fonts.mode !== 'replace' || !fonts.stylesheet) return;
  const rules = [];
  for (const family of fonts.replaceFamilies || []) {
    for (const [style, file] of [['normal', fonts.replace.normal], ['italic', fonts.replace.italic]]) {
      rules.push(`@font-face {\n  font-display: block;\n  font-family: "${family}";\n  src: url("${file}") format("woff2");\n  font-style: ${style};\n  font-weight: 1 1000;\n}`);
    }
  }
  const out = path.join(SITE, fonts.stylesheet);
  ensureDir(path.dirname(out));
  fs.writeFileSync(out, rules.join('\n\n') + '\n');
}
writeFontStylesheet();

// Rewrites absolute URLs in text, plus relative url(...) references inside CSS.
async function rewriteText(text, baseUrl = null) {
  text = replaceFonts(text);
  const found = new Set();
  for (const m of text.matchAll(URL_RE)) {
    const host = m[1].toLowerCase();
    const u = m[0].split(/&quot;|&#39;|&#x27;|&apos;|&gt;|&lt;/)[0].replace(/&amp;/g, '&').replace(/[.,;]+$/, '');
    if (hosts.has(host)) found.add(u);
    else if (!/^(www\.)?(w3\.org|schema\.org)$/.test(host)) {
      remaining.set(host, (remaining.get(host) || 0) + 1);
    }
  }
  if (baseUrl) {
    for (const m of text.matchAll(/url\(\s*['"]?(?!data:|https?:|\/\/|#)([^'")]+)['"]?\s*\)/g)) {
      const abs = new URL(m[1], baseUrl).href;
      if (hosts.has(new URL(abs).host)) {
        try {
          const local = await download(abs);
          text = text.split(m[0]).join(`url("${local}")`);
        } catch (err) {
          failures.push({ url: abs, error: err.message });
        }
      }
    }
  }
  const pool = [...found];
  const results = new Map();
  const workers = Array.from({ length: 6 }, async () => {
    while (pool.length) {
      const u = pool.shift();
      try {
        results.set(u, await download(u));
      } catch (err) {
        failures.push({ url: u, error: err.message });
      }
    }
  });
  await Promise.all(workers);
  // Longest first so a URL that prefixes another is not replaced early.
  for (const u of [...results.keys()].sort((a, b) => b.length - a.length)) {
    const local = results.get(u);
    text = text.split(u).join(local).split(u.replace(/&/g, '&amp;')).join(local);
  }
  return text;
}

function htmlFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (p.startsWith(path.join(SITE, 'assets'))) continue;
      htmlFiles(p, out);
    } else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const files = htmlFiles(SITE);
for (const f of files) {
  process.stdout.write(`localizing ${path.relative(SITE, f)} ... `);
  const before = fs.readFileSync(f, 'utf8');
  const after = await rewriteText(before);
  fs.writeFileSync(f, after);
  console.log('done');
}

// Quick-view sources. Cargo loads a size-specific variant when an image is zoomed
// (see cargoWidth() in site/assets/portfolio/quick-view.js). Download the variants it
// requests at the compare viewports and common screens, at 1x and 2x, and index all
// local variants per image hash for the quick-view to choose from.
const FREIGHT_RE = /\/assets\/remote\/freight\.cargo\.site\/(?:w\/(\d+)\/)?(?:q\/(\d+)\/)?i\/([^/"]+)\/([^/"?#]+)/;
const qvConfig = config.quickView || { padRem: 3, mobilePadPx: 10, extraViewports: [] };

function baseSize(w, h, mobile, portrait) {
  let l = h > w ? h / w - 1 : 0;
  l = Math.min(1, l / 0.777777778);
  const unit = Math.max(20, Math.min(w, h) / (100 / ((mobile && !portrait ? 18 : 9) + 5 * l)));
  return unit * 0.16;
}

function cargoWidth(renderWidth, natural, dpr) {
  const step = renderWidth < 500 ? 50 : 250;
  let w = Math.ceil(renderWidth / step) * step;
  if (dpr >= 1.2) w = Math.min(w * 2, natural);
  return Math.min(w, natural);
}

const zoomImages = new Map();
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(/<media-item\b[^>]*class="[^"]*\bzoomable\b[^"]*"[^>]*>([\s\S]*?)<\/template>/g)) {
    if (/\shref="/.test(m[0].slice(0, m[0].indexOf('>')))) continue;
    if (/<video\b/.test(m[1])) continue;
    const img = /<img\b[^>]*>/.exec(m[1]);
    if (!img) continue;
    const src = /\ssrc="([^"]+)"/.exec(img[0]);
    const w = /\swidth="(\d+)"/.exec(img[0]);
    const h = /\sheight="(\d+)"/.exec(img[0]);
    const fm = src && FREIGHT_RE.exec(src[1]);
    if (!fm || !w || !h) continue;
    zoomImages.set(fm[3], { name: fm[4], width: +w[1], height: +h[1] });
  }
}
const qvViewports = [...config.compareViewports, ...(qvConfig.extraViewports || [])];
const qvUrls = new Set();
const qvDprs = qvConfig.devicePixelRatios || [1];
for (const [hash, im] of zoomImages) {
  const widths = new Map();
  for (const vp of qvViewports) {
    const portrait = vp.width / vp.height <= 4 / 5;
    const mobile = portrait || (vp.width / vp.height >= 2 / 3 && vp.height <= 500);
    const pad = mobile ? qvConfig.mobilePadPx : qvConfig.padRem * baseSize(vp.width, vp.height, mobile, portrait);
    const availW = vp.width - 2 * pad;
    const availH = vp.height - 2 * pad;
    const renderWidth = Math.round(im.width * Math.min(availW / im.width, availH / im.height));
    for (const dpr of qvDprs) {
      const w = cargoWidth(renderWidth, im.width, dpr);
      const q = dpr >= 1.2 ? 75 : 0;
      if (!widths.has(q) || widths.get(q) < w) widths.set(q, w);
    }
  }
  // One variant per image and quality: the largest Cargo asks for across the screens
  // above. Smaller screens downscale it (see config.quickView.note).
  for (const [q, w] of widths) qvUrls.add(`https://freight.cargo.site/w/${w}/${q ? 'q/75/' : ''}i/${hash}/${im.name}`);
}
{
  const pool = [...qvUrls];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (pool.length) {
      const u = pool.shift();
      try {
        await download(u);
      } catch (err) {
        failures.push({ url: u, error: err.message });
      }
    }
  }));
}
const mediaIndex = {};
for (const [u, job] of downloaded) {
  let local;
  try { local = await job; } catch { continue; }
  const fm = FREIGHT_RE.exec(local);
  if (!fm || !fm[1]) continue;
  const entry = mediaIndex[fm[3]] || (mediaIndex[fm[3]] = { variants: [] });
  if (!entry.variants.some((v) => v.url === local)) entry.variants.push({ w: +fm[1], q: fm[2] ? +fm[2] : null, url: local });
}
for (const e of Object.values(mediaIndex)) e.variants.sort((a, b) => a.w - b.w || (a.q || 0) - (b.q || 0));
writeJSON(path.join(SITE, 'assets', 'portfolio', 'media.json'), mediaIndex);
console.log(`quick-view: ${zoomImages.size} zoomable images, ${qvUrls.size} variant URLs`);

const assets = {};
for (const [u, job] of downloaded) {
  try {
    const local = await job;
    assets[u] = { local, bytes: fs.statSync(path.join(SITE, local)).size };
  } catch {}
}
const total = Object.values(assets).reduce((a, b) => a + b.bytes, 0);
writeJSON(path.join(SITE, '_mirror', 'assets.json'), {
  localizedAt: new Date().toISOString(),
  totalBytes: total,
  assets,
  failures,
  remainingRemoteHosts: Object.fromEntries(remaining),
});
console.log(`\n${Object.keys(assets).length} assets (${(total / 1e6).toFixed(1)} MB), ${failures.length} failures.`);
console.log('Hosts still referenced (not downloaded):', Object.fromEntries(remaining));
if (failures.length) {
  failures.forEach((f) => console.log(`  FAILED ${f.url}: ${f.error}`));
  process.exit(1);
}
console.log(`Report: ${path.relative(ROOT, path.join(SITE, '_mirror', 'assets.json'))}`);
