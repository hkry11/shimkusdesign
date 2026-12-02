// Port of Cargo's quick-view (click-to-zoom on media-item.zoomable).
// Builds the same DOM and classes as Cargo so Cargo's own stylesheet styles it.
// Timings and geometry were measured on the live site (STATUS.md B-7):
// open/close 222ms, backdrop cubic-bezier(.4,0,.22,1), zoom ease-in-out from the
// item's on-page rectangle, controls fade in after opening, slide changes are
// instant, arrow keys and buttons wrap around, Escape and backdrop clicks close.
(function () {
  var DURATION = 222;
  var SPACING = 0.12;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var mediaIndex = null;
  var qv = null;

  function loadIndex() {
    if (mediaIndex) return mediaIndex;
    mediaIndex = fetch('/assets/portfolio/media.json').then(function (r) {
      return r.ok ? r.json() : {};
    }).catch(function () { return {}; });
    return mediaIndex;
  }

  function shown(el) {
    return el.getClientRects().length > 0;
  }

  // Items in a gallery cycle among themselves; other zoomable items on the page form
  // one group (measured on Cargo).
  function groupOf(m) {
    for (var p = m.parentElement; p; p = p.parentElement) {
      if (p.tagName.indexOf('GALLERY-') === 0) return p;
      if (p.classList.contains('page')) return p;
    }
    return document.body;
  }

  function zoomables(start) {
    var group = groupOf(start);
    return Array.prototype.filter.call(document.querySelectorAll('media-item.zoomable'), function (m) {
      return shown(m) && !m.hasAttribute('href') && m.getAttribute('disable-zoom') !== 'true' &&
        !m.closest('.quick-view') && groupOf(m) === group;
    });
  }

  function mediaOf(item) {
    var root = item.shadowRoot;
    if (!root) return null;
    var video = root.querySelector('video');
    var img = root.querySelector('img[part~="media"]') || root.querySelector('img');
    var el = video || img;
    if (!el) return null;
    var w = parseFloat(el.getAttribute('width')) || el.videoWidth || el.naturalWidth || 1;
    var h = parseFloat(el.getAttribute('height')) || el.videoHeight || el.naturalHeight || 1;
    return {
      item: item,
      video: !!video,
      src: el.getAttribute('src'),
      poster: video ? video.getAttribute('poster') || (img && img.getAttribute('src')) : null,
      width: w,
      height: h,
    };
  }

  // Cargo's media sizing: round the rendered width up to a multiple of 50 (below 500)
  // or 250, double it on retina screens, never above the image's own width.
  function cargoWidth(renderWidth, natural) {
    var step = renderWidth < 500 ? 50 : 250;
    var w = Math.ceil(renderWidth / step) * step;
    if ((window.devicePixelRatio || 1) >= 1.2) w = Math.min(w * 2, natural);
    return Math.min(w, natural);
  }

  function pickSource(media, renderWidth, index) {
    var m = /\/(?:w\/(\d+)\/)?(?:q\/\d+\/)?i\/([^/]+)\/([^/?#]+)/.exec(media.src || '');
    if (!m || media.video || !index) return media.src;
    var entry = index[m[2]];
    if (!entry || !entry.variants || !entry.variants.length) return media.src;
    var want = cargoWidth(renderWidth, media.width);
    var wantQ = (window.devicePixelRatio || 1) >= 1.2 ? 75 : null;
    var best = null;
    entry.variants.forEach(function (v) {
      if (v.w !== want) return;
      if (!best || (v.q === wantQ && best.q !== wantQ)) best = v;
    });
    if (!best) {
      var bigger = entry.variants.filter(function (v) { return v.w >= want; }).sort(function (a, b) { return a.w - b.w; });
      best = bigger[0] || entry.variants.slice().sort(function (a, b) { return b.w - a.w; })[0];
    }
    return best.url;
  }

  function el(tag, cls, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  function svgButton(part, d, pathPart, extra) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('part', part);
    svg.setAttribute('x', '0px');
    svg.setAttribute('y', '0px');
    svg.setAttribute('viewBox', '0 0 36 36');
    if (extra) Object.keys(extra).forEach(function (k) { svg.setAttribute(k, extra[k]); });
    var rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('part', 'slideshow-nav-background');
    rect.setAttribute('width', '36');
    rect.setAttribute('height', '36');
    rect.setAttribute('rx', '36');
    var path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('part', pathPart);
    path.setAttribute('d', d);
    svg.appendChild(rect);
    svg.appendChild(path);
    return svg;
  }

  function buildNavigation(onPrev, onNext, onClose) {
    var host = el('div', 'quick-view quick-view-navigation');
    var root = host.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = '[part="slideshow-nav"], .quick-view-caption { opacity: 0; }';
    var nav = el('div', null, { part: 'slideshow-nav' });
    var prev = el('div', null, { part: 'slideshow-nav-previous-button' });
    prev.appendChild(svgButton('slideshow-nav-prev', 'M22.3,28l-10-10l10-10', 'slideshow-nav-arrow'));
    var next = el('div', null, { part: 'slideshow-nav-next-button' });
    next.appendChild(svgButton('slideshow-nav-next', 'M22.3,28l-10-10l10-10', 'slideshow-nav-arrow'));
    var close = el('div', null, { part: 'slideshow-nav-close-button' });
    close.appendChild(svgButton('slideshow-nav-close', 'M9.3,9.3L18,18l-8.7,8.7 M26.7,9.3L18,18l8.7,8.7', 'slideshow-nav-x', { width: '36', height: '36', fill: 'none' }));
    nav.appendChild(prev);
    nav.appendChild(next);
    nav.appendChild(close);
    root.appendChild(style);
    root.appendChild(nav);
    prev.addEventListener('click', function (e) { e.stopPropagation(); onPrev(); });
    next.addEventListener('click', function (e) { e.stopPropagation(); onNext(); });
    close.addEventListener('click', function (e) { e.stopPropagation(); onClose(); });
    return { host: host, style: style };
  }

  function buildViewer() {
    var touch = matchMedia('(hover: none)').matches;
    var root = el('div', 'quick-view quick-view-zoom-disabled quick-view-supports-fs quick-view-vertical-align-middle quick-view-horizontal-align-center quick-view-open ' +
      (touch ? 'quick-view-touch' : 'quick-view-notouch') + ' quick-view-css_animation quick-view-svg quick-view-zoom-allowed quick-view-visible', { 'aria-hidden': 'false' });
    root.style.position = 'fixed';
    var bg = el('div', 'quick-view-bg quick-view-background');
    var scroll = el('div', 'quick-view-scroll-wrap');
    var container = el('div', 'quick-view-container');
    container.style.transform = 'translate3d(0px, 0px, 0px)';
    var holder = el('div', 'quick-view-holder');
    var wrap = el('div', 'quick-view-zoom-wrap');
    holder.appendChild(wrap);
    container.appendChild(holder);
    scroll.appendChild(container);
    var capPos = el('div', 'quick-view-caption-positioner');
    var capWrap = el('div', 'quick-view-caption-wrapper');
    var cap = el('div', 'quick-view-caption caption hidden', { 'data-quick-view-caption': '' });
    cap.appendChild(document.createElement('span'));
    capWrap.appendChild(cap);
    capPos.appendChild(capWrap);
    root.appendChild(bg);
    root.appendChild(scroll);
    root.appendChild(capPos);
    return { root: root, bg: bg, container: container, holder: holder, wrap: wrap, capWrap: capWrap };
  }

  function geometry(root, media) {
    var cs = getComputedStyle(root);
    var padL = parseFloat(cs.paddingLeft) || 0;
    var padR = parseFloat(cs.paddingRight) || 0;
    var padT = parseFloat(cs.paddingTop) || 0;
    var padB = parseFloat(cs.paddingBottom) || 0;
    var vw = root.clientWidth;
    var vh = root.clientHeight;
    var availW = vw - padL - padR;
    var availH = vh - padT - padB;
    var scale = Math.min(availW / media.width, availH / media.height);
    var w = media.width * scale;
    var h = media.height * scale;
    return {
      padL: padL, padR: padR, vw: vw,
      x: (availW - w) / 2, y: padT + (availH - h) / 2,
      w: w, h: h, rw: Math.round(w), rh: Math.round(h), availW: availW,
    };
  }

  function renderItem(state, index) {
    var media = state.items[index];
    var g = geometry(state.v.root, media);
    var wrap = state.v.wrap;
    wrap.textContent = '';
    var item = el('media-item', 'quick-view-item', {
      'suppress-placeholder-ui': 'true', 'force-visible': 'true', 'disable-scroll-animation': 'true', 'disable-zoom': 'true',
      width: String(media.width), height: String(media.height), hash: media.item.getAttribute('hash') || '',
    });
    item.style.cssText = 'opacity: 1; transform: translate3d(0px, 0px, 0px); width: ' + g.rw + 'px; height: ' + g.rh + 'px; --frame-padding: ' + g.rh +
      'px; padding: 0px; border: 0px; outline: none 0px; background: none; border-radius: 0px; display: block;';
    var m;
    if (media.video) {
      m = el('video', null, { playsinline: '', muted: '', loop: '', autoplay: '', src: media.src });
      if (media.poster) m.setAttribute('poster', media.poster);
      m.muted = true;
    } else {
      m = el('img', null, { src: pickSource(media, g.rw, state.index), alt: '', decoding: 'async' });
    }
    m.style.cssText = 'display: block; width: 100%; height: 100%; object-fit: cover;';
    item.appendChild(m);
    wrap.appendChild(item);
    wrap.style.width = g.rw + 'px';
    wrap.style.height = g.rh + 'px';
    wrap.style.transform = 'translate3d(' + g.x + 'px, ' + g.y + 'px, 0px) scale(1)';
    state.v.holder.style.transform = 'translate3d(' + g.padL + 'px, 0px, 0px)';
    state.v.capWrap.style.cssText = 'width: ' + g.availW + 'px; right: ' + g.padR + 'px; left: ' + g.padL + 'px; height: 0px;';
    state.current = index;
    state.geometry = g;
    if (media.video && m.play) m.play().catch(function () {});
  }

  function fromTransform(state, source) {
    var g = state.geometry;
    var r = source.getBoundingClientRect();
    var tx = r.left + r.width / 2 - (g.padL + g.x + g.rw / 2);
    var ty = r.top + r.height / 2 - (g.y + g.rh / 2);
    return 'translate3d(' + (g.x + tx) + 'px, ' + (g.y + ty) + 'px, 0px) scale(' + r.width / g.rw + ', ' + r.height / g.rh + ')';
  }

  function toTransform(state) {
    return 'translate3d(' + state.geometry.x + 'px, ' + state.geometry.y + 'px, 0px) scale(1)';
  }

  function open(start) {
    if (qv) return;
    var sources = zoomables(start);
    var items = sources.map(mediaOf);
    var index = sources.indexOf(start);
    if (index < 0 || !items[index]) return;
    var state = { items: items, sources: sources, current: index, closing: false };
    qv = state;
    state.v = buildViewer();
    state.nav = buildNavigation(function () { go(-1); }, function () { go(1); }, close);
    document.body.appendChild(state.v.root);
    document.body.appendChild(state.nav.host);
    loadIndex().then(function (idx) {
      state.index = idx;
      if (qv === state && !state.closing) {
        var img = state.v.wrap.querySelector('img');
        if (img) img.src = pickSource(state.items[state.current], state.geometry.rw, idx);
      }
    });
    renderItem(state, index);
    state.v.bg.getBoundingClientRect();
    state.v.bg.style.opacity = '1';
    var anim = state.v.wrap.animate([
      { transform: fromTransform(state, start) },
      { transform: toTransform(state) },
    ], { duration: DURATION, easing: 'ease-in-out' });
    anim.onfinish = function () {
      if (qv !== state || state.closing) return;
      state.v.root.classList.add('quick-view-hide-overflow', 'quick-view-animated-in');
      state.nav.style.textContent = '[part="slideshow-nav"], .quick-view-caption { opacity: 1; }';
    };
    document.addEventListener('keydown', onKey, true);
    state.v.root.addEventListener('click', onBackdrop);
    state.v.root.addEventListener('wheel', prevent, { passive: false });
    state.nav.host.addEventListener('wheel', prevent, { passive: false });
    state.v.root.addEventListener('touchmove', prevent, { passive: false });
    setupSwipe(state);
    window.addEventListener('resize', onResize);
  }

  function prevent(e) {
    e.preventDefault();
  }

  function go(delta) {
    var state = qv;
    if (!state || state.closing) return;
    var n = state.items.length;
    renderItem(state, ((state.current + delta) % n + n) % n);
  }

  function close() {
    var state = qv;
    if (!state || state.closing) return;
    state.closing = true;
    var source = state.sources[state.current];
    state.v.root.classList.remove('quick-view-animated-in');
    state.nav.style.textContent = '[part="slideshow-nav"], .quick-view-caption { opacity: 0; }';
    state.v.bg.style.opacity = '0';
    var frames = [{ transform: toTransform(state) }, { transform: fromTransform(state, source) }];
    var anim = state.v.wrap.animate(frames, { duration: DURATION, easing: 'ease-in-out', fill: 'forwards' });
    anim.onfinish = function () {
      state.v.root.remove();
      state.nav.host.remove();
      if (qv === state) qv = null;
    };
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
  }

  function onKey(e) {
    if (!qv) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
    else return;
    e.preventDefault();
  }

  function onBackdrop(e) {
    if (!qv || qv.swiped) return;
    if (e.target.closest && e.target.closest('.quick-view-item')) return;
    close();
  }

  function onResize() {
    if (qv && !qv.closing) renderItem(qv, qv.current);
  }

  // Touch: horizontal swipe between items.
  function setupSwipe(state) {
    var startX = null;
    var startY = null;
    var dx = 0;
    var root = state.v.root;
    root.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      dx = 0;
      state.swiped = false;
    }, { passive: true });
    root.addEventListener('touchmove', function (e) {
      if (startX === null) return;
      dx = e.touches[0].clientX - startX;
      if (Math.abs(dx) > Math.abs(e.touches[0].clientY - startY)) {
        state.v.container.style.transform = 'translate3d(' + dx + 'px, 0px, 0px)';
        if (Math.abs(dx) > 10) state.swiped = true;
      }
    }, { passive: true });
    root.addEventListener('touchend', function () {
      if (startX === null) return;
      startX = null;
      var limit = state.geometry.vw * (1 + SPACING);
      var threshold = state.geometry.vw * 0.15;
      if (Math.abs(dx) > threshold && state.items.length > 1) {
        var dir = dx < 0 ? 1 : -1;
        var anim = state.v.container.animate([
          { transform: 'translate3d(' + dx + 'px, 0px, 0px)' },
          { transform: 'translate3d(' + (-dir * limit) + 'px, 0px, 0px)' },
        ], { duration: DURATION, easing: 'cubic-bezier(.4,0,.22,1)' });
        anim.onfinish = function () {
          state.v.container.style.transform = 'translate3d(0px, 0px, 0px)';
          go(dir);
        };
      } else {
        state.v.container.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      setTimeout(function () { state.swiped = false; }, 0);
    });
  }

  document.addEventListener('click', function (e) {
    if (qv) return;
    var path = e.composedPath ? e.composedPath() : [e.target];
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (n && n.tagName === 'MEDIA-ITEM' && n.classList.contains('zoomable')) {
        if (n.hasAttribute('href') || n.getAttribute('disable-zoom') === 'true') return;
        e.preventDefault();
        open(n);
        return;
      }
      if (n && n.tagName === 'A' && n.hasAttribute('href')) return;
    }
  });
})();
