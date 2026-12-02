// Eased wheel and trackpad scrolling: each wheel step moves a target, and the page
// glides toward it. Touch scrolling stays native. Off with prefers-reduced-motion.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var EASE = 0.07;
  var target = window.scrollY;
  var current = window.scrollY;
  var running = false;
  var ours = false;

  function maxScroll() {
    return document.documentElement.scrollHeight - window.innerHeight;
  }

  function locked() {
    var html = getComputedStyle(document.documentElement).overflowY;
    var body = getComputedStyle(document.body).overflowY;
    return html === 'hidden' || body === 'hidden' || !!document.querySelector('.quick-view-background');
  }

  function scrollableParent(el) {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.nodeType !== 1) continue;
      var oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return el;
    }
    return null;
  }

  function step() {
    var diff = target - current;
    if (Math.abs(diff) < 0.5) {
      current = target;
      running = false;
    } else {
      current += diff * EASE;
    }
    ours = true;
    window.scrollTo({ top: current, behavior: 'instant' });
    if (running) requestAnimationFrame(step);
  }

  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (locked() || scrollableParent(e.target)) return;
    e.preventDefault();
    var delta = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!running) current = window.scrollY;
    target = Math.max(0, Math.min(maxScroll(), (running ? target : current) + delta));
    if (!running) {
      running = true;
      requestAnimationFrame(step);
    }
  }, { passive: false });

  // Scrolling by other means (keys, scrollbar, links) resets the glide.
  window.addEventListener('scroll', function () {
    if (ours) { ours = false; return; }
    if (!running) target = current = window.scrollY;
  }, { passive: true });
})();
