// Renders every Cargo page at desktop and mobile sizes, serializes the rendered
// DOM, merges the two captures and writes static pages to site/.
//   node tools/capture.mjs                 all routes (auto-discovered)
//   node tools/capture.mjs --route /about  one route
import fs from 'node:fs';
import path from 'node:path';
import {
  config, launch, newContext, loadSerializer, normalizeRoute, routeToDir,
  ensureDir, writeJSON, readJSON, SITE, SNAPSHOTS, ROOT,
} from './lib/common.mjs';
import { mergeCaptures } from './lib/merge.mjs';

const args = process.argv.slice(2);
const only = args.includes('--route') ? normalizeRoute(args[args.indexOf('--route') + 1]) : null;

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

const browser = await launch();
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
    const desktop = await capture(browser, route, 'desktop');
    const mobile = await capture(browser, route, 'mobile');
    const slugDir = path.join(SNAPSHOTS, route === '/' ? '_home' : route.replace(/^\/|\/$/g, ''));
    writeJSON(path.join(slugDir, 'desktop.json'), desktop);
    writeJSON(path.join(slugDir, 'mobile.json'), mobile);

    const { html, stats } = mergeCaptures(desktop, mobile, portfolioConfig, config.features || []);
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
if (!only) {
  try {
    const d = await capture(browser, '/__shimkus-404-probe__/', 'desktop');
    const m = await capture(browser, '/__shimkus-404-probe__/', 'mobile');
    fs.writeFileSync(path.join(SITE, '404.html'), mergeCaptures(d, m, portfolioConfig, config.features || []).html);
    manifest.notFoundPage = true;
  } catch (err) {
    manifest.notFoundPage = `failed: ${err.message}`;
  }
}

await browser.close();

const manifestPath = path.join(SITE, '_mirror', 'manifest.json');
if (only) {
  const prev = readJSON(manifestPath, { routes: [] });
  prev.routes = prev.routes.filter((r) => r.route !== only).concat(manifest.routes);
  prev.capturedAt = manifest.capturedAt;
  writeJSON(manifestPath, prev);
} else {
  writeJSON(manifestPath, manifest);
}
const failed = manifest.routes.filter((r) => r.error);
console.log(`\n${manifest.routes.length - failed.length} routes captured, ${failed.length} failed. Manifest: ${path.relative(ROOT, manifestPath)}`);
process.exit(failed.length ? 1 : 0);
