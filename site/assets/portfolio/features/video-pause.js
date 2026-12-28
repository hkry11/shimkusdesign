// Videos play only while on screen. Each page carries a desktop and a mobile copy of
// its media, so half the videos are hidden at any size and would otherwise keep
// decoding in the background, which makes scrolling choppy on slower machines.
(function () {
  if (!window.IntersectionObserver) return;

  var seen = new WeakSet();
  var inView = new WeakMap();
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      inView.set(v, e.isIntersecting);
      if (e.isIntersecting) {
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      } else if (!v.paused) {
        v.pause();
      }
    });
  }, { rootMargin: '200px 0px' });

  // Autoplay can start a video after it was found to be out of view.
  function hold() {
    if (inView.get(this) === false) this.pause();
  }

  function watch() {
    document.querySelectorAll('media-item').forEach(function (m) {
      var v = m.shadowRoot && m.shadowRoot.querySelector('video[autoplay], video[data-play-on-screen]');
      if (v && !seen.has(v)) { seen.add(v); v.addEventListener('playing', hold); io.observe(v); }
    });
  }

  watch();
  window.addEventListener('load', watch);
})();
