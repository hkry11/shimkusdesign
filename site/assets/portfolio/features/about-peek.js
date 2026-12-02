// About: the "That's me!" drawing sits on the photo's bottom border. On desktop it
// straddles the photo's right border (the bubble over the page, where its white outline
// shows in dark mode); on mobile, where the photo is full width, it sits in the corner.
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
    img.style.cssText = 'position:absolute;bottom:0;left:var(--about-peek-left,80%);width:var(--about-peek-width,49%);' +
      'height:auto;z-index:3;pointer-events:none;display:block;';
    root.appendChild(img);
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll(PHOTO), add);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
