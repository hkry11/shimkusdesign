// Playground: takes out the images the owner removed and adds the ones they added, then
// places them all in the gallery's three columns again so the columns end as evenly as
// possible, each image sized by its own proportions (nothing cropped). Rewrites the gallery's slots and slot
// rules, so portfolio.js lays it out like a captured gallery.
// Runs before portfolio.js lays out the page.
(function () {
  if (!/^\/playground\/?$/.test(location.pathname)) return;

  // The start of each removed image's media hash.
  var REMOVED = [
    'Y3252914684845980324871031457347', // painting of a girl by a torii gate (art3.jpeg)
    'H3256159671057301569859378972227', // portrait with animal ears (Frame-319.png)
    'A3252917055750655886538572006979'  // pony drawing (HV07-dJbUAAPxDV.jpeg)
  ];

  // Images added to the gallery (at the start with first: true, else at the end): the
  // owner's files from their Cargo site.
  var ADDED = [
    // Stinger mark animation, from the retired Stinger page (ezgif.com-animated-gif-maker.gif)
    { hash: 'I2118228961998060176678980912707', src: '/assets/portfolio/features/media/stinger.gif', width: 1920, height: 1080, first: true }
  ];

  var RULE = /::slotted\(media-item\[slot="column-\d+-slot-\d+"\]\)\{[^}]*\}\s*/g;

  function ratio(item) {
    var m = item.shadowRoot && item.shadowRoot.querySelector('img[width][height], video[width][height]');
    var w = m ? parseFloat(m.getAttribute('width')) : NaN;
    var h = m ? parseFloat(m.getAttribute('height')) : NaN;
    return w > 0 && h > 0 ? h / w : 1;
  }

  // The column for each image so the columns end as evenly as possible. The first row
  // keeps one image per column, left to right, and every column keeps the gallery's
  // order. Tries every placement (3^11 for Playground's 14 images); falls back to the
  // shortest column so far for much larger galleries.
  function balance(sizes, count, gap) {
    var n = sizes.length;
    var head = Math.min(count, n);
    var best = null;
    function spread(a) {
      var h = [], c = [];
      for (var k = 0; k < count; k++) { h.push(0); c.push(0); }
      a.forEach(function (col, i) { h[col] += (c[col] ? gap : 0) + sizes[i]; c[col]++; });
      return Math.max.apply(null, h) - Math.min.apply(null, h);
    }
    var a = [];
    for (var i = 0; i < head; i++) a.push(i);
    if (Math.pow(count, n - head) > 2e5) {
      var h = a.map(function (i) { return sizes[i]; });
      for (i = head; i < n; i++) {
        var col = h.indexOf(Math.min.apply(null, h));
        h[col] += gap + sizes[i];
        a.push(col);
      }
      return a;
    }
    (function walk(i) {
      if (i === n) {
        var s = spread(a);
        if (!best || s < best.s) best = { s: s, a: a.slice() };
        return;
      }
      for (var col = 0; col < count; col++) { a.push(col); walk(i + 1); a.pop(); }
    })(head);
    return best.a;
  }

  // A gallery image built from one of the captured ones, so it has the same markup.
  function addImage(gallery, add) {
    if (gallery.querySelector(':scope > media-item[hash="' + add.hash + '"]')) return;
    var model = Array.prototype.filter.call(gallery.children, function (c) {
      return c.nodeName === 'MEDIA-ITEM' && c.shadowRoot && c.shadowRoot.querySelector('img[part~="media"]');
    })[0];
    if (!model) return;
    var item = document.createElement('media-item');
    ['class', 'image-fit'].forEach(function (a) { if (model.hasAttribute(a)) item.setAttribute(a, model.getAttribute(a)); });
    item.setAttribute('hash', add.hash);
    var ratio = add.height / add.width;
    item.attachShadow({ mode: 'open' }).innerHTML = model.shadowRoot.innerHTML
      .replace(/\( 1 \/ [\d.]+ \)/, '( 1 / ' + ratio + ' )')
      .replace(/--frame-padding, [\d.]+%/, '--frame-padding, ' + ratio * 100 + '%');
    var img = item.shadowRoot.querySelector('img[part~="media"]');
    img.src = add.src;
    img.removeAttribute('srcset');
    img.setAttribute('width', add.width);
    img.setAttribute('height', add.height);
    var all = Array.prototype.filter.call(gallery.children, function (c) { return c.nodeName === 'MEDIA-ITEM'; });
    if (add.first) gallery.insertBefore(item, all[0]);
    else gallery.insertBefore(item, all[all.length - 1].nextSibling);
  }

  function rebuild(gallery) {
    REMOVED.forEach(function (hash) {
      Array.prototype.forEach.call(gallery.querySelectorAll(':scope > media-item[hash^="' + hash + '"]'), function (m) { m.remove(); });
    });
    ADDED.forEach(function (add) { addImage(gallery, add); });
    var root = gallery.shadowRoot;
    var columns = root && root.querySelectorAll('.columns-column');
    var style = root && Array.prototype.filter.call(root.querySelectorAll('style'), function (s) { return /::slotted\(media-item\[slot="column-/.test(s.textContent); })[0];
    if (!columns || !columns.length || !style) return;

    var hostRule = style.textContent.match(/:host\s*\{[^}]*\}/);
    var gutterM = hostRule && hostRule[0].match(/--column-gutter-width:\s*([\d.]+)px/);
    var gutterN = hostRule && hostRule[0].match(/--column-gutter-height:\s*([\d.]+)px/);
    var gw = gutterM ? +gutterM[1] : 0;
    var gh = gutterN ? +gutterN[1] : 0;
    var width = parseFloat(columns[0].style.width) || 300;

    var items = Array.prototype.filter.call(gallery.children, function (c) { return c.nodeName === 'MEDIA-ITEM'; });
    var sizes = items.map(function (item) { return Math.round(width * ratio(item)); });
    var assign = balance(sizes, columns.length, gh);
    var placed = Array.prototype.map.call(columns, function () { return []; });
    items.forEach(function (item, i) { placed[assign[i]].push({ item: item, height: sizes[i] }); });

    var rules = '';
    var index = 0;
    var order = [];
    placed.forEach(function (list, col) {
      list.forEach(function (p, i) { order.push({ col: col, i: i, last: i === list.length - 1, p: p }); });
    });
    // Slot numbers follow the order of the items in the gallery, like Cargo's.
    order.sort(function (a, b) { return items.indexOf(a.p.item) - items.indexOf(b.p.item); });
    order.forEach(function (o) {
      var name = 'column-' + o.col + '-slot-' + index++;
      o.name = name;
      o.p.item.setAttribute('slot', name);
      var body = o.i === 0
        ? 'margin-top: 0; --column-gutter-height: 0px; '
        : 'margin-top: var(--column-gutter-height, 0px); ';
      if (o.last) body += 'flex-grow: 1; flex-shrink: 1; flex-basis: 0; ';
      if (o.i !== 0) body += '--column-gutter-height: ' + gh + 'px; ';
      body += '--frame-padding: ' + o.p.height + 'px; ';
      rules += '::slotted(media-item[slot="' + name + '"]){ ' + body + '}\n';
    });
    style.textContent = style.textContent.replace(RULE, '') + '\n' + rules;

    Array.prototype.forEach.call(columns, function (column, col) {
      Array.prototype.slice.call(column.querySelectorAll('slot')).forEach(function (s) { s.remove(); });
      order.filter(function (o) { return o.col === col; })
        .sort(function (a, b) { return a.i - b.i; })
        .forEach(function (o) {
          var slot = document.createElement('slot');
          slot.name = o.name;
          column.appendChild(slot);
        });
    });

    // If portfolio.js already read the gallery, have it read the new rules.
    if (gallery._portfolioGalleryCss) {
      delete gallery._portfolioGalleryCss;
      delete gallery._portfolioFrames;
      window.dispatchEvent(new Event('resize'));
    }
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned) gallery-columnized'), rebuild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
