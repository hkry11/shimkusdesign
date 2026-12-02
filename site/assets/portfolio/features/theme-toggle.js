// Light / dark mode. Runs in <head> so the theme is set before first paint.
// Follows prefers-color-scheme until the visitor picks a theme with the button.
(function () {
  var KEY = 'theme';
  var root = document.documentElement;
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  var switching;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function current() {
    var s = stored();
    return s === 'dark' || s === 'light' ? s : (mq.matches ? 'dark' : 'light');
  }
  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var btn = document.querySelector('.theme-toggle');
    if (btn) {
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
  }

  apply(current());
  mq.addEventListener('change', function () { if (!stored()) apply(current()); });

  var SUN = '<svg class="theme-toggle-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/>' +
    '<path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
  var MOON = '<svg class="theme-toggle-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z"/></svg>';

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle';
    btn.innerHTML = '<span class="theme-toggle-icons">' + SUN + MOON + '</span>';
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (e) {}
      root.classList.add('theme-switching');
      clearTimeout(switching);
      switching = setTimeout(function () { root.classList.remove('theme-switching'); }, 500);
      apply(next);
    });
    document.body.appendChild(btn);
    apply(current());
    place();
    window.addEventListener('resize', place, { passive: true });
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(place);
      Array.prototype.forEach.call(document.querySelectorAll('.page.pinned-top'), function (p) { ro.observe(p); });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  });

  // Centers the button vertically in whichever nav bar is showing.
  function place() {
    var btn = document.querySelector('.theme-toggle');
    if (!btn) return;
    var bar = Array.prototype.filter.call(document.querySelectorAll('.page.pinned-top'), function (p) {
      return p.getClientRects().length && p.getBoundingClientRect().height > 0;
    })[0];
    if (!bar) return;
    var r = bar.getBoundingClientRect();
    btn.style.setProperty('--theme-toggle-top', Math.max(0, r.top + (r.height - btn.offsetHeight) / 2) + 'px');
  }
})();
