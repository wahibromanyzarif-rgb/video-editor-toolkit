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

/* ---------------------------------------------------------------- favorites
   Saved in localStorage under one key, so it works without an account and
   survives a reload. The Favorites page reads the same key and renders the
   saved cards from the data the server embeds. */
(function () {
  var KEY = 'editvault:favorites';

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function write(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function has(slug) {
    return read().indexOf(slug) !== -1;
  }

  function paint(btn) {
    var slug = btn.getAttribute('data-fav');
    var on = has(slug);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('is-saved', on);
    var label = btn.querySelector('.fav-label');
    if (label) label.textContent = on ? 'Saved' : 'Save';
  }

  function paintCount() {
    var n = read().length;
    var el = document.getElementById('fav-count');
    if (el) el.textContent = n ? String(n) : '';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function card(r) {
    var media = r.image
      ? '<img src="' + esc(r.image) + '" alt="' + esc(r.title) + ' preview" loading="lazy">'
      : '<span class="card-glyph"></span>';
    var badges = '<span class="badge badge-' + (r.price === 'paid' ? 'paid' : 'free') + '">' +
      (r.price === 'paid' ? 'PAID' : 'FREE') + '</span>' +
      (r.format ? '<span class="badge badge-fmt">' + esc(r.format) + '</span>' : '');
    return '<article class="card">' +
      '<a class="card-media" href="/resource/' + esc(r.slug) + '" aria-label="' + esc(r.title) + '">' +
        media + '<span class="card-badges">' + badges + '</span></a>' +
      '<div class="card-body">' +
        '<p class="card-cat">' + esc(r.category) + '</p>' +
        '<h3 class="card-title"><a href="/resource/' + esc(r.slug) + '">' + esc(r.title) + '</a></h3>' +
        '<p class="card-summary">' + esc(r.summary) + '</p></div>' +
      '<div class="card-foot">' +
        '<a class="btn btn-primary btn-sm" href="/resource/' + esc(r.slug) + '">View &amp; download</a>' +
        (r.official ? '<a class="btn btn-ghost btn-sm" href="' + esc(r.official) + '" target="_blank" rel="noopener">Official</a>' : '') +
        '<button class="btn btn-ghost btn-sm fav-btn is-saved" type="button" data-fav="' + esc(r.slug) + '" aria-pressed="true"><span class="fav-label">Saved</span></button>' +
      '</div></article>';
  }

  function renderPage() {
    var host = document.getElementById('fav-results');
    var raw = document.getElementById('fav-data');
    if (!host || !raw) return;
    var all;
    try { all = JSON.parse(raw.textContent || '[]'); } catch (e) { all = []; }
    var saved = read();
    var byslug = {};
    all.forEach(function (r) { byslug[r.slug] = r; });
    var items = saved.map(function (s) { return byslug[s]; }).filter(Boolean);
    host.innerHTML = items.map(card).join('');
    var empty = document.getElementById('fav-empty');
    if (empty) empty.hidden = items.length > 0;
  }

  function bind() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.fav-btn');
      if (!btn) return;
      e.preventDefault();
      var slug = btn.getAttribute('data-fav');
      if (!slug) return;
      var list = read();
      var i = list.indexOf(slug);
      if (i === -1) list.push(slug); else list.splice(i, 1);
      write(list);
      document.querySelectorAll('.fav-btn[data-fav="' + slug + '"]').forEach(paint);
      paintCount();
      if (document.getElementById('fav-results')) renderPage();
    });
    document.querySelectorAll('.fav-btn').forEach(paint);
    paintCount();
    renderPage();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
