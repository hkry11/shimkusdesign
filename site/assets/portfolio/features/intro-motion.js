// Load fade-ins, all at once on page load (not on scroll).
// Project pages: title, then the info block, then the rest of the page.
// Home: the portrait, then the intro text, then the rest of the page.
(function () {
  var root = document.documentElement;
  var STEP = { first: 0.1, second: 0.6, rest: 1.1 };

  function step(el, delay) {
    if (!el) return;
    el.style.setProperty('--intro-delay', delay + 's');
    el.classList.add('intro-step');
  }

  function tagPage(content, first, second) {
    step(first, STEP.first);
    step(second, STEP.second);
    var after = false;
    Array.prototype.forEach.call(content.children, function (el) {
      if (el === second) { after = true; return; }
      if (after && !el.classList.contains('intro-step')) step(el, STEP.rest);
    });
  }

  function run() {
    var stacked = Array.prototype.slice.call(document.querySelectorAll('.page.stacked-page'));
    var firsts = [];
    if (document.body.classList.contains('home')) {
      stacked.forEach(function (page) {
        var portrait = page.querySelector('media-item.zoomable');
        var intro = page.querySelector('h1.reveal-heading');
        if (!portrait || !intro || firsts.length > 1) return;
        var unit = portrait.closest('column-unit') || portrait;
        step(unit, STEP.first);
        step(intro, STEP.second);
        firsts.push(page);
      });
      root.style.setProperty('--intro-rest', STEP.rest + 's');
    } else {
      stacked.forEach(function (page) {
        var title = page.querySelector('h1.project-title');
        var meta = page.querySelector('column-set.project-meta');
        if (!title || !meta) return;
        tagPage(title.parentNode, title, meta);
        firsts.push(page);
      });
    }
    if (!firsts.length) { root.classList.add('intro-ready'); return; }
    stacked.forEach(function (page) {
      var id = page.id;
      var isFirst = firsts.some(function (p) { return p.id === id; });
      if (!isFirst) step(page, STEP.rest);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.page.pinned-bottom'), function (p) { step(p, STEP.rest); });
    root.classList.add('intro-ready');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
