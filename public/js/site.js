// VIDEO EDITOR ULTIMATE TOOLKIT - public site behaviour
(function () {
  'use strict';

  var body = document.body;
  var menuBtn = document.getElementById('menuBtn');
  var scrim = document.getElementById('scrim');

  function closeNav() {
    body.classList.remove('nav-open');
  }

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      body.classList.toggle('nav-open');
    });
  }
  if (scrim) scrim.addEventListener('click', closeNav);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeNav();
  });

  // Filter selects apply immediately; the Apply button still works without JS.
  document.querySelectorAll('select[data-autosubmit]').forEach(function (select) {
    select.addEventListener('change', function () {
      var form = select.form;
      if (!form) return;
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.submit();
    });
  });

  // "/" focuses the search field, like every other tool people already use.
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var input = document.querySelector('.topsearch input, .hero-search input');
    if (input) {
      e.preventDefault();
      input.focus();
    }
  });
})();
