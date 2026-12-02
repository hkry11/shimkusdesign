// About: the text block at about 8 words a line, with a Currently / Previously column
// to its right. The Email / LinkedIn links sit under the text, and move to the bottom
// of that column whenever they would touch the drawing on the photo (about-peek).
// The photo keeps its quarter width.
// Runs before portfolio.js lays out the page.
(function () {
  if (!/^\/about\/?$/.test(location.pathname)) return;

  // [role, company]; company names are set in italics.
  var EXPERIENCE = [
    ['Currently', [['Co-Founder and Creative Director', 'Studio Mana']]],
    ['Previously', [
      ['Multimedia Designer', 'Datefix'],
      ['Graphic Design Intern', 'IEH Laboratories & Consulting Group'],
      ['Designer', 'UW School of Art + Art History + Design'],
      ['Founder + Graphic Designer', 'UW Music Listening Club']
    ]]
  ];

  function experience() {
    var box = document.createElement('div');
    box.className = 'about-experience';
    EXPERIENCE.forEach(function (group) {
      var sec = document.createElement('p');
      var head = document.createElement('span');
      head.className = 'about-experience-head';
      head.textContent = group[0];
      sec.appendChild(head);
      group[1].forEach(function (line) {
        sec.appendChild(document.createElement('br'));
        sec.appendChild(document.createTextNode(line[0] + ', '));
        var company = document.createElement('i');
        company.textContent = line[1];
        sec.appendChild(company);
      });
      box.appendChild(sec);
    });
    return box;
  }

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
    col.appendChild(experience());
    while (isGap(prev)) { var p = prev.previousSibling; prev.remove(); prev = p; }
    while (isGap(next)) { var n = next.nextSibling; next.remove(); next = n; }
    links.classList.add('about-links-block');
    text.appendChild(links);
    units[3].remove();
    units[0].setAttribute('span', '3');
    text.setAttribute('span', '4');
    text.classList.add('about-text');
    col.setAttribute('span', '4');
    watch(set, units[0], text, col, links);
  }

  function overlaps(a, b, pad) {
    return a.right + pad > b.left && a.left - pad < b.right && a.bottom + pad > b.top && a.top - pad < b.bottom;
  }

  // Under the text unless that touches the drawing; then under the next column.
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
