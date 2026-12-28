// Apple Festival (Ringo Matsuri): media the owner added. Each entry is built from a
// captured media item on the page, so the markup and sizing match, and goes in
// above the item with the `before` hash, or below the gallery holding the `after`
// hash. Runs before project-media.js, which gives it the full content width.
(function () {
  if (!/^\/apple-festival-details\/?$/.test(location.pathname)) return;

  var DIR = '/assets/portfolio/features/media/';
  var ADDED = [
    { hash: 'ringo-flyer', before: 'Z2848092526471391635037019670083', model: 'Z2848092526471391635037019670083', // stickers
      src: DIR + 'ringo-flyer.webp', width: 2000, height: 1125, label: 'Front and back of the Apple Festival flyer' },
    { hash: 'ringo-broll', after: 'K2848086087598479218570609002051', model: 'Z3252882179948928505712386213443', // the two photos above "The Solution"; hero video
      src: DIR + 'ringo-broll.mp4', poster: DIR + 'ringo-broll.jpg', width: 1920, height: 1080, label: 'Scenes from the Apple Festival' }
  ];

  function add(bc, a) {
    var anchor = bc.querySelector('media-item[hash="' + (a.before || a.after) + '"]');
    var model = bc.querySelector('media-item[hash="' + a.model + '"]');
    if (!anchor || !model || !model.shadowRoot || bc.querySelector('media-item[hash="' + a.hash + '"]')) return;
    var item = document.createElement('media-item');
    item.className = 'zoomable';
    item.setAttribute('hash', a.hash);
    var ratio = a.height / a.width;
    var t = document.createElement('template');
    t.innerHTML = model.shadowRoot.innerHTML
      .replace(/\( 1 \/ [\d.]+ \)/, '( 1 / ' + ratio + ' )')
      .replace(/--frame-padding, [\d.]+%/, '--frame-padding, ' + ratio * 100 + '%');
    var img = t.content.querySelector('img');
    var video = t.content.querySelector('video');
    [img, video].forEach(function (el) {
      if (!el) return;
      el.setAttribute('width', a.width);
      el.setAttribute('height', a.height);
    });
    img.removeAttribute('srcset');
    img.setAttribute('src', a.poster || a.src);
    img.setAttribute('alt', a.label);
    if (video) {
      // No autoplay: video-pause.js starts it near the screen, so it is not
      // downloaded before that, and never by the hidden copy of the page.
      video.removeAttribute('autoplay');
      video.setAttribute('preload', 'none');
      video.setAttribute('data-play-on-screen', '');
      video.setAttribute('poster', a.poster);
      video.setAttribute('aria-label', a.label);
      video.setAttribute('src', a.src);
    }
    item.attachShadow({ mode: 'open' }).appendChild(document.importNode(t.content, true));
    var v = item.shadowRoot.querySelector('video');
    if (v) v.muted = true;

    // A line of its own and a break, like the captured photos, for the same gap.
    var line = document.createElement('div');
    line.appendChild(item);
    var br = document.createElement('br');
    if (a.after) {
      anchor.closest('gallery-justify').after(br, line);
    } else {
      var host = anchor.parentNode === bc ? anchor : anchor.parentNode;
      host.before(line, br);
    }
  }

  function run() {
    document.querySelectorAll('.page:not(.pinned) bodycopy').forEach(function (bc) {
      ADDED.forEach(function (a) { add(bc, a); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
