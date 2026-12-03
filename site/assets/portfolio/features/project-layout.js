// Project pages: gives every page the same title, info and opening spacing and the
// same type treatment, using "Your First Bottle of Wine" as the reference.
// Cargo spaces these pages with line breaks typed into the content, which differ
// per page; this removes those breaks around the header block and spaces it with
// CSS instead (project-layout.css). Runs before portfolio.js lays out the page.
(function () {
  if (!/-details\/?$/.test(location.pathname)) return;
  document.documentElement.classList.add('project-page');

  var TITLE_SCALE = '1.7';
  var SECTION_SPANS = ['2', '9', '1'];

  function isGap(n) {
    if (!n) return false;
    if (n.nodeType === 3) return !n.textContent.trim();
    if (n.nodeType === 8) return true;
    if (n.nodeName === 'BR') return true;
    if (n.nodeName === 'COLUMN-UNIT' && !n.textContent.trim() && !n.querySelector('media-item, img, video')) return true;
    return false;
  }

  function removeGaps(start, forward) {
    var n = start;
    while (isGap(n)) {
      var next = forward ? n.nextSibling : n.previousSibling;
      n.remove();
      n = next;
    }
  }

  function textOf(unit) {
    return unit.textContent.replace(/\s+/g, ' ').trim();
  }

  // Wine's info block: categories and team in the first column, year in the second.
  function normalizeMeta(meta) {
    var units = Array.prototype.filter.call(meta.children, function (c) { return c.nodeName === 'COLUMN-UNIT'; });
    if (units.length < 3) return;
    var year = units.filter(function (u) { return /^\d{4}$/.test(textOf(u)); })[0];
    var team = units.filter(function (u) { return /^Team\b/.test(textOf(u)); })[0];
    var cats = units.filter(function (u) { return u !== year && u !== team; })[0];
    if (!year || !team || !cats) return;
    while (cats.lastChild && isGap(cats.lastChild)) cats.lastChild.remove();
    cats.appendChild(document.createElement('br'));
    while (team.firstChild) cats.appendChild(team.firstChild);
    team.remove();
    cats.setAttribute('slot', '0');
    year.setAttribute('slot', '1');
    meta.appendChild(cats);
    meta.appendChild(year);
  }

  function normalize(bc) {
    var title = bc.querySelector(':scope > h1');
    if (!title) return;

    var lead = title.previousElementSibling;
    if (lead && lead.classList.contains('japanese')) {
      lead.removeAttribute('style');
      title.insertBefore(document.createTextNode(' '), title.firstChild);
      title.insertBefore(lead, title.firstChild);
    }
    removeGaps(title.previousSibling, false);
    removeGaps(title.firstChild, true);
    while (title.firstChild && title.firstChild.nodeType === 3 && !title.firstChild.textContent.trim()) title.firstChild.remove();
    if (title.firstChild && title.firstChild.nodeType === 3) {
      title.firstChild.textContent = title.firstChild.textContent.replace(/^\s+/, '');
    }
    title.classList.remove('reveal-header');
    if (title.id === 'reveal-header') title.removeAttribute('id');
    title.classList.add('project-title');
    title.style.setProperty('--font-scale', TITLE_SCALE);

    removeGaps(title.nextSibling, true);
    var meta = title.nextElementSibling;
    if (!meta || meta.nodeName !== 'COLUMN-SET') return;
    meta.classList.add('project-meta');
    normalizeMeta(meta);
    removeGaps(meta.nextSibling, true);

    // Section rows (a short label next to a paragraph) use Wine's text style.
    Array.prototype.forEach.call(bc.querySelectorAll('column-set'), function (set) {
      if (set === meta) return;
      var units = Array.prototype.filter.call(set.children, function (c) { return c.nodeName === 'COLUMN-UNIT'; });
      var label = units[0];
      if (!label || label.querySelector('media-item')) return;
      var labelText = textOf(label);
      var body = units.slice(1).filter(function (u) { return textOf(u).length > 80; });
      if (!labelText || labelText.length > 40 || !body.length) return;
      label.classList.add('project-text');
      body.forEach(function (u) { u.classList.add('project-text'); });
      // Every paragraph starts at the same point and wraps at the same measure, 14 to 18
      // words a line (project-layout.css): label 2 columns, paragraph up to 9, one empty
      // column after it.
      var rest = units.slice(2);
      var empty = rest.every(function (u) { return !textOf(u) && !u.querySelector('media-item'); });
      if (units[1] === body[0] && rest.length === 1 && empty) {
        label.setAttribute('span', SECTION_SPANS[0]);
        units[1].setAttribute('span', SECTION_SPANS[1]);
        rest[0].setAttribute('span', SECTION_SPANS[2]);
        units[1].classList.add('project-paragraph');
      }
    });
    // Scaled headings in column layouts (MOMENT's pillars) all use the scale of
    // their wrapper, not a mix of wrapper and text-style sizes.
    Array.prototype.forEach.call(bc.querySelectorAll('column-unit span[style*="--font-scale"] span.sssss'), function (s) {
      s.classList.remove('sssss');
      if (!s.className) s.removeAttribute('class');
    });

    // Feature callouts and standalone headings inside the content (not the pull
    // quote, which Cargo wraps in <b>).
    Array.prototype.forEach.call(bc.querySelectorAll('span.fancy, h1'), function (el) {
      if (el === title || el.parentNode.nodeName === 'B' || !el.textContent.trim()) return;
      el.classList.add('project-text');
    });
    Array.prototype.forEach.call(bc.querySelectorAll('.project-text span[style], span.w'), function (s) {
      if (s.classList.contains('w')) s.classList.replace('w', 'sssss');
      s.style.removeProperty('--font-scale');
      s.style.removeProperty('line-height');
      if (!s.getAttribute('style')) s.removeAttribute('style');
    });
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned) bodycopy'), normalize);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
