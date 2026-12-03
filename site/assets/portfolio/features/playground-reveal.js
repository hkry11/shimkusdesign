// Playground: the Context block (and the line under it) fades up after the PLAYGROUND
// title, then each image fades up as it scrolls into view, like the home page projects.
// Images that come into view together follow each other left to right. Image timing is
// about half the home page's (0.36s fade, 0.216s apart); the images in view on load
// start once the Context block has started.
(function () {
  if (!/^\/playground\/?$/.test(location.pathname)) return;
  if (!window.IntersectionObserver) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var STAGGER = 0.216;
  var CONTEXT = { delay: 0.45, duration: 0.75 };
  var start = CONTEXT.delay + 0.27;

  function context(page) {
    var header = page.querySelector('#reveal-header');
    var el = header && header.nextElementSibling;
    while (el && el.nodeName === 'BR') el = el.nextElementSibling;
    if (!el || el.nodeName !== 'COLUMN-SET') return;
    [el, el.nextElementSibling && el.nextElementSibling.nodeName === 'HR' ? el.nextElementSibling : null].forEach(function (n) {
      if (!n) return;
      n.style.setProperty('--playground-delay', CONTEXT.delay + 's');
      n.style.setProperty('--playground-duration', CONTEXT.duration + 's');
      n.classList.add('playground-in');
    });
  }

  function show(entries, observer) {
    var hits = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
    if (!hits.length) return;
    var base = Math.max(0, start - (performance.now() - t0) / 1000);
    var lefts = hits.map(function (el) { return Math.round(el.getBoundingClientRect().left); });
    var cols = lefts.slice().sort(function (a, b) { return a - b; }).filter(function (v, i, a) { return i === 0 || v - a[i - 1] > 4; });
    hits.forEach(function (el, i) {
      observer.unobserve(el);
      var col = 0;
      cols.forEach(function (c, k) { if (lefts[i] >= c - 4) col = k; });
      el.style.setProperty('--playground-delay', (base + col * STAGGER) + 's');
      el.classList.remove('playground-wait');
      el.classList.add('playground-in');
      el.addEventListener('animationend', function done() {
        el.removeEventListener('animationend', done);
        el.classList.remove('playground-in');
        el.style.removeProperty('--playground-delay');
      });
    });
  }

  var t0 = performance.now();

  function run() {
    t0 = performance.now();
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned)'), context);
    var items = document.querySelectorAll('.page:not(.pinned) gallery-columnized > media-item');
    if (!items.length) return;
    var observer = new IntersectionObserver(show, { rootMargin: '0px 0px -8% 0px' });
    Array.prototype.forEach.call(items, function (el) {
      el.classList.add('playground-wait');
      observer.observe(el);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
