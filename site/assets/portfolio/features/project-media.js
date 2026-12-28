// Project pages: every image lines up with the same left and right edges.
// Standalone images fill the content width (like the galleries do), two images
// placed side by side become an even-height pair, and all galleries use the same gap.
// Images inside column layouts (personas, pillars, taskflows) keep their columns.
// Runs before portfolio.js lays out the page.
(function () {
  if (!/-details\/?$/.test(location.pathname)) return;

  var GALLERY = 'gallery-justify, gallery-columnized, gallery-grid, gallery-freeform, gallery-slideshow';
  var GUTTER = '1rem';

  function standalone(m) {
    return !m.closest('column-set, ' + GALLERY);
  }

  function ratio(m) {
    var el = m.shadowRoot && m.shadowRoot.querySelector('img, video');
    var w = el && parseFloat(el.getAttribute('width'));
    var h = el && parseFloat(el.getAttribute('height'));
    return w && h ? w / h : 1;
  }

  // The media-item itself, or a wrapper that holds nothing else.
  function soleMedia(n) {
    if (!n || n.nodeType !== 1) return null;
    if (n.nodeName === 'MEDIA-ITEM') return n;
    var items = n.querySelectorAll('media-item');
    if (items.length !== 1 || n.textContent.trim() || n.querySelector('br, ' + GALLERY + ', column-set')) return null;
    return items[0];
  }

  function nextElementOnly(n) {
    var s = n.nextSibling;
    while (s && s.nodeType === 3 && !s.textContent.trim()) s = s.nextSibling;
    return s && s.nodeType === 1 ? s : null;
  }

  function pair(host, a, b, bWrap) {
    var row = document.createElement('div');
    row.className = 'project-media-pair';
    host.parentNode.insertBefore(row, host);
    [a, b].forEach(function (m) {
      m.style.setProperty('--project-media-ratio', String(ratio(m)));
      row.appendChild(m);
    });
    if (bWrap !== b && !bWrap.querySelector('media-item')) bWrap.remove();
  }

  // Images the owner took out: route and the start of the media hash.
  var REMOVED = [
    { route: '/download-now-details/', hash: 'P2570939094569356319882551199299' }
  ];

  function isBlank(n) {
    return n && ((n.nodeType === 3 && !n.textContent.trim()) || n.nodeName === 'BR' ||
      (n.nodeType === 1 && n.nodeName !== 'MEDIA-ITEM' && !n.textContent.trim() && !n.querySelector('media-item, ' + GALLERY)));
  }

  // Removes the image, its wrapper, and the line breaks typed above it.
  function removeImages(bc) {
    var route = location.pathname.replace(/\/?$/, '/');
    REMOVED.forEach(function (r) {
      if (r.route !== route) return;
      Array.prototype.forEach.call(bc.querySelectorAll('media-item[hash^="' + r.hash + '"]'), function (m) {
        var host = m;
        while (host.parentNode !== bc && soleMedia(host.parentNode) === m) host = host.parentNode;
        var prev = host.previousSibling;
        host.remove();
        while (isBlank(prev)) {
          var p = prev.previousSibling;
          prev.remove();
          prev = p;
        }
      });
    });
  }

  // Pages whose images are one gallery: rows as far apart as the images in a row,
  // instead of a different number of typed line breaks between them.
  var ONE_GALLERY = ['/download-now-details/'];

  function joinRows(bc) {
    if (ONE_GALLERY.indexOf(location.pathname.replace(/\/?$/, '/')) < 0) return;
    var rows = Array.prototype.filter.call(bc.children, function (c) {
      return c.nodeName !== 'COLUMN-SET' && !c.textContent.trim() &&
        (c.matches('media-item, ' + GALLERY) || c.querySelector('media-item'));
    });
    if (rows.length < 2) return;
    var box = document.createElement('div');
    box.className = 'project-media-rows';
    bc.insertBefore(box, rows[0]);
    rows.forEach(function (row) {
      while (box.nextSibling !== row && isBlank(box.nextSibling)) box.nextSibling.remove();
      box.appendChild(row);
    });
  }

  function normalize(bc) {
    removeImages(bc);
    Array.prototype.forEach.call(bc.querySelectorAll(GALLERY), function (g) {
      g.setAttribute('gutter', GUTTER);
      g.setAttribute('mobile-gutter', GUTTER);
    });

    // Two images typed next to each other with no break between them.
    Array.prototype.forEach.call(bc.querySelectorAll('media-item'), function (m) {
      if (!standalone(m) || m.parentNode.classList.contains('project-media-pair')) return;
      var host = m.parentNode !== bc && soleMedia(m.parentNode) === m ? m.parentNode : m;
      var nextWrap = nextElementOnly(host);
      var other = soleMedia(nextWrap);
      if (!other || !standalone(other)) return;
      pair(host, m, other, nextWrap);
      if (host !== m && !host.querySelector('media-item')) host.remove();
    });

    Array.prototype.forEach.call(bc.querySelectorAll('media-item'), function (m) {
      if (standalone(m) && !m.parentNode.classList.contains('project-media-pair')) m.classList.add('project-media-full');
    });

    joinRows(bc);
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned) bodycopy'), normalize);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
