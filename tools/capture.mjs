// Renders every Cargo page at desktop and mobile sizes, serializes the rendered
// DOM, merges the two captures and writes static pages to site/.
//   node tools/capture.mjs                 all routes (auto-discovered)
//   node tools/capture.mjs --route /about  one route
//   node tools/capture.mjs --from-snapshots rebuild pages from snapshots/ (no Cargo access)
import fs from 'node:fs';
import path from 'node:path';
import {
  config, launch, newContext, loadSerializer, normalizeRoute, routeToDir,
  ensureDir, writeJSON, readJSON, SITE, SNAPSHOTS, ROOT,
} from './lib/common.mjs';
import { mergeCaptures } from './lib/merge.mjs';

const args = process.argv.slice(2);
const only = args.includes('--route') ? normalizeRoute(args[args.indexOf('--route') + 1]) : null;
const fromSnapshots = args.includes('--from-snapshots');

const serializer = loadSerializer();
const portfolioConfig = readJSON(path.join(SITE, 'assets', 'portfolio', 'config.json'), {});

async function capture(browser, route, vpName) {
  const vp = config.viewports[vpName];
  const ctx = await newContext(browser, vp);
  const page = await ctx.newPage();
  const url = config.source + (route === '/' ? '/' : route.replace(/\/$/, ''));
  const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 90_000 });
  await page.waitForSelector('.page', { timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  const snap = await page.evaluate(`(${serializer})(${JSON.stringify({
    sourceOrigin: config.source,
    settleMs: config.settleMs,
  })})`);
  snap.status = res ? res.status() : null;
  await ctx.close();
  return snap;
}

const browser = fromSnapshots ? null : await launch();
const queue = only ? [only] : [...config.startRoutes, ...config.extraRoutes].map(normalizeRoute);
const exclude = new Set(config.excludeRoutes.map(normalizeRoute));
const seen = new Set();
const manifest = { source: config.source, capturedAt: new Date().toISOString(), routes: [] };

while (queue.length) {
  const route = queue.shift();
  if (seen.has(route) || exclude.has(route)) continue;
  seen.add(route);
  process.stdout.write(`capturing ${route} ... `);
  try {
    const slugDir = path.join(SNAPSHOTS, route === '/' ? '_home' : route.replace(/^\/|\/$/g, ''));
    let desktop, mobile;
    if (fromSnapshots) {
      desktop = readJSON(path.join(slugDir, 'desktop.json'));
      mobile = readJSON(path.join(slugDir, 'mobile.json'));
      if (!desktop || !mobile) throw new Error(`no snapshot in ${path.relative(ROOT, slugDir)}`);
    } else {
      desktop = await capture(browser, route, 'desktop');
      mobile = await capture(browser, route, 'mobile');
      writeJSON(path.join(slugDir, 'desktop.json'), desktop);
      writeJSON(path.join(slugDir, 'mobile.json'), mobile);
    }

    const merged = mergeCaptures(desktop, mobile, portfolioConfig, config.features || []);
    const { stats } = merged;
    // Social previews should link to the site's own domain, as Cargo does for custom domains.
    let html = config.domain
      ? merged.html.replace(/(<meta property="og:url" content=")[^"]*/, `$1https://${config.domain}${route}`)
      : merged.html;
    // Font replacement (mirror.config.json > assets.fonts, decision D-1).
    const fontCss = config.assets.fonts.mode === 'replace' && config.assets.fonts.stylesheet;
    if (fontCss) html = html.replace('</head>', `<link rel="stylesheet" href="${fontCss}"></head>`);
    const outDir = routeToDir(route);
    ensureDir(outDir);
    fs.writeFileSync(path.join(outDir, 'index.html'), html);
    manifest.routes.push({
      route,
      title: desktop.title,
      status: desktop.status,
      merge: stats,
      scripts: desktop.report.scripts,
      videos: desktop.report.videos,
      fonts: desktop.report.fonts,
      warnings: [...desktop.report.warnings, ...mobile.report.warnings],
    });
    console.log(`ok (${stats.shared} shared, ${stats.desktopOnly} desktop-only, ${stats.mobileOnly} mobile-only, ${stats.variants} variant pairs)`);

    if (!only) {
      for (const [, to] of [...desktop.report.links, ...mobile.report.links]) {
        if (to.startsWith('/')) {
          const r = normalizeRoute(to);
          if (!seen.has(r)) queue.push(r);
        }
      }
    }
  } catch (err) {
    console.log(`FAILED: ${err.message}`);
    manifest.routes.push({ route, error: err.message });
  }
}

// Cargo's own not-found page becomes 404.html.
if (!only && !fromSnapshots) {
  try {
    const ctx = await newContext(browser, config.viewports.desktop);
    const page = await ctx.newPage();
    const res = await page.goto(config.source + '/__not-found-probe__', { waitUntil: 'networkidle', timeout: 90_000 });
    const body = res ? await res.text() : '';
    await ctx.close();
    if (!body.includes('__PRELOADED_STATE__')) {
      // Cargo answers unknown URLs with a fixed static document; keep it as served.
      fs.writeFileSync(path.join(SITE, '404.html'), body);
      manifest.notFoundPage = 'static';
      throw null;
    }
    const d = await capture(browser, '/__not-found-probe__/', 'desktop');
    const m = await capture(browser, '/__not-found-probe__/', 'mobile');
    fs.writeFileSync(path.join(SITE, '404.html'), mergeCaptures(d, m, portfolioConfig, config.features || []).html);
    manifest.notFoundPage = true;
  } catch (err) {
    if (err) manifest.notFoundPage = `failed: ${err.message}`;
  }
}

if (browser) await browser.close();

const manifestPath = path.join(SITE, '_mirror', 'manifest.json');
if (only) {
  const prev = readJSON(manifestPath, { routes: [] });
  prev.routes = prev.routes.filter((r) => r.route !== only).concat(manifest.routes);
  prev.capturedAt = manifest.capturedAt;
  writeJSON(manifestPath, prev);
} else {
  if (fromSnapshots) {
    const prev = readJSON(manifestPath, {});
    manifest.capturedAt = prev.capturedAt;
    manifest.notFoundPage = prev.notFoundPage;
  }
  writeJSON(manifestPath, manifest);
}
const failed = manifest.routes.filter((r) => r.error);
console.log(`\n${manifest.routes.length - failed.length} routes captured, ${failed.length} failed. Manifest: ${path.relative(ROOT, manifestPath)}`);
process.exit(failed.length ? 1 : 0);
