// MOMENT project page: grey section titles, persona images at one size, the
// experience pillars as a two-column grid, and each section's text under its image.
// Taskflow titles line up with the top of their videos; on mobile the descriptions
// sit right under the videos. Some images show
// smaller inside a frame of their full size: Time-based Arrangement and Customizable
// Widgets at 65% on black, Stickers and Color-Mood at 80% on their own background color.
// Runs after project-layout.js and before portfolio.js lays out the page.
(function () {
  if (!/^\/moment-details\/?$/.test(location.pathname)) return;
  document.documentElement.classList.add('moment-page');

  var MEDIA = 'media-item, gallery-justify, gallery-columnized, gallery-grid, gallery-freeform, gallery-slideshow';
  var TITLE_MAX = 40;

  function text(n) {
    return n.textContent.replace(/\s+/g, ' ').trim();
  }
  function hasMedia(n) {
    return n.nodeType === 1 && (n.matches(MEDIA) || !!n.querySelector(MEDIA));
  }
  function isGap(n) {
    if (n.nodeType === 3) return !n.textContent.trim();
    if (n.nodeType === 8) return true;
    if (n.nodeType !== 1) return false;
    return !text(n) && !hasMedia(n) && !n.querySelector('column-set');
  }
  function unitsOf(set) {
    return Array.prototype.filter.call(set.children, function (c) { return c.nodeName === 'COLUMN-UNIT'; });
  }

  // The next non-blank node after n, stepping out of inline wrappers; the blank
  // nodes passed on the way are collected in gaps.
  function nextContent(n, gaps) {
    while (n && n.nodeName !== 'BODYCOPY') {
      var s = n.nextSibling;
      while (s && isGap(s)) { gaps.push(s); s = s.nextSibling; }
      if (s) return s;
      n = n.parentNode;
    }
    return null;
  }

  // <br>s before the first or after the last text / media in a unit.
  function edgeBreaks(unit) {
    var marks = [];
    var walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 3) return n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        return n.matches(MEDIA) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    var n;
    while ((n = walker.nextNode())) marks.push(n);
    if (!marks.length) return [];
    var first = marks[0];
    var last = marks[marks.length - 1];
    return Array.prototype.filter.call(unit.querySelectorAll('br'), function (br) {
      return (br.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) ||
        (br.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_PRECEDING && !last.contains(br));
    });
  }

  // True when br comes before the unit's first text or media.
  function leads(unit, br) {
    var walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 3) return n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        return n.matches(MEDIA) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    var first = walker.nextNode();
    return !!first && !!(br.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING);
  }

  function titles(bc) {
    Array.prototype.forEach.call(bc.querySelectorAll('span.sssss, h1.project-text'), function (el) {
      var t = text(el);
      if (t && t.length <= TITLE_MAX) el.classList.add('moment-title');
    });
    Array.prototype.forEach.call(bc.querySelectorAll('column-set'), function (set) {
      var u = unitsOf(set);
      if (u.length > 1 && u[0].classList.contains('project-text') && u.slice(1).some(function (x) { return x.classList.contains('project-text'); })) {
        u[0].classList.add('moment-title');
      }
    });
  }

  function personas(bc) {
    var set = Array.prototype.filter.call(bc.querySelectorAll('column-set'), function (s) {
      return /College Student/.test(s.textContent) && /Young Professional/.test(s.textContent);
    })[0];
    if (!set) return;
    var media = set.querySelectorAll('media-item');
    if (media.length !== 2) return;
    var scale = media[0].getAttribute('scale');
    if (scale) {
      media[1].setAttribute('scale', scale);
      media[1].style.maxWidth = scale;
    }
    unitsOf(set).forEach(function (u) {
      if (/College Student/.test(text(u))) u.classList.add('moment-persona-first');
    });
  }

  function pillars(bc) {
    Array.prototype.forEach.call(bc.querySelectorAll('column-set'), function (set) {
      var u = unitsOf(set);
      if (u.length !== 4) return;
      var pairs = [[u[0], u[1]], [u[2], u[3]]];
      var ok = pairs.every(function (p) {
        return p[0].querySelectorAll('media-item').length === 1 && !text(p[0]) && /^[A-Z][a-z]+\.\s*\S/.test(text(p[1]));
      });
      if (!ok) return;
      pairs.forEach(function (p, i) {
        var m = text(p[1]).match(/^([A-Z][a-z]+\.)\s*(.*)$/);
        var cell = document.createElement('column-unit');
        cell.setAttribute('slot', String(i));
        cell.setAttribute('span', '6');
        cell.className = 'moment-pillar';
        var frame = document.createElement('div');
        frame.className = 'moment-pillar-media';
        frame.appendChild(p[0].querySelector('media-item'));
        cell.appendChild(frame);
        var body = document.createElement('div');
        body.className = 'moment-pillar-text project-text';
        var name = document.createElement('span');
        name.className = 'moment-title';
        name.textContent = m[1];
        body.appendChild(name);
        body.appendChild(document.createElement('br'));
        body.appendChild(document.createTextNode(m[2]));
        cell.appendChild(body);
        set.appendChild(cell);
      });
      u.forEach(function (x) { x.remove(); });
      set.setAttribute('mobile-stack', 'false');
      set.classList.add('moment-pillars');
      alignPillars(set);
    });
    // One even step between the two pillar rows instead of the typed line breaks.
    var rows = bc.querySelectorAll('column-set.moment-pillars');
    if (rows.length > 1) {
      for (var i = 1; i < rows.length; i++) {
        prevGaps(rows[i]).forEach(function (g) { g.remove(); });
        rows[i].classList.add('moment-pillars-next');
      }
    }
  }

  // The images in a row share one frame height so their text starts on one line.
  function alignPillars(set) {
    function fit() {
      var h = 0;
      Array.prototype.forEach.call(set.querySelectorAll('media-item'), function (m) {
        h = Math.max(h, m.getBoundingClientRect().height);
      });
      if (h) set.style.setProperty('--moment-pillar-media-h', h + 'px');
    }
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(fit);
      Array.prototype.forEach.call(set.querySelectorAll('media-item'), function (m) { ro.observe(m); });
    }
    window.addEventListener('load', fit);
  }

  // Blank nodes before n, stepping out of wrappers it opens.
  function prevGaps(n) {
    var gaps = [];
    while (n && n.nodeName !== 'BODYCOPY') {
      var s = n.previousSibling;
      while (s && isGap(s)) { gaps.push(s); s = s.previousSibling; }
      if (s) break;
      n = n.parentNode;
    }
    return gaps;
  }

  // Taskflows: on mobile the video comes first and its description follows.
  function taskflows(bc) {
    Array.prototype.forEach.call(bc.querySelectorAll('column-set'), function (set) {
      var u = unitsOf(set);
      var media = u.filter(function (x) { return x.querySelectorAll('media-item').length === 1 && !text(x); });
      var copy = u.filter(function (x) { return !hasMedia(x) && text(x).length > 80 && x.querySelector('.moment-title'); });
      if (media.length !== 1 || copy.length !== 1) return;
      set.classList.add('moment-flow');
      media[0].classList.add('moment-flow-media');
      copy[0].classList.add('moment-flow-text');
      u.forEach(function (x) {
        if (x !== media[0] && x !== copy[0]) x.classList.add('moment-mobile-hide');
      });
      [media[0], copy[0]].forEach(function (unit) {
        edgeBreaks(unit).forEach(function (br) {
          br.classList.add('moment-mobile-hide');
          if (leads(unit, br)) br.classList.add('moment-flow-lead');
        });
      });
    });
  }

  // Section rows (label and text) move under the image that follows them; the
  // space that was between them goes above the image, keeping sections apart.
  function textUnderImages(bc) {
    Array.prototype.forEach.call(bc.querySelectorAll('column-set'), function (set) {
      var label = unitsOf(set)[0];
      if (!label || !label.classList.contains('moment-title') || label.closest('.moment-flow, .moment-pillars')) return;
      var gaps = [];
      var next = nextContent(set, gaps);
      if (!next || !hasMedia(next) || text(next) || next.querySelector('column-set')) return;
      gaps.forEach(function (g) { set.parentNode.insertBefore(g, set); });
      set.parentNode.insertBefore(next, set);
      set.classList.add('moment-caption');
    });
  }

  // Media shown smaller inside a frame of their full size: hash, image scale, frame color
  // (the image's own background for Stickers and Color-Mood).
  var FRAMED = [
    ['D2821421936231095279883858970179', 0.65, '#000'],
    ['M2821416244248403663843483682371', 0.65, '#000'],
    ['Y2821413028685763711089284187715', 0.8, 'rgb(244, 243, 237)'],
    ['N2821427540407285105066768565827', 0.8, 'rgb(255, 253, 243)']
  ];

  function framed(bc) {
    FRAMED.forEach(function (f) {
      Array.prototype.forEach.call(bc.querySelectorAll('media-item[hash="' + f[0] + '"]'), function (m) {
        var img = m.shadowRoot && m.shadowRoot.querySelector('img, video');
        var w = img && parseFloat(img.getAttribute('width'));
        var h = img && parseFloat(img.getAttribute('height'));
        if (!w || !h) return;
        m.classList.add('moment-framed');
        m.style.setProperty('--moment-framed-ratio', String(w / h));
        m.style.setProperty('--moment-framed-scale', String(f[1]));
        m.style.setProperty('--moment-framed-color', f[2]);
      });
    });
  }

  function normalize(bc) {
    if (!/Experience Pillars/.test(bc.textContent)) return;
    titles(bc);
    personas(bc);
    pillars(bc);
    taskflows(bc);
    textUnderImages(bc);
    framed(bc);
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned) bodycopy'), normalize);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
