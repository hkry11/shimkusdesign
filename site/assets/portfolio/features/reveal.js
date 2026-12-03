// Load and scroll fade-ups on Playground, About and the project pages.
// Big blocks fade up one after another on load, 0.45s apart (0.75s each, like Cargo's
// PLAYGROUND title). Images fade up as they scroll into view (0.36s each); images that
// appear together follow left to right, 0.216s apart, and the ones in view on load wait
// until the blocks above them have started.
//   Playground: title (Cargo's own animation), Context block, then the images.
//   About: the photo with the drawing, then the text and the experience column, left to right.
//   Project pages: title, info, then the rest of the page, with images on scroll.
(function () {
  var path = location.pathname;
  var playground = /^\/playground\/?$/.test(path);
  var about = /^\/about\/?$/.test(path);
  var project = /-details\/?$/.test(path);
  if (!playground && !about && !project) return;
  if (!window.IntersectionObserver) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var BLOCK = { gap: 0.45, duration: 0.75 };
  var IMAGE = { stagger: 0.216 };
  var imagesFrom = 0;
  var t0 = performance.now();

  function block(el, delay) {
    if (!el || el.classList.contains('reveal-in')) return;
    el.style.setProperty('--reveal-in-delay', delay + 's');
    el.style.setProperty('--reveal-in-duration', BLOCK.duration + 's');
    el.classList.add('reveal-in');
    settle(el);
  }

  function settle(el) {
    el.addEventListener('animationend', function done(e) {
      if (e.target !== el) return;
      el.removeEventListener('animationend', done);
      el.classList.remove('reveal-in');
      el.style.removeProperty('--reveal-in-delay');
      el.style.removeProperty('--reveal-in-duration');
    });
  }

  function hasMedia(el) {
    return el.nodeName === 'MEDIA-ITEM' || !!(el.querySelector && el.querySelector('media-item'));
  }

  function show(entries, observer) {
    var hits = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
    if (!hits.length) return;
    var base = Math.max(0, imagesFrom - (performance.now() - t0) / 1000);
    var lefts = hits.map(function (el) { return Math.round(el.getBoundingClientRect().left); });
    var cols = lefts.slice().sort(function (a, b) { return a - b; }).filter(function (v, i, a) { return i === 0 || v - a[i - 1] > 4; });
    hits.forEach(function (el, i) {
      observer.unobserve(el);
      var col = 0;
      cols.forEach(function (c, k) { if (lefts[i] >= c - 4) col = k; });
      el.style.setProperty('--reveal-in-delay', (base + col * IMAGE.stagger) + 's');
      el.classList.remove('reveal-wait');
      el.classList.add('reveal-in');
      settle(el);
    });
  }

  function onScroll(items) {
    if (!items.length) return;
    var observer = new IntersectionObserver(show, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) {
      el.classList.add('reveal-wait');
      observer.observe(el);
    });
  }

  function children(el) {
    return Array.prototype.filter.call(el.children, function (c) { return c.nodeName !== 'BR'; });
  }

  function playgroundPage(page) {
    var header = page.querySelector('#reveal-header');
    if (!header) return;
    var el = header.nextElementSibling;
    while (el && el.nodeName === 'BR') el = el.nextElementSibling;
    if (!el || el.nodeName !== 'COLUMN-SET') return;
    block(el, BLOCK.gap);
    if (el.nextElementSibling && el.nextElementSibling.nodeName === 'HR') block(el.nextElementSibling, BLOCK.gap);
    imagesFrom = BLOCK.gap + IMAGE.stagger;
    onScroll(Array.prototype.slice.call(page.querySelectorAll('gallery-columnized > media-item')));
  }

  function aboutPage(page) {
    var set = page.querySelector('bodycopy > column-set');
    if (!set) return;
    var units = children(set).filter(function (u) { return u.nodeName === 'COLUMN-UNIT'; });
    if (!units.length) return;
    block(units[0], 0);
    units.slice(1).forEach(function (u, i) { block(u, BLOCK.gap + i * IMAGE.stagger); });
    var last = BLOCK.gap + Math.max(0, units.length - 2) * IMAGE.stagger;
    var after = false;
    children(set.parentNode).forEach(function (el) {
      if (el === set) { after = true; return; }
      if (after) block(el, last);
    });
  }

  function projectPage(page) {
    var title = page.querySelector('h1.project-title');
    var meta = page.querySelector('column-set.project-meta');
    if (!title || !meta || title.parentNode !== meta.parentNode) return;
    var rest = 2 * BLOCK.gap;
    block(title, 0);
    block(meta, BLOCK.gap);
    imagesFrom = rest;
    var images = [];
    var after = false;
    children(title.parentNode).forEach(function (el) {
      if (el === meta) { after = true; return; }
      if (!after) return;
      if (!hasMedia(el)) { block(el, rest); return; }
      if (el.nodeName === 'MEDIA-ITEM') { images.push(el); return; }
      if (el.nodeName === 'COLUMN-SET') {
        children(el).forEach(function (u) { if (!hasMedia(u)) block(u, rest); });
      }
      Array.prototype.forEach.call(el.querySelectorAll('media-item'), function (m) { images.push(m); });
    });
    onScroll(images);
  }

  function run() {
    t0 = performance.now();
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned)'), function (page) {
      if (playground) playgroundPage(page);
      else if (about) aboutPage(page);
      else projectPage(page);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
