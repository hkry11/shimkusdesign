// Merges a desktop and a mobile capture of the same route into one document.
// Cargo renders some pages (e.g. the mobile header) only on one screen type and
// may build a page differently per screen. Those get data-cargo-screen and the
// portfolio runtime shows the right one, so both layouts are preserved exactly.
import * as cheerio from 'cheerio';

const VIEWPORT_VARS = [
  '--base-size', '--viewport-height', '--min-viewport-height',
  '--visible-viewport-height', '--visible-viewport-offset',
];
// Classes Cargo's runtime toggles per screen; the portfolio runtime re-applies them live.
const RUNTIME_CLASSES = ['mobile'];

const escAttr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const outer = (p) =>
  `<${p.tag}${p.attrs.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('')}>${p.html}</${p.tag}>`;

// Pixel values legitimately differ per viewport (the portfolio runtime recomputes them), so
// they are ignored when deciding whether two captures are structurally the same.
const normalize = (s) =>
  s.replace(/-?\d+(\.\d+)?px/g, 'Npx')
    .replace(/\s(class)="([^"]*)"/g, (m, k, v) =>
      ` class="${v.split(/\s+/).filter((c) => !RUNTIME_CLASSES.includes(c)).join(' ')}"`)
    .replace(/part="([^"]*)"/g, (m, v) => `part="${v.replace(/video-(playing|paused)/g, 'video-state')}"`);

function cleanStyle(style) {
  return (style || '')
    .split(';')
    .map((d) => d.trim())
    .filter((d) => d && !VIEWPORT_VARS.some((v) => d.startsWith(v + ':')))
    .join('; ');
}

function cleanClasses($el) {
  for (const c of RUNTIME_CLASSES) $el.removeClass(c);
}

export function mergeCaptures(desktop, mobile, portfolioConfig = {}, features = []) {
  const $ = cheerio.load(desktop.html);
  const stats = { shared: 0, variants: 0, desktopOnly: 0, mobileOnly: 0 };
  const mobilePages = new Map(mobile.pages.map((p) => [p.id, p]));
  const desktopIds = new Set(desktop.pages.map((p) => p.id));

  for (const dp of desktop.pages) {
    const $el = $(`[id="${dp.id}"].page`).first();
    const mp = mobilePages.get(dp.id);
    if (!mp) {
      $el.attr('data-cargo-screen', 'desktop');
      stats.desktopOnly++;
    } else if (normalize(dp.html) === normalize(mp.html)) {
      stats.shared++;
    } else {
      $el.attr('data-cargo-screen', 'desktop');
      const $m = $(outer(mp));
      $m.attr('data-cargo-screen', 'mobile');
      cleanClasses($m);
      $el.after($m);
      stats.variants++;
    }
  }

  for (const mp of mobile.pages) {
    if (desktopIds.has(mp.id)) continue;
    const $m = $(outer(mp));
    $m.attr('data-cargo-screen', 'mobile');
    cleanClasses($m);
    const $prev = mp.prevId ? $(`[id="${mp.prevId}"].page`).last() : null;
    if ($prev && $prev.length) {
      $prev.after($m);
    } else {
      const $parent = mp.parentSelector ? $(mp.parentSelector).first() : null;
      if ($parent && $parent.length) $parent.prepend($m);
      else $('body').prepend($m);
    }
    stats.mobileOnly++;
  }

  const $html = $('html');
  const htmlStyle = cleanStyle($html.attr('style'));
  htmlStyle ? $html.attr('style', htmlStyle) : $html.removeAttr('style');
  cleanClasses($html);
  if (!$html.attr('class')) $html.removeAttr('class');
  cleanClasses($('body'));

  // The portfolio runtime must run before first paint so the correct layout is chosen.
  $('head').prepend(
    `<script>window.PORTFOLIO_CONFIG=${JSON.stringify(portfolioConfig)};</script>` +
    '<script src="/assets/portfolio/portfolio.js"></script>' +
    '<link rel="stylesheet" href="/assets/portfolio/portfolio.css">'
  );
  $('body').prepend('<script>window.Portfolio&&Portfolio.onBody();</script>');

  // Enabled features (mirror.config.json "features") load after Cargo's styles,
  // from their own files, so re-mirroring never overwrites them.
  for (const f of features.filter((f) => f.enabled)) {
    if (f.css) $('head').append(`<link rel="stylesheet" href="${f.css}" data-feature="${f.id}">`);
    if (f.js) $('body').append(`<script src="${f.js}" defer data-feature="${f.id}"></script>`);
  }

  return { html: '<!DOCTYPE html>\n' + $.html().replace(/^<!DOCTYPE html>\s*/i, ''), stats };
}
