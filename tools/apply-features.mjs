// Re-applies the "features" list from mirror.config.json to every page in site/
// without re-capturing from Cargo. Removes tags of disabled features and adds
// tags for enabled ones. A feature with "head": true gets a blocking script in
// <head> (for things that must run before first paint, such as the theme).
// Also applies mirror.config.json > copyFixes (text corrections) to page text, and
// points images at the sharp copies listed in features/media/sharp/index.json
// (made by tools/sharpen.mjs).
//   node tools/apply-features.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { config, SITE } from './lib/common.mjs';

const features = config.features || [];
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!p.startsWith(path.join(SITE, 'assets'))) walk(p); }
    else if (e.name.endsWith('.html')) files.push(p);
  }
})(SITE);

for (const f of features.filter((f) => f.enabled)) {
  for (const asset of [f.css, f.js].filter(Boolean)) {
    if (!fs.existsSync(path.join(SITE, asset))) {
      console.error(`Feature "${f.id}" is enabled but ${asset} does not exist.`);
      process.exit(1);
    }
  }
}

function routeOf(file) {
  const rel = path.relative(SITE, file).split(path.sep).join('/');
  return '/' + rel.replace(/index\.html$/, '');
}

function applyCopyFixes($, file) {
  const route = routeOf(file);
  const fixes = (config.copyFixes || []).filter((f) => !f.route || f.route === route);
  if (!fixes.length) return;
  (function walk(node) {
    for (const child of [...(node.children || [])]) {
      if (child.type === 'text') {
        for (const f of fixes) {
          if (!child.data.includes(f.from)) continue;
          child.data = child.data.split(f.from).join(f.to);
          // "line": the text was a line of its own, so its line break goes too.
          if (f.line && $(child.next).is('br')) $(child.next).remove();
        }
      } else if (child.type === 'tag' && !['script', 'style', 'template'].includes(child.name)) {
        walk(child);
      }
    }
  })($('body')[0]);
}

const SHARP_INDEX = path.join(SITE, 'assets/portfolio/features/media/sharp/index.json');
const sharp = fs.existsSync(SHARP_INDEX) ? JSON.parse(fs.readFileSync(SHARP_INDEX, 'utf8')) : {};

// Captured image paths look like /assets/remote/freight.cargo.site/w/<width>/[q/<quality>/]i/<hash>/<name>.
function applySharp(html) {
  return html.replace(/(<img\b[^>]*?\ssrc=")(\/assets\/remote\/freight\.cargo\.site\/w\/\d+\/(?:q\/\d+\/)?i\/([A-Za-z0-9]+)\/[^"]*)"/g,
    (all, pre, src, hash) => (sharp[hash] ? `${pre}/assets/portfolio/features/media/sharp/${sharp[hash].file}"` : all));
}

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const $ = cheerio.load(raw);
  $('[data-feature]').remove();
  for (const f of features.filter((f) => f.enabled)) {
    if (f.css) $('head').append(`<link rel="stylesheet" href="${f.css}" data-feature="${f.id}">`);
    if (f.js && f.head) $('head').append(`<script src="${f.js}" data-feature="${f.id}"></script>`);
    else if (f.js) $('body').append(`<script src="${f.js}" defer data-feature="${f.id}"></script>`);
  }
  applyCopyFixes($, file);
  fs.writeFileSync(file, '<!DOCTYPE html>\n' + applySharp($.html().replace(/^<!DOCTYPE html>\s*/i, '')));
}
const on = features.filter((f) => f.enabled).map((f) => f.id);
console.log(`${files.length} pages updated. Enabled features: ${on.length ? on.join(', ') : 'none'}`);
