// Home page: adds a "See Project Details" overlay inside each linked project
// media item. The overlay sits inside the item's own link, so clicking the
// image or the text opens the project page. Hovering the label itself fades in an
// underline under its words.
(function () {
  if (!document.body.classList.contains('home')) return;

  var CSS =
    '.portfolio-hover{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;' +
    'opacity:0;pointer-events:none;transition:opacity .25s ease,backdrop-filter .25s ease,-webkit-backdrop-filter .25s ease;' +
    '-webkit-backdrop-filter:blur(0) brightness(1);backdrop-filter:blur(0) brightness(1);}' +
    '.portfolio-hover span{color:#fff;font-family:"Marist Variable",Georgia,serif;font-weight:400;' +
    'font-size:var(--project-hover-size,20px);line-height:1.2;letter-spacing:0;pointer-events:auto;}' +
    '.portfolio-hover u{text-decoration:underline;text-decoration-thickness:.05em;text-underline-offset:.15em;' +
    'text-decoration-color:transparent;transition:text-decoration-color .25s ease;}' +
    '.portfolio-hover span:hover u{text-decoration-color:currentColor;}' +
    '@media (hover:hover){a:hover .portfolio-hover,a:focus-visible .portfolio-hover{opacity:1;' +
    '-webkit-backdrop-filter:blur(var(--project-hover-blur,10.08px)) brightness(.9);' +
    'backdrop-filter:blur(var(--project-hover-blur,10.08px)) brightness(.9);}}';

  function enhance(item) {
    var root = item.shadowRoot;
    if (!root || root.querySelector('.portfolio-hover')) return;
    var link = root.querySelector('a[href]');
    if (!link) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    root.appendChild(style);
    if (getComputedStyle(link).position === 'static') link.style.position = 'relative';
    var overlay = document.createElement('div');
    overlay.className = 'portfolio-hover';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<span><u>See Project Details</u> ↗</span>';
    link.appendChild(overlay);
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('media-item.linked[href]'), enhance);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
