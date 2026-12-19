// Apple Festival (Ringo Matsuri): the photo grid at the end of the page becomes a
// mix of sizes. The dancers run full width, then a large photo with two small ones
// stacked beside it, then the same mirrored. The flag photo below the grid joins it.
// Every photo keeps its proportions; ringo-gallery.css sizes the columns so each
// stack ends level with the large photo. Phones get one photo per row.
// Runs before portfolio.js lays out the page.
(function () {
  if (!/^\/apple-festival-details\/?$/.test(location.pathname)) return;

  var GRID = 'U2849233893396679312192626198083'; // a photo in the grid (the dancers)
  var LAYOUT = {
    full: 'U2849233893396679312192626198083', // dancers
    rows: [
      { big: 'P2849231812954435935155685393987', small: ['O2849231697274903848923087210051', 'D2849231849884817570722207729219'] }, // kids; menu, poster
      { big: 'U2849233972422530923964345321027', small: ['P2849231639167660016737999619651', 'T2849234473214739037031252592195'], flip: true } // crowd; cutout, flag
    ]
  };

  // The captured images were sized for the old two-column grid and look blurry at
  // the new sizes, so each photo gets a copy about twice its displayed width.
  var DIR = '/assets/portfolio/features/media/ringo-gallery/';
  var SHARP = {
    U2849233893396679312192626198083: 'dancers.jpg',
    P2849231812954435935155685393987: 'kids.jpg',
    O2849231697274903848923087210051: 'menu.jpg',
    D2849231849884817570722207729219: 'poster.jpg',
    U2849233972422530923964345321027: 'crowd.jpg',
    P2849231639167660016737999619651: 'cutout.jpg',
    T2849234473214739037031252592195: 'flag.jpg'
  };

  function sharpen(m) {
    var img = m.shadowRoot && m.shadowRoot.querySelector('img');
    var file = SHARP[m.getAttribute('hash')];
    if (img && file) {
      img.removeAttribute('srcset');
      img.src = DIR + file;
    }
  }

  function el(cls) {
    var d = document.createElement('div');
    d.className = cls;
    return d;
  }

  function isBlank(n) {
    return n && ((n.nodeType === 3 && !n.textContent.trim()) || n.nodeName === 'BR');
  }

  function build(bc) {
    var first = bc.querySelector('gallery-columnized media-item[hash="' + GRID + '"]');
    if (!first) return;
    var gallery = first.closest('gallery-columnized');
    function take(hash) {
      var m = bc.querySelector('media-item[hash="' + hash + '"]');
      if (!m) return null;
      var wrap = m.parentNode;
      m.removeAttribute('slot');
      m.classList.remove('project-media-full');
      sharpen(m);
      // A photo that stood on its own line: drop its wrapper and the break above it.
      if (wrap !== gallery && wrap !== bc && !wrap.textContent.trim() && wrap.querySelectorAll('media-item').length === 1) {
        var prev = wrap.previousSibling;
        while (isBlank(prev) && prev.nodeName !== 'BR') prev = prev.previousSibling;
        if (prev && prev.nodeName === 'BR') prev.remove();
        wrap.remove();
      }
      return m;
    }

    var root = el('ringo-gallery');
    var full = take(LAYOUT.full);
    if (full) root.appendChild(full).classList.add('ringo-gallery-full');
    LAYOUT.rows.forEach(function (r) {
      var row = el('ringo-gallery-row' + (r.flip ? ' ringo-gallery-flip' : ''));
      var big = take(r.big);
      var stack = el('ringo-gallery-stack');
      r.small.forEach(function (h) { var m = take(h); if (m) stack.appendChild(m); });
      if (big) row.appendChild(big).classList.add('ringo-gallery-big');
      row.appendChild(stack);
      root.appendChild(row);
    });
    gallery.parentNode.insertBefore(root, gallery);
    gallery.remove();
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('.page:not(.pinned) bodycopy'), build);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
