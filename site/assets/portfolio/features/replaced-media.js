// Videos the owner replaced. Each entry swaps the video and its still (poster)
// inside every captured media item with one of the given hashes, on any page.
(function () {
  var REPLACED = [
    { // Ringo Matsuri logo animation: home thumbnail and Apple Festival page
      hashes: ['Q3252873705422467323175826064963', 'Z3252882179948928505712386213443'],
      video: '/assets/portfolio/features/media/ringo-thumbnail.mp4',
      poster: '/assets/portfolio/features/media/ringo-thumbnail.jpg'
    }
  ];

  REPLACED.forEach(function (r) {
    r.hashes.forEach(function (hash) {
      document.querySelectorAll('media-item[hash="' + hash + '"]').forEach(function (item) {
        var root = item.shadowRoot;
        if (!root) return;
        var img = root.querySelector('img[part*="poster"]');
        if (img) img.src = r.poster;
        var video = root.querySelector('video');
        if (!video) return;
        video.muted = true;
        video.src = r.video;
        video.load();
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      });
    });
  });
})();
