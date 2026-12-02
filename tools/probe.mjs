// Measures Cargo's runtime behavior on the live source site and checks that the
// portfolio runtime reproduces it. Writes site/assets/portfolio/config.json and
// reports/probe.json. Run before capture whenever Cargo might have changed.
import fs from 'node:fs';
import path from 'node:path';
import { config, launch, newContext, writeJSON, readJSON, SITE, REPORTS, ROOT } from './lib/common.mjs';

const portfolioSrc = fs.readFileSync(path.join(SITE, 'assets', 'portfolio', 'portfolio.js'), 'utf8');
const sizes = [
  { width: 1440, height: 900, isMobile: false },
  { width: 1024, height: 768, isMobile: false },
  { width: 768, height: 1024, isMobile: true },
  { width: 390, height: 844, isMobile: true },
  { width: 844, height: 390, isMobile: true },
];

const browser = await launch();
const results = { measuredAt: new Date().toISOString(), viewports: [], marquee: [] };

for (const vp of sizes) {
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  await page.goto(config.source + '/', { waitUntil: 'networkidle', timeout: 90_000 });
  await page.waitForTimeout(config.settleMs);

  const cargo = await page.evaluate(() => ({
    htmlClass: document.documentElement.className,
    bodyClass: document.body.className,
    vars: Object.fromEntries(
      ['--base-size', '--viewport-height', '--min-viewport-height'].map((v) => [
        v, document.documentElement.style.getPropertyValue(v),
      ])
    ),
    resizeParent: [...document.querySelectorAll('marquee-set, media-item, gallery-columnized, column-set')]
      .slice(0, 6)
      .map((h) => {
        const st = h.shadowRoot && [...h.shadowRoot.querySelectorAll('style')].map((s) => s.textContent).join('');
        const m = st && st.match(/--resize-parent-width:\s*([\d.]+)px/);
        const p = h.parentElement;
        if (!m || !p) return null;
        const cs = getComputedStyle(p);
        const cw = p.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
          - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
        return { tag: h.tagName, cargo: +m[1], parentContent: +cw.toFixed(3) };
      })
      .filter(Boolean),
  }));

  // Run the portfolio runtime's math in an isolated scratch element set and compare.
  const ours = await page.evaluate((src) => {
    const saved = {
      cls: document.documentElement.className,
      body: document.body.className,
      style: document.documentElement.getAttribute('style'),
    };
    window.PORTFOLIO_CONFIG = { marquee: { enabled: false }, layout: false };
    new Function(src)();
    window.Portfolio.onBody();
    const out = {
      htmlClass: document.documentElement.className,
      bodyClass: document.body.className,
      baseSize: document.documentElement.style.getPropertyValue('--base-size'),
    };
    document.documentElement.className = saved.cls;
    document.body.className = saved.body;
    document.documentElement.setAttribute('style', saved.style || '');
    return out;
  }, portfolioSrc);

  const baseMatch = Math.abs(parseFloat(cargo.vars['--base-size']) - parseFloat(ours.baseSize)) < 0.01;
  const mobileMatch = cargo.bodyClass.split(' ').includes('mobile') === ours.bodyClass.split(' ').includes('mobile');
  results.viewports.push({ vp, cargo, portfolio: ours, baseMatch, mobileMatch });
  console.log(`${vp.width}x${vp.height}: base ${cargo.vars['--base-size']} vs portfolio ${ours.baseSize} ${baseMatch ? 'OK' : 'MISMATCH'}; mobile ${mobileMatch ? 'OK' : 'MISMATCH'}`);

  // Marquee speed in px/s, measured from Cargo's own transform.
  const mq = await page.evaluate(async () => {
    const m = document.querySelector('marquee-set');
    if (!m || !m.shadowRoot) return null;
    m.scrollIntoView();
    await new Promise((r) => setTimeout(r, 600));
    const track = m.shadowRoot.querySelector('.marquee-contents');
    const read = () => {
      const t = track.style.transform.match(/translate\((-?[\d.]+)px/);
      return t ? +t[1] : null;
    };
    const a = read(); const t0 = performance.now();
    await new Promise((r) => setTimeout(r, 2000));
    const b = read(); const dt = (performance.now() - t0) / 1000;
    return {
      speedAttr: +m.getAttribute('speed'),
      pxPerSec: a !== null && b !== null ? (b - a) / dt : null,
      baseSize: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--base-size')),
    };
  });
  if (mq && mq.pxPerSec) results.marquee.push({ vp: `${vp.width}x${vp.height}`, ...mq });
  await ctx.close();
}
// Component layout: run the portfolio runtime's layout code on Cargo's own DOM and
// check it reproduces the values Cargo computed (column widths, gutters, gallery
// frames, marquee sizing, bodycopy --fit-height and --resize-parent-width).
results.layout = [];
const layoutRoutes = ['/', '/about', '/playground', '/ugg-details', '/apple-festival-details', '/moment-details', '/your-first-bottle-of-wine-details', '/download-now-details'];
for (const vp of sizes) {
  for (const route of layoutRoutes) {
    const ctx = await newContext(browser, vp);
    const page = await ctx.newPage();
    await page.goto(config.source + route, { waitUntil: 'networkidle', timeout: 90_000 });
    await page.waitForTimeout(config.settleMs);
    const res = await page.evaluate((src) => {
      const hosts = [];
      const walk = (r) => r.querySelectorAll('*').forEach((e) => {
        if (/^(COLUMN-SET|GALLERY-COLUMNIZED|GALLERY-JUSTIFY|GALLERY-GRID|MARQUEE-SET)$/.test(e.tagName)) hosts.push(e);
        if (e.shadowRoot) walk(e.shadowRoot);
      });
      walk(document);
      const nums = (t) => (t.match(/-?\d+(\.\d+)?px/g) || []).map(parseFloat);
      const read = () => {
        const out = {};
        document.querySelectorAll('.page').forEach((pg) => {
          if (pg.style.getPropertyValue('--pin-padding-top') || pg.style.getPropertyValue('--pin-padding-bottom')) {
            out['page#' + pg.id] = [parseFloat(pg.style.paddingTop) || 0, parseFloat(pg.style.paddingBottom) || 0];
          }
        });
        document.querySelectorAll('bodycopy').forEach((b, i) => {
          out['bodycopy' + i] = [parseFloat(b.style.getPropertyValue('--fit-height')), parseFloat(b.style.getPropertyValue('--resize-parent-width'))];
        });
        hosts.forEach((h, i) => {
          const css = [...h.shadowRoot.querySelectorAll('style')].filter((s) => s.id !== 'uses-host')
            .map((s) => s.textContent).join('').replace(/transform:[^;]*;/g, '');
          const cols = [...h.shadowRoot.querySelectorAll('.columns-column')].map((c) => parseFloat(c.style.width))
            .concat([...h.shadowRoot.querySelectorAll('.justify-row')].map((r) => parseFloat(r.style.getPropertyValue('--frame-padding')) + r.querySelectorAll('slot').length / 1000));
          out[h.tagName.toLowerCase() + i] = nums(css).concat(cols);
        });
        return out;
      };
      const cargo = read();
      window.PORTFOLIO_CONFIG = { marquee: { enabled: false }, layout: false };
      new Function(src)();
      window.Portfolio.layoutOnce();
      const ours = read();
      const mismatches = [];
      for (const k of Object.keys(cargo)) {
        const a = cargo[k], b = ours[k] || [];
        if (a.length !== b.length || a.some((v, j) => !(Math.abs(v - b[j]) < 0.02 || (isNaN(v) && isNaN(b[j]))))) {
          mismatches.push({ key: k, cargo: a, portfolio: b });
        }
      }
      return { checked: Object.keys(cargo).length, mismatches };
    }, portfolioSrc);
    results.layout.push({ vp: `${vp.width}x${vp.height}`, route, ...res });
    console.log(`layout ${vp.width}x${vp.height} ${route}: ${res.checked} components, ${res.mismatches.length ? res.mismatches.map((m) => m.key).join(', ') + ' MISMATCH' : 'OK'}`);
    await ctx.close();
  }
}

// Quick-view (click-to-zoom): timings, easing, padding and item grouping, checked
// against the constants in site/assets/portfolio/quick-view.js.
const qvSrc = fs.readFileSync(path.join(SITE, 'assets', 'portfolio', 'quick-view.js'), 'utf8');
const qvDuration = +(/var DURATION = (\d+);/.exec(qvSrc) || [])[1];
results.quickView = [];
for (const vp of [sizes[0], sizes[3]]) {
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  await page.goto(config.source + '/moment-details', { waitUntil: 'networkidle', timeout: 90_000 });
  await page.waitForTimeout(config.settleMs);
  const first = (await page.$$('media-item.zoomable'))[0];
  if (!first) {
    await ctx.close();
    continue;
  }
  await first.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    window.__qvAnims = [];
    const seen = new Set();
    const t0 = performance.now();
    const tick = () => {
      for (const a of document.getAnimations()) {
        if (seen.has(a)) continue;
        seen.add(a);
        const t = a.effect && a.effect.target;
        const cls = t && typeof t.className === 'string' ? t.className : '';
        if (/quick-view-(bg|zoom-wrap)/.test(cls)) {
          window.__qvAnims.push({ target: cls.split(' ')[0], duration: a.effect.getComputedTiming().duration, easing: a.effect.getTiming().easing });
        }
      }
      if (performance.now() - t0 < 800) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await first.click();
  await page.waitForTimeout(1000);
  const m = await page.evaluate(() => {
    const q = document.querySelector('.quick-view:not(.quick-view-navigation)');
    const inGallery = [...document.querySelectorAll('media-item.zoomable')]
      .filter((x) => x.parentElement.tagName.startsWith('GALLERY-')).map((x) => x.getAttribute('hash'));
    const shown = [...q.querySelectorAll('.quick-view-holder media-item')].map((x) => x.getAttribute('hash'));
    return { anims: window.__qvAnims, padding: getComputedStyle(q).paddingLeft, galleryItemsInPageGroup: shown.filter((h) => inGallery.includes(h)).length };
  });
  const zoom = m.anims.find((a) => a.target === 'quick-view-zoom-wrap');
  const bg = m.anims.find((a) => a.target === 'quick-view-bg');
  const ok = !!(zoom && bg && zoom.duration === qvDuration && bg.duration === qvDuration && zoom.easing === 'ease-in-out' && m.galleryItemsInPageGroup === 0);
  results.quickView.push({ vp: `${vp.width}x${vp.height}`, ...m, ok });
  console.log(`quick-view ${vp.width}x${vp.height}: zoom ${zoom && zoom.duration}ms ${zoom && zoom.easing}, backdrop ${bg && bg.duration}ms ${bg && bg.easing}, padding ${m.padding}, gallery items grouped separately: ${m.galleryItemsInPageGroup === 0} ${ok ? 'OK' : 'MISMATCH'}`);
  await ctx.close();
}
await browser.close();

// Decide whether marquee speed is constant or scales with --base-size.
const ms = results.marquee.filter((m) => m.pxPerSec > 0);
let marquee = { enabled: true, trackSelector: '.marquee-contents' };
if (ms.length) {
  const perSpeed = ms.map((m) => m.pxPerSec / m.speedAttr);
  const spread = (Math.max(...perSpeed) - Math.min(...perSpeed)) / Math.min(...perSpeed);
  const perBase = ms.map((m) => m.pxPerSec / m.speedAttr / m.baseSize);
  const spreadBase = (Math.max(...perBase) - Math.min(...perBase)) / Math.min(...perBase);
  const ref = ms[0];
  marquee = {
    ...marquee,
    pxPerSecPerSpeed: +(ref.pxPerSec / ref.speedAttr).toFixed(4),
    scalesWithBaseSize: spreadBase < spread,
    referenceBaseSize: ref.baseSize,
  };
  console.log(`marquee: ${marquee.pxPerSecPerSpeed} px/s per speed unit, scales with base size: ${marquee.scalesWithBaseSize}`);
}

const prev = readJSON(path.join(SITE, 'assets', 'portfolio', 'config.json'), {});
writeJSON(path.join(SITE, 'assets', 'portfolio', 'config.json'), { ...prev, marquee });
writeJSON(path.join(REPORTS, 'probe.json'), results);

const bad = [...results.viewports.filter((v) => !v.baseMatch || !v.mobileMatch), ...results.layout.filter((l) => l.mismatches.length), ...results.quickView.filter((q) => !q.ok)];
console.log(bad.length ? `\n${bad.length} viewport(s) where the portfolio runtime does not match Cargo. See reports/probe.json.` : '\nPortfolio runtime matches Cargo at every probed viewport.');
process.exit(bad.length ? 1 : 0);
