// About: a wider text block (about 11 words a line). The Email / LinkedIn links sit
// under the text, and move to their own column to its right whenever they would touch
// the drawing on the photo (about-peek). The photo keeps its quarter width.
// Runs before portfolio.js lays out the page.
(function () {
  if (!/^\/about\/?$/.test(location.pathname)) return;

  function isGap(n) {
    return n && ((n.nodeType === 3 && !n.textContent.trim()) || n.nodeName === 'BR');
  }

  function normalize(set) {
    var units = Array.prototype.filter.call(set.children, function (c) { return c.nodeName === 'COLUMN-UNIT'; });
    if (units.length !== 4 || !units[0].querySelector('media-item')) return;
    var text = units[1];
    var links = text.querySelector('a[href^="mailto:"]');
    links = links && links.closest('span');
    if (!links) return;
    var prev = links.previousSibling;
    var next = links.nextSibling;
    var col = units[2];
    while (col.firstChild) col.removeChild(col.firstChild);
    col.classList.add('about-links');
    while (isGap(prev)) { var p = prev.previousSibling; prev.remove(); prev = p; }
    while (isGap(next)) { var n = next.nextSibling; next.remove(); next = n; }
    links.classList.add('about-links-block');
    text.appendChild(links);
    units[3].remove();
    units[0].setAttribute('span', '3');
    text.setAttribute('span', '4');
    text.classList.add('about-text');
    col.setAttribute('span', '2');
    watch(set, units[0], text, col, links);
  }

  function overlaps(a, b, pad) {
    return a.right + pad > b.left && a.left - pad < b.right && a.bottom + pad > b.top && a.top - pad < b.bottom;
  }

  // Under the text unless that touches the drawing; then the next column.
  function watch(set, photoUnit, text, col, links) {
    function place() {
      if (!set.getClientRects().length) return;
      if (links.parentNode !== text) text.appendChild(links);
      var media = photoUnit.querySelector('media-item');
      var peek = media && media.shadowRoot && media.shadowRoot.querySelector('.about-peek');
      if (!peek || !peek.getClientRects().length) return;
      var g = peek.getBoundingClientRect();
      var hit = Array.prototype.some.call(links.querySelectorAll('a'), function (a) {
        return Array.prototype.some.call(a.getClientRects(), function (r) { return overlaps(r, g, 12); });
      });
      if (hit) col.appendChild(links);
    }
    window.addEventListener('resize', place, { passive: true });
    window.addEventListener('load', place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(set);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned) bodycopy column-set'), function (set) {
      if (/University of Washington/.test(set.textContent)) normalize(set);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
