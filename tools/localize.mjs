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

// Rewrites absolute URLs in text, plus relative url(...) references inside CSS.
async function rewriteText(text, baseUrl = null) {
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
