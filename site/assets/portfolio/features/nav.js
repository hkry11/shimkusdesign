// Nav bar: Work before About on mobile (as on desktop), and no empty lines after
// the desktop Work link, which pushed the links off center.
(function () {
  function units(page) {
    var set = page && page.querySelector('column-set');
    return set ? Array.prototype.filter.call(set.children, function (c) { return c.nodeName === 'COLUMN-UNIT'; }) : [];
  }
  function linkText(unit) {
    var a = unit.querySelector('a');
    return a ? a.textContent.trim() : '';
  }

  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('[id="R2465521769"]'), function (page) {
      var u = units(page);
      var about = u.filter(function (x) { return linkText(x) === 'About'; })[0];
      var work = u.filter(function (x) { return linkText(x) === 'Work'; })[0];
      if (!about || !work || u.indexOf(work) < u.indexOf(about)) return;
      var aboutNodes = Array.prototype.slice.call(about.childNodes);
      var workNodes = Array.prototype.slice.call(work.childNodes);
      workNodes.forEach(function (n) { about.appendChild(n); });
      aboutNodes.forEach(function (n) { work.appendChild(n); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[id="U2953754916"] column-unit'), function (unit) {
      while (unit.lastChild && (unit.lastChild.nodeName === 'BR' ||
        (unit.lastChild.nodeType === 3 && !unit.lastChild.textContent.trim()))) {
        unit.lastChild.remove();
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
