// About: the "That's me!" drawing. On desktop the bottom tip of its torso line sits on
// the photo's bottom-right corner pixel (the GIF's bottom row is that tip, 24.939% of
// its width from the left; see tools/gif-outline.cjs), so the drawing straddles the
// photo's right border with the bubble over the page, where its white outline shows in
// dark mode. On mobile the photo is full width, so it sits inside the corner.
// It lives in the photo's shadow root, so it scales and moves with the photo; sizes are
// in about-peek.css.
(function () {
  if (!/^\/about\/?$/.test(location.pathname)) return;
  var PHOTO = 'media-item[hash^="F2571078205893634741301579843139"]';
  var SRC = '/assets/portfolio/features/about-peek.gif';

  function add(m) {
    var root = m.shadowRoot;
    if (!root || root.querySelector('.about-peek')) return;
    var img = document.createElement('img');
    img.className = 'about-peek';
    img.src = SRC;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.setAttribute('width', '409');
    img.setAttribute('height', '423');
    m.classList.add('about-photo');
    img.style.cssText = 'position:absolute;bottom:0;left:var(--about-peek-left,calc(100% - var(--about-peek-width,49%) * 0.24939));width:var(--about-peek-width,49%);' +
      'height:auto;z-index:3;pointer-events:none;display:block;';
    root.appendChild(img);
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll(PHOTO), add);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
