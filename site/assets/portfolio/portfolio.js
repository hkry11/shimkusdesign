// Portfolio runtime (Cargo compatibility layer).
// Reproduces the parts of Cargo's runtime that the static copy needs to look and
// behave the same: mobile detection, viewport sizing variables, container widths
// and the marquee. Values and formulas were measured from the live Cargo site;
// tools/probe.mjs re-checks them and writes config.json.
(function () {
  var cfg = window.PORTFOLIO_CONFIG || {};
  var de = document.documentElement;
  var portraitMQ = matchMedia('(max-aspect-ratio: 4/5)');
  var landscapeMQ = matchMedia('(min-aspect-ratio: 2/3) and (max-height: 500px)');
  var state = { mobile: null };
  var minStick, maxStick;

  function sticks() {
    if (minStick || !document.body) return;
    var base = 'position:fixed;left:-9999px;top:0;width:1px;pointer-events:none;visibility:hidden;';
    minStick = document.createElement('div');
    minStick.setAttribute('aria-hidden', 'true');
    minStick.style.cssText = base + 'height:100svh;';
    maxStick = minStick.cloneNode();
    maxStick.style.cssText = base + 'height:100lvh;';
    document.body.appendChild(minStick);
    document.body.appendChild(maxStick);
  }

  function isMobile() {
    return portraitMQ.matches || landscapeMQ.matches;
  }

  function applyClasses() {
    var m = isMobile();
    state.mobile = m;
    de.classList.toggle('mobile', m);
    if (document.body) document.body.classList.toggle('mobile', m);
  }

  // Same math as Cargo's getBaseUnit() / onWindowResize().
  function applySizing() {
    var w = de.clientWidth;
    var h = window.innerHeight;
    var minH = minStick ? minStick.getBoundingClientRect().height : h;
    var maxH = maxStick ? maxStick.getBoundingClientRect().height : h;
    var chrome = maxH - minH;
    var l = 0;
    if (minH + chrome > w) l = (minH + chrome) / w - 1;
    l = l / 0.777777778;
    if (l > 1) l = 1;
    var weight = (state.mobile && !portraitMQ.matches ? 18 : 9) + 5 * l;
    var unit = Math.min(w, minH + chrome) / (100 / weight);
    if (unit < 20) unit = 20;
    de.style.setProperty('--base-size', unit * 0.16 + 'px');
    de.style.setProperty('--viewport-height', h + 'px');
    de.style.setProperty('--min-viewport-height', minH + 'px');
    var vv = window.visualViewport;
    de.style.setProperty('--visible-viewport-height', (vv ? vv.height : h) + 'px');
    de.style.setProperty('--visible-viewport-offset', (vv ? vv.offsetTop : 0) + 'px');
  }

  function allHosts(root, out) {
    root.querySelectorAll('*').forEach(function (el) {
      if (el.shadowRoot) {
        out.push(el);
        allHosts(el.shadowRoot, out);
      }
    });
    return out;
  }

  // Cargo writes each component's parent width into --resize-parent-width.
  // The snapshot froze it at capture size, so keep it live here.
  function contentWidth(el) {
    var cs = getComputedStyle(el);
    return el.getBoundingClientRect().width -
      parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0) -
      parseFloat(cs.borderLeftWidth || 0) - parseFloat(cs.borderRightWidth || 0);
  }

  function setupResizeParents(hosts) {
    if (cfg.resizeParentWidth === false || !window.ResizeObserver) return;
    var targets = hosts.filter(function (h) {
      return Array.prototype.some.call(h.shadowRoot.querySelectorAll('style'), function (s) {
        return s.textContent.indexOf('--resize-parent-width:') !== -1;
      });
    });
    var ro = new ResizeObserver(function () {
      targets.forEach(function (h) {
        var p = h.parentElement || (h.getRootNode() && h.getRootNode().host);
        if (p) h.style.setProperty('--resize-parent-width', contentWidth(p) + 'px');
      });
    });
    targets.forEach(function (h) {
      var p = h.parentElement || (h.getRootNode() && h.getRootNode().host);
      if (p) ro.observe(p);
    });
  }

  function setupMarquees(hosts) {
    var mcfg = cfg.marquee || {};
    if (mcfg.enabled === false) return;
    var perSpeed = mcfg.pxPerSecPerSpeed || 6.02;
    var scaleWithBase = !!mcfg.scalesWithBaseSize;
    var refBase = mcfg.referenceBaseSize || 13.614;
    var items = hosts.filter(function (h) { return h.tagName === 'MARQUEE-SET'; }).map(function (h) {
      var track = h.shadowRoot.querySelector(mcfg.trackSelector || '.marquee-contents');
      var inner = h.querySelector('marquee-inner');
      return { host: h, track: track, inner: inner, x: 0 };
    }).filter(function (m) { return m.track && m.inner; });
    if (!items.length) return;
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(100, now - last) / 1000;
      last = now;
      var base = parseFloat(getComputedStyle(de).getPropertyValue('--base-size')) || refBase;
      items.forEach(function (m) {
        var speed = parseFloat(m.host.getAttribute('speed') || '10');
        var pxs = speed * perSpeed * (scaleWithBase ? base / refBase : 1);
        var span = m.inner.getBoundingClientRect().width;
        if (!span) return;
        var dir = m.host.getAttribute('direction') === 'vertical' ? 'Y' : 'X';
        m.x = (m.x + pxs * dt) % span;
        m.track.style.transform = 'translate' + dir + '(' + (m.x - span) + 'px)';
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function update() {
    applyClasses();
    applySizing();
  }

  window.Portfolio = {
    onBody: function () {
      sticks();
      update();
    },
    update: update,
  };

  update();
  portraitMQ.addEventListener('change', update);
  landscapeMQ.addEventListener('change', update);
  window.addEventListener('resize', update, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', applySizing, { passive: true });

  document.addEventListener('DOMContentLoaded', function () {
    sticks();
    update();
    var hosts = allHosts(document, []);
    setupResizeParents(hosts);
    setupMarquees(hosts);
  });
})();
