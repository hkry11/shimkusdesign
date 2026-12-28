// Marks body copy (paragraphs and descriptions, not titles, labels or project
// info) so body-copy.css can set it a little greyer than the titles.
(function () {
  function mark(el) { el.classList.add('body-copy'); }

  function run() {
    document.querySelectorAll('.page:not(.pinned) bodycopy').forEach(function (bc) {
      // Project pages, and the About text and job list.
      bc.querySelectorAll('.project-paragraph, .moment-pillar-text, .moment-flow-text .project-text:not(h1), ' +
        '.moment-persona-first, .moment-persona-first ~ column-unit:last-child, .about-text, .about-experience').forEach(mark);
      // Home descriptions and the Playground introduction.
      if (document.documentElement.classList.contains('project-page')) return;
      bc.querySelectorAll('column-unit span.sssss').forEach(function (s) {
        if (s.textContent.trim().length <= 40) return;
        mark(s);
        // The Playground introduction sits beside its label, like project paragraphs.
        var unit = s.closest('column-unit');
        var label = unit.previousElementSibling;
        if (label && label.querySelector('span.sssss') && !label.querySelector('media-item')) unit.classList.add('body-copy-beside');
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
