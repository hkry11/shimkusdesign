// Runs inside the browser on a fully rendered Cargo page.
// Turns the live DOM (including Cargo's shadow DOM) into static HTML using
// Declarative Shadow DOM, neutralizes every script, and rewrites internal links.
// Returned report lists everything that was changed so nothing is silent.
async ({ sourceOrigin, settleMs }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Cargo loads media near the viewport and swaps it back to a placeholder once it is
  // far away, so the real sources are recorded per element while scrolling and
  // restored right before serializing.
  const isPlaceholder = (v) => !v || v.startsWith('data:');
  const mediaSeen = new Map();
  const recordMedia = (root) => {
    root.querySelectorAll('*').forEach((el) => {
      if (el.tagName === 'IMG' || el.tagName === 'VIDEO' || el.tagName === 'SOURCE') {
        const rec = mediaSeen.get(el) || {};
        for (const a of ['src', 'srcset', 'poster']) {
          const v = el.getAttribute(a);
          if (!isPlaceholder(v)) rec[a] = v;
        }
        mediaSeen.set(el, rec);
      }
      if (el.shadowRoot) recordMedia(el.shadowRoot);
    });
  };
  const step = Math.max(200, Math.floor(window.innerHeight * 0.5));
  for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
    window.scrollTo(0, y);
    await sleep(350);
    recordMedia(document);
  }
  window.scrollTo(0, 0);
  await sleep(settleMs);
  recordMedia(document);

  const walk = (root, els, roots) => {
    root.querySelectorAll('*').forEach((el) => {
      els.push(el);
      if (el.shadowRoot) {
        roots.push(el.shadowRoot);
        walk(el.shadowRoot, els, roots);
      }
    });
    return { els, roots };
  };
  const { els, roots } = walk(document, [], []);

  const report = { scripts: [], links: [], videos: [], fonts: [], warnings: [] };

  // Videos: Cargo sets playback flags as properties, persist them as attributes.
  for (const v of els.filter((e) => e.tagName === 'VIDEO')) {
    if (v.autoplay || !v.paused) v.setAttribute('autoplay', '');
    if (v.muted) v.setAttribute('muted', '');
    if (v.loop) v.setAttribute('loop', '');
    v.setAttribute('playsinline', '');
    report.videos.push(v.currentSrc || v.getAttribute('src'));
  }

  // Scripts: nothing from Cargo executes in the static copy. Inline/custom scripts
  // are kept in the markup but made inert, so behavior matches what actually ran.
  for (const s of els.filter((e) => e.tagName === 'SCRIPT')) {
    const text = s.textContent || '';
    if (text.startsWith('window.__PRELOADED_STATE__')) {
      report.scripts.push({ action: 'removed', what: 'Cargo preloaded state' });
      s.remove();
      continue;
    }
    report.scripts.push({
      action: 'made-inert',
      src: s.src || null,
      inline: s.src ? null : text.slice(0, 160),
    });
    s.setAttribute('data-cargo-original-type', s.type || 'text/javascript');
    s.type = 'text/x-cargo-inert';
  }

  // Links: Cargo routes "about" style relative links in JS. Make them real URLs.
  const sourceHost = new URL(sourceOrigin).host;
  for (const a of els.filter((e) => e.tagName === 'A' && e.hasAttribute('href'))) {
    const raw = a.getAttribute('href');
    const rel = a.getAttribute('rel') || '';
    let out = raw;
    if (rel.includes('home-page')) out = '/';
    else if (/^(mailto:|tel:|#.)/.test(raw)) out = raw;
    else {
      try {
        const u = new URL(raw, location.href);
        if (u.host === sourceHost) {
          const slug = decodeURIComponent(u.pathname.replace(/^\/+|\/+$/g, ''));
          out = slug ? `/${slug}/` : '/';
          if (u.hash) out += u.hash;
        }
      } catch (e) {
        report.warnings.push(`unparseable href: ${raw}`);
      }
    }
    if (out !== raw) {
      a.setAttribute('href', out);
      report.links.push([raw, out]);
    }
  }

  // Fonts actually used, so the build can verify they load off-Cargo.
  for (const f of document.fonts) {
    if (f.status === 'loaded') report.fonts.push(`${f.family}|${f.style}|${f.weight}`);
  }
  report.fonts = [...new Set(report.fonts)];

  // Restore recorded media sources synchronously, so Cargo cannot swap them back
  // before the DOM is serialized below.
  let restored = 0;
  for (const [el, rec] of mediaSeen) {
    for (const [a, v] of Object.entries(rec)) {
      if (isPlaceholder(el.getAttribute(a))) {
        el.setAttribute(a, v);
        restored++;
      }
    }
  }
  report.mediaRestored = restored;
  for (const [el] of mediaSeen) {
    if (el.tagName === 'IMG' && isPlaceholder(el.getAttribute('src'))) {
      report.warnings.push(`image never loaded: ${el.getAttribute('width')}x${el.getAttribute('height')}`);
    }
  }

  // Per-page fragments, used to merge desktop and mobile captures.
  const pages = [...document.querySelectorAll('.page[id]')].map((p) => ({
    id: p.id,
    tag: p.tagName.toLowerCase(),
    attrs: [...p.attributes].map((a) => [a.name, a.value]),
    parentSelector: p.parentElement
      ? p.parentElement.tagName.toLowerCase() +
        (p.parentElement.id ? `#${p.parentElement.id}` : '') +
        [...p.parentElement.classList].map((c) => `.${c}`).join('')
      : null,
    prevId: p.previousElementSibling && p.previousElementSibling.id ? p.previousElementSibling.id : null,
    html: p.getHTML({ serializableShadowRoots: true, shadowRoots: roots }),
  }));

  const htmlAttrs = [...document.documentElement.attributes].map((a) => [a.name, a.value]);
  const bodyAttrs = [...document.body.attributes].map((a) => [a.name, a.value]);
  const html =
    '<!DOCTYPE html>\n' +
    `<html${htmlAttrs.map(([k, v]) => ` ${k}="${v.replace(/"/g, '&quot;')}"`).join('')}>` +
    document.documentElement.getHTML({ serializableShadowRoots: true, shadowRoots: roots }) +
    '</html>';

  return {
    url: location.href,
    title: document.title,
    viewport: { w: window.innerWidth, h: window.innerHeight },
    htmlAttrs,
    bodyAttrs,
    pages,
    html,
    report,
  };
};
