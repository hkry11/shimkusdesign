import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = path.join(ROOT, 'site');
export const SNAPSHOTS = path.join(ROOT, 'snapshots');
export const REPORTS = path.join(ROOT, 'reports');

export const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'mirror.config.json'), 'utf8'));

// Cargo checks the user agent as well as the viewport to decide "mobile".
export const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

export async function launch() {
  try {
    return await chromium.launch();
  } catch (err) {
    // Fall back to a system Chrome when Playwright's bundled browser is not installed.
    return chromium.launch({ channel: 'chrome' });
  }
}

export async function newContext(browser, vp) {
  return browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    isMobile: !!vp.isMobile,
    hasTouch: !!vp.isMobile,
    userAgent: vp.isMobile ? MOBILE_UA : undefined,
    reducedMotion: 'no-preference',
  });
}

export function routeToDir(route) {
  const slug = decodeURIComponent(route).replace(/^\/+|\/+$/g, '');
  return slug ? path.join(SITE, slug) : SITE;
}

export function normalizeRoute(route) {
  const slug = decodeURIComponent(route.split('#')[0].split('?')[0]).replace(/^\/+|\/+$/g, '');
  return slug ? `/${slug}/` : '/';
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function writeJSON(file, data) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

export function readJSON(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function loadSerializer() {
  const src = fs.readFileSync(path.join(ROOT, 'tools', 'lib', 'serialize-in-page.js'), 'utf8');
  return src.replace(/^\s*\/\/.*$/gm, '').trim().replace(/;\s*$/, '');
}
