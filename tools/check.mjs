// Fast offline audit of site/ (no browser, no network). Run before every push.
// Fails on: broken internal links, missing local assets, active scripts other
// than the portfolio runtime, references to Cargo hosts that should have been localized,
// files too large for GitHub, missing CNAME.
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { config, SITE } from './lib/common.mjs';

const problems = [];
const notes = [];
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
})(SITE);

const exists = (urlPath) => {
  const p = path.join(SITE, decodeURIComponent(urlPath.split('#')[0].split('?')[0]));
  return fs.existsSync(p) && (fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html')));
};

const ALLOWED_SCRIPTS = ['/assets/portfolio/portfolio.js', '/assets/portfolio/quick-view.js', ...(config.features || []).filter((f) => f.js).map((f) => f.js)];
const cargoHosts = config.assets.localizeHosts.filter((h) => h.endsWith('cargo.site'));

for (const f of files.filter((f) => f.endsWith('.html'))) {
  const rel = '/' + path.relative(SITE, f);
  const raw = fs.readFileSync(f, 'utf8');
  const $ = cheerio.load(raw);

  $('a[href]').each((_, a) => {
    const href = $(a).attr('href');
    if (href.startsWith('/') && !href.startsWith('//') && !exists(href)) problems.push(`${rel}: broken link ${href}`);
  });
  $('[src], link[href]').each((_, el) => {
    const v = $(el).attr('src') || $(el).attr('href');
    if (v && v.startsWith('/') && !v.startsWith('//') && !exists(v)) problems.push(`${rel}: missing asset ${v}`);
  });
  $('script').each((_, s) => {
    const type = $(s).attr('type') || '';
    const src = $(s).attr('src');
    if (type === 'text/x-cargo-inert') return;
    if (src && ALLOWED_SCRIPTS.includes(src)) return;
    const body = $(s).text();
    if (!src && /PORTFOLIO_CONFIG|Portfolio/.test(body)) return;
    problems.push(`${rel}: unexpected active script ${src || body.slice(0, 80)}`);
  });
  for (const h of cargoHosts) {
    const n = raw.split('//' + h).length - 1;
    if (n) problems.push(`${rel}: ${n} reference(s) to ${h} not localized`);
  }
  const fontRefs = raw.split('//type.cargo.site').length - 1;
  if (fontRefs) {
    const msg = `${rel}: ${fontRefs} font reference(s) to type.cargo.site (fonts mode: ${config.assets.fonts.mode})`;
    (config.assets.fonts.mode === 'remote' ? notes : problems).push(msg);
  }
  if (config.assets.fonts.mode === 'replace') {
    for (const f of Object.values(config.assets.fonts.replace || {})) {
      if (!fs.existsSync(path.join(SITE, f))) problems.push(`replacement font missing: ${f}`);
    }
  }
  // Cargo's static not-found page has no Cargo components and needs no runtime.
  if (raw.includes('class="page') && !raw.includes('/assets/portfolio/portfolio.js')) problems.push(`${rel}: portfolio runtime not included`);
}

for (const f of files) {
  const size = fs.statSync(f).size;
  if (size > 100 * 1024 * 1024) problems.push(`${path.relative(SITE, f)} is ${(size / 1e6).toFixed(0)} MB (GitHub limit is 100 MB)`);
  else if (size > 50 * 1024 * 1024) notes.push(`${path.relative(SITE, f)} is ${(size / 1e6).toFixed(0)} MB (GitHub warns above 50 MB)`);
}
const total = files.reduce((a, f) => a + fs.statSync(f).size, 0);
if (total > 1024 * 1024 * 1024) problems.push(`site/ is ${(total / 1e9).toFixed(2)} GB; GitHub Pages sites are limited to 1 GB`);

const cname = path.join(SITE, 'CNAME');
if (!fs.existsSync(cname) || fs.readFileSync(cname, 'utf8').trim() !== config.domain) problems.push(`site/CNAME must contain ${config.domain}`);

notes.forEach((n) => console.log(`note: ${n}`));
problems.forEach((p) => console.log(`FAIL: ${p}`));
console.log(`\n${files.length} files, ${(total / 1e6).toFixed(1)} MB. ${problems.length} problem(s).`);
process.exit(problems.length ? 1 : 0);
