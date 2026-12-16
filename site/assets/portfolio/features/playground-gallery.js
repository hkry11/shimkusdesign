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

  // Images added to the gallery (at the start with first: true, at a
  // position in the gallery with at:, directly below another image with under: its
  // hash, else at the end): the
  // owner's files from their Cargo site.
  var ADDED = [
    // Stinger mark animation, from the retired Stinger page (ezgif.com-animated-gif-maker.gif)
    { hash: 'I2118228961998060176678980912707', src: '/assets/portfolio/features/media/stinger.gif', width: 1920, height: 1080, first: true },
    // 34.6 to 45.5 seconds of the Discogs product video on the owner's Vimeo, from the retired discogs-inner page
    { hash: 'vimeo-894014491', vimeo: 'https://player.vimeo.com/video/894014491?h=86debd7b55&muted=1&controls=0&autopause=0&dnt=1&title=0&byline=0&portrait=0', clip: [34.6, 45.5], title: 'Discogs product video', width: 1920, height: 1080, under: 'I2222057165590324283285960885827' }, // the house with the blue sky
    // Painting of a coastal dune with a sea arch, sent by the owner (2000x1545)
    { hash: 'coast-painting', src: '/assets/portfolio/features/media/coast-painting.webp', width: 2000, height: 1545, at: 1 }
  ];

  // The images that move. An added image with under: stays clear of them.
  var MOTION = [
    'I2118228961998060176678980912707', // Stinger mark
    'A3254398541603352307856566355523', // sheep stop motion
    'B2247817739004387806657040844355', // poster animation
    'V3256166237932171113796368303683'  // gradient lamp
  ];

  var RULE = /::slotted\(media-item\[slot="column-\d+-slot-\d+"\]\)\{[^}]*\}\s*/g;

  function ratio(item) {
    var m = item.shadowRoot && item.shadowRoot.querySelector('img[width][height], video[width][height], iframe[width][height]');
    var w = m ? parseFloat(m.getAttribute('width')) : NaN;
    var h = m ? parseFloat(m.getAttribute('height')) : NaN;
    return w > 0 && h > 0 ? h / w : 1;
  }

  // The column for each image so the columns end as evenly as possible. The first row
  // keeps one image per column, left to right, and every column keeps the gallery's
  // order. Tries every placement (3^13 for Playground's 16 images); falls back to the
  // shortest column so far for much larger galleries.
  // under[i] keeps image i directly below the one before it, with nothing in motion
  // above, below or beside it.
  function balance(sizes, count, gap, under, motion) {
    var n = sizes.length;
    var head = Math.min(count, n);
    var best = null;
    var a = [];
    for (var i = 0; i < head; i++) a.push(i);
    if (Math.pow(count, n - head) > 2e6) {
      var h = a.map(function (i) { return sizes[i]; });
      for (i = head; i < n; i++) {
        var col = h.indexOf(Math.min.apply(null, h));
        h[col] += gap + sizes[i];
        a.push(col);
      }
      return a;
    }
    function clear() {
      var h = [], at = [];
      for (var k = 0; k < n; k++) {
        var top = h[a[k]] === undefined ? 0 : h[a[k]] + gap;
        at.push({ col: a[k], top: top, end: h[a[k]] = top + sizes[k] });
      }
      return at.every(function (u, j) {
        return !under[j] || at.every(function (m, k) {
          return !motion[k] || Math.abs(m.col - u.col) > 1 || m.top > u.end + gap || m.end < u.top - gap;
        });
      });
    }
    var heights = a.map(function (i) { return sizes[i]; });
    (function walk(i) {
      if (i === n) {
        var d = Math.max.apply(null, heights) - Math.min.apply(null, heights);
        if ((!best || d < best.s) && clear()) best = { s: d, a: a.slice() };
        return;
      }
      for (var col = 0; col < head; col++) {
        if (under[i] && col !== a[i - 1]) continue;
        heights[col] += gap + sizes[i];
        a.push(col);
        walk(i + 1);
        a.pop();
        heights[col] -= gap + sizes[i];
      }
    })(head);
    return best ? best.a : balance(sizes, count, gap, [], []);
  }

  // Loops one part of a Vimeo video, through the player's message API. The player stays
  // hidden until it reaches that part. Started here rather than with autoplay=1, which
  // puts an unmute button over the video.
  function playClip(frame, clip) {
    var origin = 'https://player.vimeo.com';
    function send(method, value) {
      frame.contentWindow.postMessage(JSON.stringify({ method: method, value: value }), origin);
    }
    window.addEventListener('message', function (e) {
      if (e.origin !== origin || e.source !== frame.contentWindow) return;
      var d = e.data;
      try { if (typeof d === 'string') d = JSON.parse(d); } catch (err) { return; }
      if (d.event === 'ready') {
        send('addEventListener', 'timeupdate');
        send('setMuted', true);
        send('setCurrentTime', clip[0]);
        send('play');
      } else if ((d.event === 'timeupdate' || d.event === 'playProgress') && d.data) {
        if (d.data.seconds >= clip[1]) send('setCurrentTime', clip[0]);
        else if (d.data.seconds >= clip[0] - 0.5) frame.classList.add('loaded');
      }
    });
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
    var media = item.shadowRoot.querySelector('img[part~="media"]');
    if (add.vimeo) {
      // Plays like a gif: no controls, clicks or zoom.
      // Lazy, so the hidden desktop or mobile copy of the page never loads it.
      item.classList.remove('zoomable');
      var frame = document.createElement('iframe');
      frame.setAttribute('loading', 'lazy');
      frame.setAttribute('part', 'media');
      frame.title = add.title;
      frame.allow = 'autoplay';
      frame.style.cssText = 'border:0;pointer-events:none;transition:opacity 0.4s';
      playClip(frame, add.clip);
      frame.src = add.vimeo;
      media.replaceWith(frame);
      media = frame;
    } else {
      media.src = add.src;
      media.removeAttribute('srcset');
    }
    media.setAttribute('width', add.width);
    media.setAttribute('height', add.height);
    var all = Array.prototype.filter.call(gallery.children, function (c) { return c.nodeName === 'MEDIA-ITEM'; });
    var before = add.under && all.filter(function (m) { return m.getAttribute('hash') === add.under; })[0];
    if (before) gallery.insertBefore(item, before.nextSibling);
    else if (add.at != null && all[add.at]) gallery.insertBefore(item, all[add.at]);
    else if (add.first) gallery.insertBefore(item, all[0]);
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
    function has(hashes) {
      return items.map(function (m) { return hashes.indexOf(m.getAttribute('hash')) >= 0; });
    }
    var under = has(ADDED.filter(function (d) { return d.under; }).map(function (d) { return d.hash; }));
    var assign = balance(sizes, columns.length, gh, under, has(MOTION));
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
