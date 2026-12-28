// Project pages, mobile layout: one set of gaps after text on every page.
// Cargo spaces the content with typed line breaks, and their number differs from
// section to section (some only show once the columns stack). This hides the breaks
// that follow a block of text and puts a spacer of a fixed kind there instead
// (mobile-spacing.css). Desktop is untouched: the classes only act in mobile mode.
// Runs after moment-layout.js, which adds the classes used here.
(function () {
  if (!/-details\/?$/.test(location.pathname)) return;

  var SECTION_TEXT = '.project-paragraph, .moment-flow-text, .moment-pillar-text';

  // Text, media and breaks in reading order. MOMENT's flows show the media first.
  function tokens(root) {
    var list = [];
    (function walk(node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      if (node.classList && node.classList.contains('moment-flow')) {
        kids.sort(function (a, b) {
          function rank(n) { return n.classList && n.classList.contains('moment-flow-media') ? 0 : 1; }
          return rank(a) - rank(b);
        });
      }
      kids.forEach(function (c) {
        if (c.nodeType === 3) { if (c.data.trim()) list.push({ type: 'text', node: c }); return; }
        if (c.nodeType !== 1 || /^(STYLE|SCRIPT|TEMPLATE)$/.test(c.nodeName)) return;
        if (c.nodeName === 'BR') list.push({ type: 'br', node: c });
        else if (c.nodeName === 'TEXT-ICON') list.push({ type: 'text', node: c });
        else if (c.nodeName === 'MEDIA-ITEM' || c.nodeName.indexOf('GALLERY-') === 0) list.push({ type: 'media', node: c });
        else if (c.nodeName === 'COLUMN-UNIT' && !c.textContent.trim() && !c.querySelector('media-item')) list.push({ type: 'br', node: c });
        else walk(c);
      });
    })(root);
    return list;
  }

  function unitOf(n) { return n.parentElement.closest('column-unit'); }

  function topOf(n, bc) {
    while (n.parentNode !== bc) n = n.parentNode;
    return n;
  }

  function between(a, b, run, bc) {
    var hide = function (t) { t.node.classList.add('mobile-spacing-off'); };
    var unit = unitOf(a.node);
    if (b.type === 'text' && unit && unit === unitOf(b.node)) {
      var title = a.node.parentElement.closest('.moment-title');
      if (title && title.closest('.moment-flow') && !title.contains(b.node)) {
        run.forEach(hide);
        title.classList.add('mobile-spacing-label');
      } else if (run.length > 1 && run[0].node.parentNode === unit) {
        hide(run[0]);
      }
      return;
    }
    var from = topOf(a.node, bc);
    var to = topOf(b.node, bc);
    if (from === to) {
      if (unit) run.forEach(hide);
      return;
    }
    run.forEach(hide);
    // The second row of pillars has its own margin (moment-layout.css).
    if (to.querySelector && to.querySelector('.moment-pillars-next')) return;
    var ends = a.node.parentElement.closest(SECTION_TEXT) || (from.nodeName === 'COLUMN-SET' && from.querySelector('media-item'));
    var spacer = document.createElement('div');
    spacer.className = 'mobile-spacing ' + (!ends ? 'mobile-spacing-heading' : b.type === 'text' ? 'mobile-spacing-chapter' : 'mobile-spacing-section');
    bc.insertBefore(spacer, to);
  }

  function run() {
    document.querySelectorAll('.page:not(.pinned) bodycopy').forEach(function (bc) {
      var meta = bc.querySelector(':scope > column-set.project-meta');
      if (!meta) return;
      var prev = null;
      var breaks = [];
      tokens(bc).forEach(function (t) {
        if (!(meta.compareDocumentPosition(t.node) & 4) || meta.contains(t.node)) return;
        if (t.type === 'br') { breaks.push(t); return; }
        if (prev && prev.type === 'text') between(prev, t, breaks, bc);
        prev = t;
        breaks = [];
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
