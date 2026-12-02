// Nav bar: Work before About on mobile (as on desktop), a Playground link on mobile
// (Cargo's mobile nav has none), "Madison Shimkus" linking home on mobile, and no empty lines after the desktop Work link,
// which pushed the links off center.
(function () {
  function units(page) {
    var set = page && page.querySelector('column-set');
    return set ? Array.prototype.filter.call(set.children, function (c) { return c.nodeName === 'COLUMN-UNIT'; }) : [];
  }
  function linkText(unit) {
    var a = unit.querySelector('a');
    return a ? a.textContent.trim() : '';
  }

  // Mobile row on 12 columns: name 4, Work 2, About 2, Playground 3, and the last
  // column left free for the theme button.
  function addPlayground(page) {
    var set = page.querySelector('column-set');
    var u = units(page);
    if (!set || u.length !== 3 || page.querySelector('a[href="/playground/"]')) return;
    var unit = document.createElement('column-unit');
    unit.setAttribute('slot', '3');
    var a = document.createElement('a');
    a.href = '/playground/';
    a.setAttribute('rel', 'history');
    a.textContent = 'Playground';
    unit.appendChild(a);
    set.appendChild(unit);
    [4, 2, 2, 3].forEach(function (span, i) { (i < 3 ? u[i] : unit).setAttribute('span', String(span)); });
    if (set.shadowRoot && !set.shadowRoot.querySelector('slot[name="3"]')) {
      var slot = document.createElement('slot');
      slot.name = '3';
      set.shadowRoot.appendChild(slot);
    }
  }

  // "Madison Shimkus" links home on mobile too, like Work (it already does on desktop).
  function linkName(page) {
    var unit = units(page).filter(function (x) { return /Madison Shimkus/.test(x.textContent) && !x.querySelector('a'); })[0];
    if (!unit) return;
    var a = document.createElement('a');
    a.href = '/';
    a.setAttribute('rel', 'home-page');
    a.style.color = 'inherit';
    while (unit.firstChild) a.appendChild(unit.firstChild);
    unit.appendChild(a);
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
    Array.prototype.forEach.call(document.querySelectorAll('[id="R2465521769"]'), addPlayground);
    Array.prototype.forEach.call(document.querySelectorAll('[id="R2465521769"]'), linkName);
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
