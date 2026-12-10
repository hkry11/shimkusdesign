// Portfolio runtime (Cargo compatibility layer).
// Reproduces the parts of Cargo's runtime that the static copy needs to look and
// behave the same: mobile detection, viewport sizing variables, the f-f class,
// live component layout (bodycopy, column-set, gallery-columnized, marquee-set)
// and the marquee motion. Formulas are ported from Cargo's frontend bundle;
// tools/probe.mjs re-checks them against the live site and writes config.json.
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
    if (document.body) {
      document.body.classList.toggle('mobile', m);
      var ua = navigator.userAgent || '';
      if (ua.indexOf('Mac') === -1 && !/i(Phone|Pod|Pad)/i.test(ua)) document.body.classList.add('f-f');
    }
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

  function halfPixels() {
    return (window.devicePixelRatio || 1) > 1;
  }

  // Cargo's gi(): splits "1rem" / "2" / "calc(...)" into [number, unit].
  function parseUnit(t, def) {
    t = t == null ? '' : String(t);
    t = t.replace(/^\.(\d+)/, '0.$1');
    var n = t.replace(/[^\d.-]/g, '');
    var u = t.replace(n + '', '').trim();
    n = parseFloat(n);
    if (u === '' && def !== undefined) u = def;
    else if (u.indexOf('var(') > -1 || u.indexOf('calc(') > -1) {
      n = '';
      u = t;
    }
    return [n, u];
  }

  // Cargo's tu(): column and gutter pixel map for a row of equal columns.
  function columnMap(count, gutter, width) {
    var half = halfPixels();
    var col = width / count - gutter * ((count - 1) / count);
    var map = [];
    var g = half ? Math.round(gutter * 2) / 2 : Math.round(gutter);
    for (var i = 0; i < count; i++) {
      var c = { left: col * i + gutter * i, right: col * i + gutter * i + col };
      if (i < count - 1) c.right = half ? Math.round(c.right * 2) / 2 : Math.round(c.right);
      else c.right = width;
      if (i > 0) c.left = map[i - 1].right + g;
      map.push(c);
    }
    return { map: map, columnWidth: col, gutter: g, half: half };
  }

  function boolAttr(el, name, def) {
    var v = el.getAttribute(name);
    if (v === null) return def;
    return v !== 'false';
  }

  // Cargo's hidden measuring element (one child per measured length).
  function measure(host, widths) {
    var box = host.shadowRoot.querySelector('div[data-nosnippet]');
    if (!box) return null;
    var kids = box.children;
    var out = [];
    for (var i = 0; i < widths.length; i++) {
      if (!kids[i]) return null;
      if (kids[i].style.width !== widths[i]) kids[i].style.width = widths[i];
      out.push(kids[i].getBoundingClientRect().width);
    }
    return out;
  }

  function styleWith(root, marker) {
    var list = root.querySelectorAll('style');
    for (var i = 0; i < list.length; i++) {
      if (list[i].textContent.indexOf(marker) !== -1) return list[i];
    }
    return null;
  }

  function setText(style, text) {
    if (style && style.textContent !== text) style.textContent = text;
  }

  function vertBox(el) {
    var cs = getComputedStyle(el);
    return parseFloat(cs.marginTop) + parseFloat(cs.paddingTop) + (parseFloat(cs.getPropertyValue('border-top')) || 0) +
      parseFloat(cs.marginBottom) + parseFloat(cs.paddingBottom) + (parseFloat(cs.getPropertyValue('border-bottom')) || 0);
  }

  // Page component: --fit-height and --resize-parent-width on each bodycopy.
  function layoutBodycopy(bc) {
    var pc = bc.closest('.page-content');
    var pl = bc.closest('.page-layout');
    var pg = bc.closest('.page');
    if (!pc || !pl || !pg) return;
    var cs = getComputedStyle(pg);
    var fit = Math.max(10, window.innerHeight - vertBox(pc) - vertBox(pl) -
      (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0));
    bc.style.setProperty('--fit-height', fit + 'px');
    bc.style.setProperty('--resize-parent-width', bc.getBoundingClientRect().width + 'px');
  }

  function columnGutterString(host, mobile) {
    var mg = host.getAttribute('mobile-gutter');
    var x, s;
    if (mobile) {
      if (mg === null) {
        x = parseUnit(host.getAttribute('gutter') || '1rem', 'rem');
        s = String(x[1]).indexOf('calc(') > -1 ? x[1].replace('calc(', '(') : x.join('');
        return 'calc( var(--mobile-padding-offset, 1) * ' + s + ' )';
      }
      s = parseUnit(mg, 'rem').join('');
      return s.indexOf('rem') !== -1 ? 'calc( var(--mobile-padding-offset, 1) * ' + s + ' )' : s;
    }
    return parseUnit(host.getAttribute('gutter') || '1rem', 'rem').join('');
  }

  // Port of Cargo's column-set render().
  function layoutColumnSet(host) {
    var root = host.shadowRoot;
    var hostStyle = styleWith(root, '--columns-gutter');
    var slotStyle = styleWith(root, '::slotted(column-unit)');
    if (!hostStyle || !slotStyle) return;
    var d = state.mobile;
    var stack = boolAttr(host, 'mobile-stack', true);
    var hideEmpty = boolAttr(host, 'mobile-hide-empty', false);
    var units = parseInt(host.getAttribute('units'), 10) || 12;
    var m = measure(host, ['100%', columnGutterString(host, d)]);
    if (!m) return;
    var b = m[0];
    var f = m[1];
    var P = Array.prototype.filter.call(host.children, function (c) { return c.nodeName === 'COLUMN-UNIT'; });
    var empty = P.map(function (c) {
      return !Array.prototype.some.call(c.childNodes, function (z) {
        return z.nodeType === 1 || (z.nodeType === 3 && z.nodeValue.trim().length > 0);
      });
    });
    var spans = P.map(function (c) { return parseInt(c.getAttribute('span'), 10) || undefined; });
    var T = 0;
    var D = spans.map(function (H, z) {
      if (d && empty[z] && (hideEmpty || stack)) {
        T = T + (parseInt(H, 10) || 1);
        return 'hide';
      }
      return H || 'uniform';
    });
    var R = D.every(function (H) { return H === 'uniform' || H === 'hide'; });
    var cols = Math.max(P.length, units);
    if (R) T = D.filter(function (H) { return H === 'hide'; }).length;
    cols = cols - T;
    var q = f;
    var V = '';
    var stacked = d && stack;
    if (stacked) {
      V = '::slotted(column-unit){ --column-width: ' + b + 'px; --resize-parent-width: ' + b + 'px; }';
      var lastVisible = -1;
      D.forEach(function (z, G) { if (z !== 'hide') lastVisible = G; });
      D.forEach(function (z, G) {
        if (z === 'hide') V += ' ::slotted(column-unit[slot="' + G + '"]) { display: none; }';
        else if (G < lastVisible) V += ' ::slotted(column-unit[slot="' + G + '"]) { margin-bottom: ' + f + 'px; }';
      });
    } else {
      var cm = columnMap(R ? P.length - T : cols, f, b);
      var z = cm.map;
      q = cm.gutter;
      var ie = 0;
      V = D.map(function (re, oe) {
        var Y;
        var sel = '::slotted(column-unit[slot="' + oe + '"])';
        if (re === 'uniform') {
          Y = (z[ie] && z[ie].right) - (z[ie] && z[ie].left) || 10;
          ie += 1;
          return sel + ' { --column-width: ' + Y + 'px; --resize-parent-width: ' + Y + 'px; }';
        }
        if (re === 'hide') return sel + ' { display: none; }';
        var last = z[ie + (re - 1)];
        Y = (last && last.right) - (z[ie] && z[ie].left) || 10;
        ie += re;
        if (Y < 0) return sel + ' { margin-right: ' + (Y + q) + 'px; --column-width: 0px; --resize-parent-width: 0px; }';
        return sel + ' { --column-width: ' + Y + 'px; --resize-parent-width: ' + Y + 'px; }';
      }).join('\n');
    }
    setText(hostStyle,
      ':host{ visibility: visible; --columns-gutter: ' + q + 'px; margin-top: calc(var(--gutter-expand, 0) * ' + q + 'px);' +
      ' width: 100%; position: relative; contain: layout; clear: both;' +
      (stacked
        ? ' display: flex; align-items: start; justify-content: flex-start; flex-direction: column; flex-wrap: nowrap; height: auto;'
        : ' display: flex; align-items: stretch; justify-content: flex-start; flex-direction: row; flex-wrap: nowrap;') +
      ' }');
    setText(slotStyle,
      '::slotted(column-unit:not(:last-child)) { margin-right: ' + (stacked ? 0 : q + 'px') + '; }\n' +
      '::slotted(column-unit) { display: block; word-wrap: break-word; position: relative; max-width: 100%;' +
      ' flex-grow: 0; flex-shrink: 0; flex-basis: ' + (stacked ? 'auto' : 'var(--column-width)') + '; width: var(--column-width); }\n' +
      '::slotted(column-unit:last-child) { flex-grow: 1; }\n' + V);
  }

  function galleryGutter(value, mobile) {
    return value.indexOf('rem') !== -1 && mobile ? 'calc( var(--mobile-padding-offset, 1) * ' + value + ' )' : value;
  }

  // Port of the sizing part of Cargo's gallery-columnized render(). Item placement
  // (which column each item is slotted into) stays as captured.
  function layoutGallery(host) {
    var root = host.shadowRoot;
    var style = styleWith(root, '--column-gutter-width');
    if (!style) return;
    var o = state.mobile;
    var g = (o && host.getAttribute('mobile-gutter') !== null ? host.getAttribute('mobile-gutter') : host.getAttribute('gutter') || '2rem').split(' ');
    var gw = galleryGutter(g[0], o);
    var gh = galleryGutter(g.length > 1 ? g[1] : g[0], o);
    var m = measure(host, [gw, gh, '100%']);
    if (!m) return;
    var r = m[0];
    var n = m[1];
    var f = m[2];
    var S = o && host.getAttribute('mobile-columns') !== null ? host.getAttribute('mobile-columns') : host.getAttribute('columns') || '3';
    S = Math.max(1, parseInt(S, 10)) || 1;
    var cm = columnMap(S, r, f);
    var P = cm.map;
    var text = host._portfolioGalleryCss || (host._portfolioGalleryCss = style.textContent);
    if (!host._portfolioFrames) {
      host._portfolioFrames = {};
      text.replace(/::slotted\(media-item\[slot="column-(\d+)-slot-(\d+)"\]\)\{([^}]*)\}/g, function (all, col, idx, body) {
        var fp = body.match(/--frame-padding:\s*([\d.]+)px/);
        var rpw = body.match(/--resize-parent-width:\s*([\d.]+)px/);
        var gh = body.match(/--column-gutter-height:\s*(-?[\d.]+)px/);
        host._portfolioFrames[col + '-' + idx] = { frame: fp ? +fp[1] : null, width: rpw ? +rpw[1] : null, gutter: gh ? +gh[1] : null };
        return all;
      });
      var oldCols = host.shadowRoot.querySelectorAll('.columns-column');
      host._portfolioColWidths = Array.prototype.map.call(oldCols, function (c) { return parseFloat(c.style.width); });
      var hostRule = text.match(/:host\s*\{[^}]*\}/);
      var oldN = hostRule && hostRule[0].match(/--column-gutter-height:\s*(-?[\d.]+)px/);
      var oldM = hostRule && hostRule[0].match(/--column-gutter-width:\s*(-?[\d.]+)px/);
      host._portfolioOldGutter = { n: oldN ? +oldN[1] : 0, r: g.length > 1 ? (oldM ? +oldM[1] : 0) : (oldN ? +oldN[1] : 0) };
      host._portfolioOldWidth = host._portfolioColWidths.reduce(function (a, b) { return a + b; }, 0) +
        (oldM ? +oldM[1] : 0) * Math.max(0, host._portfolioColWidths.length - 1);
    }
    var items = Array.prototype.filter.call(host.children, function (c) { return c.tagName === 'MEDIA-ITEM'; });
    var out = text
      .replace(/--column-gutter-width:\s*[\d.]+px;/, '--column-gutter-width: ' + cm.gutter + 'px;')
      .replace(/(:host\s*\{[^}]*?)--column-gutter-height:\s*-?[\d.]+px;/, '$1--column-gutter-height: ' + n + 'px;')
      .replace(/margin-top:\s*calc\(var\(--gutter-expand, 0\) \* -?[\d.]+px\);/, 'margin-top: calc(var(--gutter-expand, 0) * ' + n + 'px);')
      .replace(/max-width:\s*[\d.]+px;/, 'max-width: ' + Math.ceil(f / S) + 'px;')
      .replace(/::slotted\(media-item\[slot="column-(\d+)-slot-(\d+)"\]\)\{([^}]*)\}/g, function (all, col, idx, body) {
        var K = +col;
        // By slot, not position, so the right item is found when one was removed or moved.
        var item = items.filter(function (c) { return c.getAttribute('slot') === 'column-' + col + '-slot-' + idx; })[0] || items[+idx];
        var B = Math.min(parseInt(item && item.getAttribute('columnized-span'), 10) || 1, S, items.length);
        if (K + B > S) B = S - K;
        var Pe = Math.max(0, P[K + B - 1].right - P[K].left);
        var old = host._portfolioFrames[col + '-' + idx] || {};
        var oldWidth = old.width || host._portfolioColWidths[K] || Pe;
        // Cargo writes (Xe + gutterHeight): Xe is -gutterWidth for the first item in a
        // column and 0 after it, plus height differences when items span columns.
        if (old.gutter !== null && old.gutter !== undefined) {
          var og = host._portfolioOldGutter;
          var gv;
          if (Math.abs(old.gutter - (og.n - og.r)) < 0.01) gv = n - r;
          else if (Math.abs(old.gutter - og.n) < 0.01) gv = n;
          else gv = n + (old.gutter - og.n) * (host._portfolioOldWidth ? f / host._portfolioOldWidth : 1);
          body = body.replace(/--column-gutter-height:\s*-?[\d.]+px;/, '--column-gutter-height: ' + gv + 'px;');
        }
        if (B > 1) body = body.replace(/--resize-parent-width:\s*[\d.]+px; min-width: [\d.]+px;/, '--resize-parent-width:' + Pe + 'px; min-width: ' + Pe + 'px;');
        if (old.frame !== null && old.frame !== undefined) {
          var size = item ? mediaSize(item) : null;
          var basis = cm.columnWidth * B + r * (B - 1);
          var ratio = size ? size.height / size.width : old.frame / oldWidth;
          var me = cm.half ? Math.round(basis * ratio * 2) / 2 || 0 : Math.round(basis * ratio) || 0;
          body = body.replace(/--frame-padding:\s*[\d.]+px;/, '--frame-padding: ' + me + 'px;');
        }
        return '::slotted(media-item[slot="column-' + col + '-slot-' + idx + '"]){' + body + '}';
      });
    setText(style, out);
    Array.prototype.forEach.call(root.querySelectorAll('.columns-column'), function (c, i) {
      if (P[i]) c.style.width = P[i].right - P[i].left + 'px';
    });
  }

  // Port of Cargo's gallery-justify render() and brickLayout(): rows are chosen by a
  // shortest-path search over possible row breaks, then items are scaled to fill.
  // Cargo sizes gallery items by their frame ("W:H" on the item or its gallery,
  // "original" for the media's own ratio), using the media's width.
  function mediaSize(item) {
    var m = item.shadowRoot && item.shadowRoot.querySelector('img[width][height], video[width][height], iframe[width][height]');
    var w = m ? parseFloat(m.getAttribute('width')) : NaN;
    var h = m ? parseFloat(m.getAttribute('height')) : NaN;
    if (isNaN(w)) w = 300;
    if (isNaN(h)) h = 300;
    var gallery = item.parentElement && item.parentElement.tagName.indexOf('GALLERY-') === 0 ? item.parentElement : null;
    var frame = item.getAttribute('frame') || (gallery && gallery.getAttribute('frame')) || item.getAttribute('dynamic-frame');
    var fm = frame && /^\s*([\d.]+)\s*:\s*([\d.]+)\s*$/.exec(frame);
    if (fm && +fm[1] > 0) h = w * (+fm[2] / +fm[1]);
    return { width: w, height: h, pad: 0, mediaPad: 0 };
  }

  function justifyLayout(host, items, st) {
    var align = st.align;
    var sizes = items.map(function (it) {
      var z = mediaSize(it);
      z.rowEnd = it.getAttribute('justify-row-end') === 'true' && !st.mobileRowHeight;
      return z;
    });
    var designated = false;
    for (var a = sizes.length - 1; a >= 0; a--) {
      if (sizes[a].rowEnd || designated) { sizes[a].inDesignatedRow = true; designated = true; } else sizes[a].inDesignatedRow = false;
    }
    var cache = {};
    function findValidRows(e) {
      if (cache[e]) return cache[e];
      e = parseInt(e, 10);
      var n = 0, o = 0, s = 0, l = 0, c = 0, p = {};
      for (var d = e; d < sizes.length; d++) {
        var v = s, b = l, x = sizes[d], S = x.mediaPad + x.pad;
        var P = (st.target - S) / x.height;
        l = x.width * P;
        s = l + S;
        if (d === e) { c = 1; n = s; o = s - S; } else { n = n + st.gutter + s; o = o + l; c++; }
        if (x.rowEnd) {
          p[d + 1] = { position: 'forcebreak', penalty: -9e9, startIndex: e, breakBefore: d + 1, rowWidth: n, contentWidth: o };
          break;
        } else if (n > st.width) {
          if (x.inDesignatedRow) continue;
          p[d] = { position: 'under', penalty: 0, startIndex: e, breakBefore: d, rowWidth: n - (st.gutter + s), contentWidth: o - l };
          if (align === 'fill' || d === e) p[d + 1] = { position: 'over', penalty: 0, startIndex: e, breakBefore: d + 1, rowWidth: n, contentWidth: o };
          else if (d - 1 > -1) p[d - 1] = { position: 'oneunder', penalty: 0.11, startIndex: e, breakBefore: d - 1, rowWidth: n - (st.gutter * 2 + s + v), contentWidth: o - (l + b) };
          break;
        } else if (d === sizes.length - 1) {
          if (align !== 'fill' && d === e) p[d + 1] = { position: 'orphan', penalty: 0.5, startIndex: e, breakBefore: d + 1, rowWidth: n, contentWidth: o };
          else p[d + 1] = { position: 'last', penalty: 0.06, startIndex: e, breakBefore: d + 1, rowWidth: n, contentWidth: o };
          break;
        } else if (c - 2 > 0 && !x.inDesignatedRow && align === 'fill') {
          p.mid = { position: 'mid', penalty: 0.06, startIndex: e, breakBefore: d - 1, rowWidth: n - (st.gutter * 2 + s + v), contentWidth: o - (l + b) };
        }
      }
      if (p.hasOwnProperty('mid')) {
        var mb = p.mid.breakBefore;
        if (!p.hasOwnProperty(mb) && sizes.length < 15) p[mb] = p.mid;
        delete p.mid;
      }
      for (var k in p) {
        var r = p[k], q = r.rowWidth / st.width;
        r.distance = Math.abs(1 - q) * Math.abs(1 - q) * Math.abs(1 - q);
        if (!isNaN(r.penalty)) r.distance += r.penalty;
      }
      cache[e] = p;
      return p;
    }
    var nodes = {};
    function makeNodes(e, dist, parent) {
      if (e === -1) return;
      var node = { index: parseInt(e, 10), edges: findValidRows(e), distanceToFirstNode: dist, parent: parent };
      var better = false;
      if (nodes[e]) {
        if (node.distanceToFirstNode < nodes[e].distanceToFirstNode) { nodes[e] = node; better = true; }
      } else { nodes[e] = node; better = true; }
      if (better) {
        Object.keys(node.edges).forEach(function (key) {
          makeNodes(parseInt(key, 10), node.edges[key].distance + node.distanceToFirstNode, node.index);
        });
      }
    }
    makeNodes(0, 0, null);
    var keys = Object.keys(nodes).sort(function (x, y) { return parseInt(x, 10) - parseInt(y, 10); });
    var path = [];
    var last = keys[keys.length - 1];
    while (last != null) {
      var nd = nodes[last];
      if (nodes[nd.parent]) nodes[nd.parent].path = nodes[nd.parent].edges[last];
      path.unshift(nd);
      last = nd.parent;
    }
    var i2 = (window.devicePixelRatio || 1) > 1 ? 2 : 1;
    var rows = [], styles = [], orphanWidth = 0;
    path.forEach(function (node, T) {
      var D = node.path;
      if (!D) return;
      var slots = [], height = 0, orphan = false;
      for (var V = D.startIndex; V < D.breakBefore; V++) {
        var ie = sizes[V], re = ie.mediaPad + ie.pad;
        var oe = (st.target - re) / ie.height || 1;
        var Y = ie.width * oe + re;
        var W = ie.height * oe + ie.mediaPad;
        var isLast = V + 1 === D.breakBefore;
        var B = st.width - D.rowWidth;
        if (align !== 'fill' || orphan) {
          B = Math.min(0, B);
          orphanWidth = D.rowWidth;
        }
        if (B !== 0) {
          var se = (Y - re) / D.contentWidth, ue = D.rowWidth - D.contentWidth, me = st.width - ue;
          Y = se * me;
          W = Y * (ie.height / ie.width) + ie.mediaPad;
          Y = Y + re;
        }
        Y = Math.floor(Y * i2) / i2;
        height = W;
        var K = {};
        if (V === D.startIndex) K.firstChild = true;
        if (isLast) K.lastChild = true;
        if (T + 2 === path.length) K.lastRow = true;
        K.orphanRow = orphan;
        styles[V] = { style: 'width: ' + Y + 'px', status: K };
        slots.push('slot-' + V);
      }
      height = Math.floor(height * i2) / i2;
      rows.push({ orphan: orphan, frame: height, slots: slots });
    });
    return { rows: rows, styles: styles, orphanWidth: orphanWidth };
  }

  function layoutJustify(host) {
    var root = host.shadowRoot;
    var style = styleWith(root, '.justify-row');
    if (!style) return;
    var mobile = state.mobile;
    var align = host.getAttribute('row-align') || 'fill';
    var prefix = '';
    if (mobile && host.getAttribute('mobile-row-align') !== null) { align = host.getAttribute('mobile-row-align'); prefix = 'mobile-'; }
    var rowHeight = host.getAttribute('row-height') || '20%';
    if (mobile && host.getAttribute('mobile-row-height') !== null) rowHeight = host.getAttribute('mobile-row-height');
    var gutter = mobile && host.getAttribute('mobile-gutter') !== null ? host.getAttribute('mobile-gutter') : host.getAttribute('gutter') || '1rem';
    var parts = gutter.split(' ');
    var gw = parts[0], gh = parts.length > 1 ? parts[1] : parts[0];
    if (gw.indexOf('rem') !== -1 && mobile) gw = 'calc( var(--mobile-padding-offset, 1) * ' + gw + ' )';
    if (gh.indexOf('rem') !== -1 && mobile) gh = 'calc( var(--mobile-padding-offset, 1) * ' + gh + ' )';
    var m = measure(host, [parseUnit(rowHeight, '%').join(''), gw, gh, '100%']);
    if (!m) return;
    var st = {
      target: Math.max(m[0], 10), gutter: m[1], gutterHeight: m[2], width: m[3], align: align,
      mobileRowHeight: mobile && host.getAttribute('mobile-row-height') !== null && host.getAttribute('mobile-row-height') !== host.getAttribute('row-height'),
    };
    var items = Array.prototype.filter.call(host.children, function (c) { return c.nodeName === 'MEDIA-ITEM'; });
    var q = justifyLayout(host, items, st);
    var slotCss = q.styles.map(function (H, z) {
      if (!H) return '';
      return '::slotted(media-item[slot="slot-' + z + '"]){ ' + H.style + '; ' +
        (H.status.lastRow ? '' : 'margin-bottom: var(--gutter-height);') + ' ' +
        (H.status.lastChild ? '' : 'margin-right: var(--gutter-width);') + ' ' +
        (H.status.lastChild && !H.status.orphanRow && align === 'fill' ? 'flex-grow: 1; --object-fit: fill;' : '') + ' }';
    }).join('');
    var css = '* { box-sizing: border-box; }\n' +
      ':host { width: var(--resize-parent-width, 100%); max-width: 100%; position: relative; display: block; --gutter-width: ' + st.gutter + 'px; --gutter-height: ' + st.gutterHeight + 'px; margin-top: calc(var(--gutter-expand, 0) * ' + st.gutterHeight + 'px ); }\n' +
      slotCss + '\n' +
      ':host .justify-row { max-width: ' + (st.width + 3) + 'px; width: 100%; display:flex; flex-shrink: 0; align-items: stretch; justify-content: flex-start; position: relative; flex-wrap: nowrap; }\n' +
      ':host .justify-row.orphan-row { width: ' + q.orphanWidth + 'px; display: inline-flex; }\n' +
      '::slotted(media-item) { position: relative; max-width: 100%; display: flex; flex-shrink: 0; flex-grow: 0; }\n' +
      ':host([' + prefix + 'row-align="left"]) .justify-row { justify-content: flex-start; }\n' +
      ':host([' + prefix + 'row-align="right"]) .justify-row { justify-content: flex-end; }\n' +
      ':host([' + prefix + 'row-align="center"]) .justify-row { justify-content: center; }\n' +
      ':host ::slotted(media-item.last-child), :host([' + prefix + 'row-align="fill"]) ::slotted(media-item.last-child) { flex-grow: 1; }\n' +
      ':host([' + prefix + 'row-align="center"]) ::slotted(media-item.last-child), :host([' + prefix + 'row-align="left"]) ::slotted(media-item.last-child), :host([' + prefix + 'row-align="right"]) ::slotted(media-item.last-child) { flex-grow: 0; }\n';
    setText(style, css);
    var signature = q.rows.map(function (r) { return r.frame + ':' + r.orphan + ':' + r.slots.join(','); }).join('|');
    if (host._portfolioRows === signature) return;
    host._portfolioRows = signature;
    var old = root.querySelectorAll('.justify-row');
    var anchorEl = root.querySelector('.pagination-watcher');
    Array.prototype.forEach.call(old, function (r) { r.remove(); });
    q.rows.forEach(function (r) {
      var div = document.createElement('div');
      div.className = 'justify-row' + (r.orphan ? ' orphan-row' : '');
      div.style.setProperty('--frame-padding', r.frame + 'px');
      r.slots.forEach(function (name) {
        var slot = document.createElement('slot');
        slot.name = name;
        div.appendChild(slot);
      });
      root.insertBefore(div, anchorEl);
    });
  }

  // Port of Cargo's gallery-grid render(). Rows only depend on the column count, so
  // the captured rows are kept and every size is recomputed.
  function layoutGrid(host) {
    var root = host.shadowRoot;
    var style = styleWith(root, '--grid-gutter-width');
    if (!style) return;
    var s = state.mobile;
    var cols = s && host.getAttribute('mobile-columns') !== null ? host.getAttribute('mobile-columns') : host.getAttribute('columns') || '3';
    cols = Math.max(1, parseInt(cols, 10)) || 1;
    var x = (s && host.getAttribute('mobile-gutter') !== null ? host.getAttribute('mobile-gutter') : host.getAttribute('gutter') || '1rem').split(' ');
    var S = parseUnit(x[0], 'rem');
    var gwCss = S[1] === 'rem' && s ? 'calc( var(--mobile-padding-offset, 1) * ' + S.join('') + ' )' : S.join('');
    var P = parseUnit(x.length > 1 ? x[1] : x[0], 'rem');
    var ghCss = P[1] === 'rem' && s ? 'calc( var(--mobile-padding-offset, 1) * ' + P.join('') + ' )' : P.join('');
    var m = measure(host, ['100%', gwCss, ghCss]);
    if (!m) return;
    var f = m[0], l = m[1], c = m[2];
    var cm = columnMap(cols, l, f);
    var C = cm.map, M = cm.columnWidth, I = cm.gutter;
    var align = s && host.getAttribute('mobile-vertical-align') !== null ? host.getAttribute('mobile-vertical-align') : host.getAttribute('vertical-align');
    var T = Array.prototype.filter.call(host.children, function (e) { return e.nodeName === 'MEDIA-ITEM'; });
    var rows = Array.prototype.map.call(root.querySelectorAll('.row'), function (row) {
      return Array.prototype.map.call(row.querySelectorAll('slot'), function (slot) {
        var idx = parseInt(slot.name.split(' ')[0].split('-')[2], 10);
        var el = T[idx];
        return {
          index: idx, slot: slot.name, el: el,
          spans: el ? Math.min(parseInt(el.getAttribute('grid-span'), 10) || 1, cols) : 1,
          verticalAlign: el ? el.getAttribute('grid-vertical-align') : null,
          hasOrphans: row.classList.contains('has-orphans'),
        };
      });
    });
    var out = [];
    rows.forEach(function (ie, re) {
      var Y = 0, K = 0;
      var le = ie.map(function (se, ue) {
        var me = se.spans;
        var size = se.el ? mediaSize(se.el) : { width: 1, height: 0 };
        var ve = Y, De = Y + me - 1;
        var w = M * me + l * (me - 1);
        var Ve = w / size.width || 1;
        var tt = Math.round(size.height * Ve) || 0;
        w = C[De].right - C[ve].left;
        Y += me;
        var st = {}, je = '';
        if (w < 0) { tt = 0; I = 0; je += ' --grid-width: 0px; --grid-gutter-width: ' + (w + I) + 'px;'; } else je += ' --grid-width: ' + w + 'px;';
        st.orphanedItem = se.hasOrphans;
        if (ue === ie.length - 1) {
          st.lastColumn = true;
          if (se.index < T.length - 1) je = ' --grid-width: ' + (f - K) + 'px;';
          K = 0;
        } else {
          if (ue === 0) st.firstColumn = true;
          K = K + w + l;
        }
        if (re === rows.length - 1) st.lastRow = true;
        st.h = tt;
        st.widthStyle = je;
        return st;
      });
      var B = le.reduce(function (a, b) { return Math.max(a, b.h); }, 0);
      ie.forEach(function (se, ue) {
        var me = le[ue], top = 0, va = align;
        if (se.verticalAlign === 'top' || se.verticalAlign === 'center' || se.verticalAlign === 'bottom') va = se.verticalAlign;
        if (va === 'center') top = (B - me.h) * 0.5;
        else if (va === 'bottom') top = B - me.h;
        out.push('::slotted(media-item[slot="' + se.slot + '"]) { margin-top: ' + top + 'px; --frame-padding: ' + me.h + 'px; ' + me.widthStyle + ' ' +
          (me.lastColumn && !me.orphanedItem ? 'flex-grow: 1; --object-fit: fill;' : '') + ' ' +
          (me.lastColumn ? '' : 'margin-right: var(--grid-gutter-width);') + ' ' +
          (me.lastRow ? '' : 'margin-bottom: var(--grid-gutter-height);') + ' } ');
      });
    });
    var text = style.textContent
      .replace(/--grid-gutter-width:\s*-?[\d.]+px;/, '--grid-gutter-width: ' + I + 'px;')
      .replace(/--grid-gutter-height:\s*-?[\d.]+px;/, '--grid-gutter-height: ' + c + 'px;')
      .replace(/--grid-columns:\s*\d+;/, '--grid-columns: ' + cols + ';')
      .replace(/margin-top: calc\(var\(--gutter-expand, 0\) \* -?[\d.]+px \);/, 'margin-top: calc(var(--gutter-expand, 0) * ' + c + 'px );')
      .replace(/(\.row\s*\{\s*max-width:\s*)[\d.]+px;/, '$1' + f + 'px;');
    var start = text.indexOf('::slotted(media-item[slot=');
    var end = text.indexOf('.row');
    if (start !== -1 && end > start) text = text.slice(0, start) + out.join('') + '\n' + text.slice(end);
    setText(style, text);
  }

  // Port of Cargo's marquee-set sizing and scroll-mode animation.
  function setupMarquee(host) {
    var root = host.shadowRoot;
    var style = styleWith(root, '.marquee-margin');
    var track = root.querySelector('.marquee-contents');
    var positioner = root.querySelector('.marquee-positioner');
    var inner = host.querySelector('marquee-inner');
    if (!style || !track || !positioner || !inner) return null;
    var vertical = host.getAttribute('direction') === 'vertical';
    var m = {
      host: host, track: track, positioner: positioner, inner: inner, style: style,
      p: 0, lastX: null, gutter: 0, contentWidth: 0, width: 0, vertPad: 0, vertical: vertical,
    };
    m.layout = function () {
      var cs = getComputedStyle(host);
      var hb = host.getBoundingClientRect();
      m.width = hb.width;
      m.vertPad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) +
        parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
      var g = host.getAttribute('gutter');
      m.gutter = 0;
      if (g !== null && g !== '0') {
        var gm = measure(host, [parseUnit(g, 'rem').join('')]);
        m.gutter = gm ? gm[0] : 0;
      }
      var innerBox = inner.getBoundingClientRect();
      m.contentWidth = innerBox.width;
      var q = vertical ? 0 : m.gutter;
      var text = style.textContent
        .replace(/(:host\s*\{[^}]*?height:\s*)[\d.]+px;/, function (a, pre) {
          return vertical ? a : pre + (innerBox.height + m.vertPad) + 'px;';
        })
        .replace(/--resize-parent-width:\s*[\d.]+px;/, '--resize-parent-width: ' + m.width + 'px;')
        .replace(/min-width:\s*[\d.]+px;/, 'min-width: ' + m.width + 'px;')
        .replace(/(\.marquee-positioner\.clone\s*\{[^}]*?left:\s*)[\d.]+px;/, function (a, pre) {
          return pre + (vertical ? 0 : Math.max(m.contentWidth, m.width) + q) + 'px;';
        });
      setText(style, text);
    };
    return m;
  }

  function runMarquees(items) {
    if (!items.length || (cfg.marquee && cfg.marquee.enabled === false)) return;
    var last = null;
    function frame(now) {
      var e = last === null ? 16.6667 : now - last;
      last = now;
      items.forEach(function (m) {
        var speed = parseFloat(m.host.getAttribute('speed') || '10') * 0.1;
        var P = speed * (e / 16.6667);
        var le = Math.max(m.contentWidth, m.width) + (m.vertical ? 0 : m.gutter);
        m.p += P;
        if (le > 0) m.p = (m.p - le) % le;
        var W = Math.abs(P) > 1 ? 2 : 4;
        var x = Math.floor(m.p * W) / W;
        if (x !== m.lastX) {
          m.track.style.transform = 'translate(' + x + 'px, ' + m.vertPad * 0.5 + 'px)';
          m.lastX = x;
        }
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Cargo pads the first and last content pages by the height of the pinned pages
  // above and below them. Only pages Cargo padded at capture time are updated.
  function shown(el) {
    return el.getClientRects().length > 0;
  }

  function layoutPins() {
    var pages = Array.prototype.filter.call(document.querySelectorAll('.page'), shown);
    var pinned = pages.filter(function (p) { return p.classList.contains('pinned'); });
    var sums = { top: 0, bottom: 0 };
    pinned.forEach(function (p) {
      var h = p.getBoundingClientRect().height;
      if (p.classList.contains('pinned-top')) sums.top += h;
      else if (p.classList.contains('pinned-bottom')) sums.bottom += h;
    });
    pages.forEach(function (p) {
      if (p.classList.contains('pinned')) return;
      ['top', 'bottom'].forEach(function (loc) {
        var v = p.style.getPropertyValue('--pin-padding-' + loc);
        if (!v || parseFloat(v) === 0) return;
        p.style.setProperty('--pin-padding-' + loc, sums[loc] + 'px');
        p.style.setProperty('padding-' + loc, sums[loc] + 'px');
      });
    });
  }

  function setupLayout(hosts) {
    var columnSets = hosts.filter(function (h) { return h.tagName === 'COLUMN-SET'; });
    var galleries = hosts.filter(function (h) { return h.tagName === 'GALLERY-COLUMNIZED'; });
    var justified = hosts.filter(function (h) { return h.tagName === 'GALLERY-JUSTIFY'; });
    var grids = hosts.filter(function (h) { return h.tagName === 'GALLERY-GRID'; });
    var marquees = hosts.filter(function (h) { return h.tagName === 'MARQUEE-SET'; })
      .map(setupMarquee).filter(Boolean);
    var bodycopies = Array.prototype.slice.call(document.querySelectorAll('bodycopy'));
    var pending = false;
    function relayout() {
      pending = false;
      columnSets.forEach(layoutColumnSet);
      galleries.forEach(layoutGallery);
      justified.forEach(layoutJustify);
      grids.forEach(layoutGrid);
      marquees.forEach(function (m) { m.layout(); });
      layoutPins();
      bodycopies.forEach(layoutBodycopy);
    }
    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(relayout);
    }
    relayout();
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(schedule);
      bodycopies.concat(columnSets, galleries, justified, grids, Array.prototype.slice.call(document.querySelectorAll('.page.pinned')))
        .forEach(function (el) { ro.observe(el); });
      marquees.forEach(function (m) { ro.observe(m.host); ro.observe(m.inner); });
    }
    window.addEventListener('resize', schedule, { passive: true });
    portraitMQ.addEventListener('change', schedule);
    landscapeMQ.addEventListener('change', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    runMarquees(marquees);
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
    layoutOnce: function () {
      var hosts = allHosts(document, []);
      hosts.forEach(function (h) {
        if (h.tagName === 'COLUMN-SET') layoutColumnSet(h);
        else if (h.tagName === 'GALLERY-COLUMNIZED') layoutGallery(h);
        else if (h.tagName === 'GALLERY-JUSTIFY') layoutJustify(h);
        else if (h.tagName === 'GALLERY-GRID') layoutGrid(h);
        else if (h.tagName === 'MARQUEE-SET') {
          var m = setupMarquee(h);
          if (m) m.layout();
        }
      });
      layoutPins();
      Array.prototype.forEach.call(document.querySelectorAll('bodycopy'), layoutBodycopy);
    },
  };

  update();
  portraitMQ.addEventListener('change', update);
  landscapeMQ.addEventListener('change', update);
  window.addEventListener('resize', update, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', applySizing, { passive: true });

  document.addEventListener('DOMContentLoaded', function () {
    sticks();
    update();
    if (cfg.layout !== false) setupLayout(allHosts(document, []));
  });
})();
