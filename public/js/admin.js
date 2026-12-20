// VIDEO EDITOR ULTIMATE TOOLKIT - admin dashboard
(function () {
  'use strict';

  var state = {
    meta: null,
    resourceId: null,
    files: [],
    resPage: 1,
    resQuery: '',
    resStatus: 'all'
  };

  var ICON = {
    edit: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L20 8l-4-4L4 16z"/><path d="m14.5 5.5 4 4"/></svg>',
    trash: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg>'
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var toastTimer = null;
  function toast(message, isError) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.className = 'toast show' + (isError ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 3600);
  }

  async function api(path, options) {
    var opts = options || {};
    var res = await fetch('/api' + path, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'content-type': 'application/json' } : {},
      credentials: 'same-origin',
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    var data = null;
    try { data = await res.json(); } catch (e) { data = { ok: false, error: 'Bad response from server' }; }
    if (res.status === 401) { window.location.reload(); throw new Error('Session expired'); }
    if (!res.ok || data.ok === false) throw new Error(data.error || ('Request failed (' + res.status + ')'));
    return data;
  }

  // ---------------------------------------------------------------- tabs

  function showTab(name) {
    $$('.tab').forEach(function (t) { t.classList.toggle('is-active', t.dataset.tab === name); });
    $$('.tab-panel').forEach(function (p) { p.classList.toggle('is-active', p.dataset.panel === name); });
    if (history.replaceState) history.replaceState(null, '', '#' + name);
    if (name === 'resources') loadResources();
    if (name === 'links') loadLinks();
    if (name === 'messages') loadMessages();
    if (name === 'categories') renderCategories();
    if (name === 'software') renderSoftware();
    if (name === 'overview') loadStats();
    if (name === 'settings') fillSettings();
  }

  $$('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () { showTab(tab.dataset.tab); });
  });

  // ---------------------------------------------------------------- meta

  async function loadMeta() {
    var data = await api('/meta');
    state.meta = data;

    var sectionSelect = $('#fSection');
    var catSection = $('#catSection');
    sectionSelect.innerHTML = '<option value="">Choose a specialty…</option>' +
      data.sections.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
    catSection.innerHTML = '<option value="0">Central asset library</option>' +
      data.sections.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');

    var dl = $('#fmtList');
    if (dl) {
      dl.innerHTML = ['ZIP', 'MP4', 'MOV', 'WAV', 'MP3', 'PNG', 'PSD', 'AEP', 'PRPROJ', 'CUBE', 'MOGRT', 'DRP', 'OTF', 'TTF', 'AI', 'BLEND']
        .concat(data.formats.map(function (f) { return f.format; }))
        .filter(function (v, i, a) { return v && a.indexOf(v) === i; })
        .map(function (f) { return '<option value="' + esc(f) + '">'; }).join('');
    }

    var checks = $('#softwareChecks');
    checks.innerHTML = data.software.map(function (s) {
      return '<label><input type="checkbox" name="software" value="' + s.id + '"> ' + esc(s.name) + '</label>';
    }).join('');

    renderCategorySelect();
  }

  function renderCategorySelect() {
    var sectionId = Number($('#fSection').value) || 0;
    var select = $('#fCategory');
    var current = select.value;
    var groups = [];
    if (sectionId) {
      var section = state.meta.sections.filter(function (s) { return s.id === sectionId; })[0];
      if (section) {
        groups.push({
          label: section.name,
          items: section.categories
        });
      }
    }
    groups.push({ label: 'Central asset library', items: state.meta.library });
    select.innerHTML = '<option value="">Choose a category…</option>' + groups.map(function (g) {
      return '<optgroup label="' + esc(g.label) + '">' + g.items.map(function (c) {
        return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    if (current) select.value = current;
  }

  $('#fSection').addEventListener('change', renderCategorySelect);

  // ---------------------------------------------------------------- stats

  async function loadStats() {
    var data = await api('/meta');
    var s = data.stats;
    var cards = [
      { label: 'Published', value: s.published },
      { label: 'Drafts', value: s.drafts },
      { label: 'Free / freemium', value: s.free },
      { label: 'Paid', value: s.paid },
      { label: 'Download links', value: s.files },
      { label: 'Broken links', value: s.broken, warn: s.broken > 0 },
      { label: 'New messages', value: s.messages },
      { label: 'Categories', value: s.categories }
    ];
    $('#statGrid').innerHTML = cards.map(function (c) {
      return '<div class="stat-card' + (c.warn ? ' warn' : '') + '"><strong>' + c.value + '</strong><span>' + c.label + '</span></div>';
    }).join('');
  }

  // ---------------------------------------------------------------- resources table

  async function loadResources() {
    var params = new URLSearchParams();
    params.set('q', state.resQuery);
    params.set('status', state.resStatus);
    params.set('page', state.resPage);
    params.set('perPage', '20');
    var data = await api('/admin/resources?' + params.toString());
    var tbody = $('#resTable tbody');
    if (!data.items.length) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="muted small" style="padding:18px 0;text-align:center">' +
        (state.resQuery || state.resStatus !== 'all'
          ? 'No resources match this search.'
          : 'No resources yet. Use “Add resource” or bulk import to start filling the library.') +
        '</div></td></tr>';
    } else {
      tbody.innerHTML = data.items.map(function (r) {
        return '<tr data-id="' + r.id + '">' +
          '<td><div class="t-title">' + esc(r.title) + '</div><div class="t-sub">' + esc(r.slug) + '</div></td>' +
          '<td class="col-hide">' + esc(r.section_name || '—') + '</td>' +
          '<td class="col-hide">' + esc(r.category_name || '—') + '</td>' +
          '<td><span class="badge ' + (r.price === 'paid' ? 'badge-paid' : r.price === 'freemium' ? 'badge-freemium' : 'badge-free') + '">' + esc(r.price) + '</span></td>' +
          '<td class="col-hide">' + esc(r.file_format || '—') + '</td>' +
          '<td><span class="pill ' + (r.status === 'published' ? 'pub' : 'draft') + '">' + esc(r.status) + '</span></td>' +
          '<td><div class="row-actions">' +
            '<button class="icon-mini" data-act="edit" title="Edit">' + ICON.edit + '</button>' +
            '<button class="icon-mini danger" data-act="delete" title="Delete">' + ICON.trash + '</button>' +
          '</div></td>' +
        '</tr>';
      }).join('');
    }
    $('#resFoot').innerHTML = '<span>' + data.total + ' resource(s) · page ' + data.page + ' of ' + data.pages + '</span>' +
      '<span>' +
        (data.page > 1 ? '<button class="btn btn-ghost btn-sm" data-page="' + (data.page - 1) + '">← Prev</button>' : '') +
        (data.page < data.pages ? ' <button class="btn btn-ghost btn-sm" data-page="' + (data.page + 1) + '">Next →</button>' : '') +
      '</span>';

    $$('#resFoot [data-page]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.resPage = Number(btn.dataset.page);
        loadResources();
      });
    });

    $$('#resTable [data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.closest('tr').dataset.id);
        if (btn.dataset.act === 'edit') editResource(id);
        if (btn.dataset.act === 'delete') removeResource(id);
      });
    });
  }

  $('#resSearch').addEventListener('input', debounce(function (e) {
    state.resQuery = e.target.value.trim();
    state.resPage = 1;
    loadResources();
  }, 250));
  $('#resStatus').addEventListener('change', function (e) {
    state.resStatus = e.target.value;
    state.resPage = 1;
    loadResources();
  });
  $('#newResBtn').addEventListener('click', function () { resetForm(); showTab('new'); });

  function debounce(fn, ms) {
    var t = null;
    return function (e) {
      clearTimeout(t);
      var ev = e;
      t = setTimeout(function () { fn(ev); }, ms);
    };
  }

  // ---------------------------------------------------------------- form

  function resetForm() {
    state.resourceId = null;
    state.files = [];
    $('#resForm').reset();
    $('#resForm').id = 'resForm';
    $('#formTitle').textContent = 'Add resource';
    $('#formState').textContent = '';
    $('#deleteRes').hidden = true;
    $$('#softwareChecks input').forEach(function (c) { c.checked = false; });
    renderCategorySelect();
    renderFiles();
  }

  function setField(name, value) {
    var el = $('#resForm [name="' + name + '"]');
    if (!el) return;
    if (el.type === 'checkbox') el.checked = Boolean(value);
    else el.value = value == null ? '' : value;
  }

  async function editResource(id) {
    try {
      var data = await api('/admin/resources/' + id);
      var r = data.resource;
      state.resourceId = r.id;
      state.files = data.files.map(function (f) {
        return { id: f.id, label: f.label, provider: f.provider, url: f.url, format: f.format, size: f.size };
      });
      setField('title', r.title);
      setField('slug', r.slug);
      setField('summary', r.summary);
      setField('description', r.description);
      setField('section_id', r.section_id);
      renderCategorySelect();
      setField('category_id', r.category_id);
      setField('kind', r.kind);
      setField('price', r.price);
      setField('price_note', r.price_note);
      setField('premium', Number(r.premium) === 1);
      setField('premium_price', r.premium_price);
      setField('premium_currency', r.premium_currency);
      setField('file_format', r.file_format);
      setField('file_size', r.file_size);
      setField('license_note', r.license_note);
      setField('official_url', r.official_url);
      setField('download_url', r.download_url);
      setField('preview_image_url', r.preview_image_url);
      setField('tags', r.tags);
      setField('status', r.status);
      setField('featured', r.featured);
      var swIds = (r.software || []).map(function (s) { return s.name; });
      $$('#softwareChecks input').forEach(function (c) {
        var label = c.parentNode.textContent.trim();
        c.checked = swIds.indexOf(label) > -1;
      });
      $('#formTitle').textContent = 'Edit resource';
      $('#formState').textContent = 'Editing #' + r.id + ' · ' + r.slug;
      $('#deleteRes').hidden = false;
      renderFiles();
      showTab('new');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast(err.message, true);
    }
  }

  function renderFiles() {
    var wrap = $('#fileEditor');
    if (!state.files.length) {
      wrap.innerHTML = '<p class="muted small">No extra links yet. The primary download URL above is enough for a single-file resource.</p>';
      return;
    }
    wrap.innerHTML = state.files.map(function (f, i) {
      return '<div class="file-edit-row" data-i="' + i + '">' +
        '<input data-k="label" placeholder="Label" value="' + esc(f.label || '') + '">' +
        '<select data-k="provider">' +
          ['direct', 'drive', 'dropbox', 'upload'].map(function (p) {
            return '<option value="' + p + '"' + (f.provider === p ? ' selected' : '') + '>' + p + '</option>';
          }).join('') +
        '</select>' +
        '<input data-k="url" placeholder="https://…" value="' + esc(f.url || '') + '">' +
        '<input data-k="format" placeholder="ZIP" value="' + esc(f.format || '') + '">' +
        '<input data-k="size" placeholder="120 MB" value="' + esc(f.size || '') + '">' +
        '<button type="button" class="icon-mini danger" data-remove="' + i + '">' + ICON.trash + '</button>' +
      '</div>';
    }).join('');

    $$('#fileEditor [data-k]').forEach(function (input) {
      input.addEventListener('input', function () {
        var row = input.closest('.file-edit-row');
        var i = Number(row.dataset.i);
        state.files[i][input.dataset.k] = input.value;
      });
      input.addEventListener('change', function () {
        var row = input.closest('.file-edit-row');
        var i = Number(row.dataset.i);
        state.files[i][input.dataset.k] = input.value;
      });
    });
    $$('#fileEditor [data-remove]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.files.splice(Number(btn.dataset.remove), 1);
        renderFiles();
      });
    });
  }

  $('#addFileRow').addEventListener('click', function () {
    state.files.push({ label: 'Download', provider: 'direct', url: '', format: '', size: '' });
    renderFiles();
  });

  function collectForm() {
    var form = $('#resForm');
    var data = {};
    ['title', 'slug', 'summary', 'description', 'kind', 'price', 'price_note', 'file_format', 'file_size',
      'license_note', 'official_url', 'download_url', 'preview_image_url', 'tags', 'status',
      'premium_price', 'premium_currency'].forEach(function (k) {
      var el = form.querySelector('[name="' + k + '"]');
      data[k] = el ? el.value.trim() : '';
    });
    data.premium = form.querySelector('[name="premium"]').checked ? 1 : 0;
    data.section_id = Number(form.querySelector('[name="section_id"]').value) || null;
    data.category_id = Number(form.querySelector('[name="category_id"]').value) || null;
    data.featured = form.querySelector('[name="featured"]').checked ? 1 : 0;
    data.software = $$('#softwareChecks input:checked').map(function (c) { return Number(c.value); });
    data.files = state.files.filter(function (f) { return f.url && f.url.trim(); });
    return data;
  }

  $('#resForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var payload = collectForm();
    var btn = $('#resForm button[type="submit"]');
    btn.disabled = true;
    try {
      if (state.resourceId) {
        await api('/admin/resources/' + state.resourceId, { method: 'PUT', body: payload });
        toast('Resource updated');
      } else {
        var created = await api('/admin/resources', { method: 'POST', body: payload });
        toast('Resource created');
        state.resourceId = created.id;
      }
      await loadResources();
      resetForm();
      showTab('resources');
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
    }
  });

  $('#resetForm').addEventListener('click', function () {
    resetForm();
    toast('Form cleared');
  });

  async function removeResource(id) {
    if (!confirm('Delete this resource and its download links? This cannot be undone.')) return;
    try {
      await api('/admin/resources/' + id, { method: 'DELETE' });
      toast('Resource deleted');
      if (state.resourceId === id) resetForm();
      loadResources();
    } catch (err) {
      toast(err.message, true);
    }
  }

  $('#deleteRes').addEventListener('click', function () {
    if (state.resourceId) removeResource(state.resourceId);
  });

  // ---------------------------------------------------------------- upload

  var uploadBtn = $('#uploadBtn');
  if (uploadBtn) uploadBtn.addEventListener('click', async function () {
    var input = $('#uploadInput');
    var stateEl = $('#uploadState');
    if (!input.files || !input.files[0]) {
      toast('Choose a file first', true);
      return;
    }
    var file = input.files[0];
    var form = new FormData();
    form.append('file', file);
    stateEl.textContent = 'Uploading ' + file.name + '…';
    try {
      var res = await fetch('/api/admin/upload', { method: 'POST', body: form, credentials: 'same-origin' });
      var data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.error || 'Upload failed');
      var saved = data.files[0];
      var isImage = /^image\//.test(saved.contentType || '');
      if (isImage) {
        $('#resForm [name="preview_image_url"]').value = saved.url;
        stateEl.textContent = 'Preview image set to ' + saved.url;
      } else {
        state.files.push({ label: file.name, provider: 'upload', url: saved.url, format: '', size: saved.size_label });
        renderFiles();
        stateEl.textContent = 'Uploaded · added as a download link (' + saved.size_label + ')';
      }
      toast('Uploaded');
      input.value = '';
    } catch (err) {
      stateEl.textContent = '';
      toast(err.message, true);
    }
  });

  // ---------------------------------------------------------------- categories

  function renderCategories() {
    var wrap = $('#catList');
    var sections = state.meta.sections;
    var html = '';
    sections.forEach(function (s) {
      html += '<p class="field-label" style="margin:14px 0 6px">' + esc(s.name) + '</p>';
      html += s.categories.map(function (c) { return catRow(c, s.name); }).join('');
    });
    html += '<p class="field-label" style="margin:14px 0 6px">Central asset library</p>';
    html += state.meta.library.map(function (c) { return catRow(c, 'Library'); }).join('');
    wrap.innerHTML = html;

    $$('#catList [data-del]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Delete this category? It must be empty.')) return;
        try {
          await api('/admin/categories/' + btn.dataset.del, { method: 'DELETE' });
          toast('Category deleted');
          await loadMeta();
          renderCategories();
        } catch (err) { toast(err.message, true); }
      });
    });
    $$('#catList [data-rename]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.dataset.rename;
        var current = btn.closest('.cat-admin-row').querySelector('.name').textContent;
        var name = prompt('New name', current);
        if (!name || name === current) return;
        try {
          await api('/admin/categories/' + id, { method: 'PUT', body: { name: name } });
          toast('Renamed');
          await loadMeta();
          renderCategories();
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  function catRow(c, group) {
    return '<div class="cat-admin-row">' +
      '<span class="name">' + esc(c.name) + '</span>' +
      '<span class="grp">' + esc(group) + '</span>' +
      '<span class="count">' + c.resource_count + ' items</span>' +
      '<button class="icon-mini" data-rename="' + c.id + '" title="Rename">' + ICON.edit + '</button>' +
      '<button class="icon-mini danger" data-del="' + c.id + '" title="Delete">' + ICON.trash + '</button>' +
    '</div>';
  }

  // Orders tab: mark an order paid or refunded by hand (no refund API is documented).
  document.addEventListener('click', async function (e) {
    var btn = e.target.closest ? e.target.closest('[data-order-status]') : null;
    if (!btn) return;
    e.preventDefault();
    var id = btn.getAttribute('data-order-id');
    var next = btn.getAttribute('data-order-status');
    if (!confirm('Mark order #' + id + ' as ' + next + '?')) return;
    try {
      await api('/admin/orders/' + id, { method: 'POST', body: { status: next } });
      toast('Order updated');
      setTimeout(function () { location.reload(); }, 400);
    } catch (err) { toast(err.message, true); }
  });

  $('#catForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var form = e.target;
    try {
      await api('/admin/categories', {
        method: 'POST',
        body: { name: form.name.value.trim(), section_id: Number(form.section_id.value) || null }
      });
      form.name.value = '';
      toast('Category added');
      await loadMeta();
      renderCategories();
    } catch (err) { toast(err.message, true); }
  });

  // ---------------------------------------------------------------- software

  function renderSoftware() {
    var wrap = $('#swList');
    wrap.innerHTML = state.meta.software.map(function (s) {
      return '<div class="cat-admin-row"><span class="name">' + esc(s.name) + '</span>' +
        '<span class="count">' + s.resource_count + ' resources</span>' +
        '<button class="icon-mini danger" data-swdel="' + s.id + '" title="Remove">' + ICON.trash + '</button></div>';
    }).join('');
    $$('#swList [data-swdel]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Remove this software from the filter list?')) return;
        try {
          await api('/admin/software/' + btn.dataset.swdel, { method: 'DELETE' });
          await loadMeta();
          renderSoftware();
          toast('Removed');
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  $('#swForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var form = e.target;
    try {
      await api('/admin/software', { method: 'POST', body: { name: form.name.value.trim() } });
      form.name.value = '';
      await loadMeta();
      renderSoftware();
      toast('Added');
    } catch (err) { toast(err.message, true); }
  });

  // ---------------------------------------------------------------- links

  async function loadLinks() {
    var data = await api('/admin/links');
    var tbody = $('#linkTable tbody');
    if (!data.links.length) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="muted small" style="padding:18px 0;text-align:center">No download links yet. Add a resource with a link and it shows up here for checking.</div></td></tr>';
      return;
    }
    tbody.innerHTML = data.links.map(function (l) {
      var status = l.check_status === 'ok' ? '<span class="pill ok">OK ' + (l.check_code || '') + '</span>'
        : l.check_status === 'broken' ? '<span class="pill bad">Broken ' + (l.check_code || '') + '</span>'
        : l.check_status === 'blocked' ? '<span class="pill draft">Reachable · blocks bots ' + (l.check_code || '') + '</span>'
        : '<span class="pill">Not checked</span>';
      return '<tr data-id="' + l.id + '">' +
        '<td><div class="t-title">' + esc(l.resource_title) + '</div></td>' +
        '<td>' + esc(l.provider) + '</td>' +
        '<td><div class="t-sub" style="max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(l.url) + '</div></td>' +
        '<td>' + status + '</td>' +
        '<td class="col-hide">' + (l.checked_at ? new Date(l.checked_at).toLocaleString('en-GB') : '—') + '</td>' +
        '<td><button class="btn btn-ghost btn-sm" data-check="' + l.id + '">Check</button></td>' +
      '</tr>';
    }).join('');
    $$('#linkTable [data-check]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        btn.disabled = true;
        btn.textContent = 'Checking…';
        try {
          var result = await api('/admin/check-link/' + btn.dataset.check, { method: 'POST' });
          toast(result.status === 'ok' ? 'Link is alive (' + result.code + ')'
            : result.status === 'blocked' ? 'Page is there but blocks automated checks (' + result.code + ')'
            : 'Link failed (' + (result.code || 'no response') + ')', result.status === 'broken');
          loadLinks();
        } catch (err) {
          toast(err.message, true);
          btn.disabled = false;
          btn.textContent = 'Check';
        }
      });
    });
  }

  $('#checkAllLinks').addEventListener('click', async function () {
    var btn = $('#checkAllLinks');
    btn.disabled = true;
    btn.textContent = 'Checking…';
    try {
      var summary = await api('/admin/check-links', { method: 'POST' });
      toast('Checked ' + summary.total + ' links · ' + summary.ok + ' ok · ' + summary.broken + ' broken' + (summary.blocked ? ' · ' + summary.blocked + ' bot-blocked' : ''), summary.broken > 0);
      loadLinks();
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.innerHTML = 'Check all links';
    }
  });

  // ---------------------------------------------------------------- messages

  async function loadMessages() {
    var data = await api('/admin/messages');
    var wrap = $('#msgList');
    if (!data.messages.length) {
      wrap.innerHTML = '<p class="muted small">No messages yet. Submissions from the About &amp; Contact form land here.</p>';
      return;
    }
    wrap.innerHTML = data.messages.map(function (m) {
      return '<div class="msg-card">' +
        '<div class="msg-head"><strong>' + esc(m.name || 'Anonymous') + '</strong>' +
        (m.email ? '<span class="muted small">' + esc(m.email) + '</span>' : '') +
        '<span class="pill ' + (m.status === 'new' ? 'draft' : '') + '">' + esc(m.status) + '</span>' +
        '<span class="msg-meta">' + new Date(m.created_at).toLocaleString('en-GB') + '</span></div>' +
        '<div class="msg-body"><strong>' + esc(m.subject || '') + '</strong><br>' + esc(m.body) + '</div>' +
        '<div class="row-actions" style="display:flex;gap:6px;margin-top:10px;justify-content:flex-end">' +
          '<button class="btn btn-ghost btn-sm" data-mstatus="read" data-mid="' + m.id + '">Mark read</button>' +
          '<button class="btn btn-ghost btn-sm" data-mstatus="archived" data-mid="' + m.id + '">Archive</button>' +
          '<button class="btn btn-danger btn-sm" data-mdel="' + m.id + '">Delete</button>' +
        '</div>' +
      '</div>';
    }).join('');

    $$('#msgList [data-mstatus]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        try {
          await api('/admin/messages/' + btn.dataset.mid + '/' + btn.dataset.mstatus, { method: 'POST' });
          loadMessages();
        } catch (err) { toast(err.message, true); }
      });
    });
    $$('#msgList [data-mdel]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Delete this message?')) return;
        try {
          await api('/admin/messages/' + btn.dataset.mdel, { method: 'DELETE' });
          loadMessages();
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  // ---------------------------------------------------------------- import / export

  $('#downloadTemplate').addEventListener('click', function () {
    var header = ['title', 'summary', 'description', 'section', 'category', 'price', 'price_note', 'kind',
      'file_format', 'file_size', 'software', 'tags', 'official_url', 'download_url', 'preview_image_url', 'license_note', 'status'];
    var sample = ['Example pack name', 'One line shown on the card', 'Longer description', 'cinematic', 'Cinematic LUTs',
      'free', '', 'file', 'CUBE', '12 MB', 'DaVinci Resolve;Premiere Pro', 'lut,film', 'https://example.com', 'https://example.com/file.cube', '', 'Free for personal use', 'published'];
    var csv = header.join(',') + '\n' + sample.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',') + '\n';
    download('vet-import-template.csv', csv, 'text/csv');
  });

  function download(name, content, type) {
    var blob = new Blob([content], { type: type || 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  $('#importFile').addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      $('#importText').value = String(reader.result || '');
      toast('Loaded ' + file.name + ' — review it, then press Import');
    };
    reader.readAsText(file);
  });

  $('#runImport').addEventListener('click', async function () {
    var text = $('#importText').value.trim();
    var report = $('#importReport');
    if (!text) { toast('Paste rows or choose a file first', true); return; }
    var payload = null;
    if (text[0] === '[' || text[0] === '{') {
      try {
        var parsed = JSON.parse(text);
        payload = { rows: Array.isArray(parsed) ? parsed : [parsed] };
      } catch (err) {
        toast('That JSON does not parse: ' + err.message, true);
        return;
      }
    } else {
      payload = { format: 'csv', text: text };
    }
    try {
      var result = await api('/admin/import', { method: 'POST', body: payload });
      report.innerHTML = '<strong>' + result.created + ' created</strong>, ' + result.failed + ' failed.' +
        (result.errors.length ? '<br>' + result.errors.slice(0, 12).map(esc).join('<br>') : '');
      toast(result.created + ' resources imported', result.failed > 0);
      loadStats();
    } catch (err) {
      toast(err.message, true);
    }
  });

  $('#exportBtn').addEventListener('click', async function () {
    try {
      var data = await api('/admin/export');
      download('vet-export-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(data, null, 2));
      toast('Export downloaded');
    } catch (err) { toast(err.message, true); }
  });

  // ---------------------------------------------------------------- settings

  function fillSettings() {
    if (!state.meta) return;
    var s = state.meta.settings || {};
    $('#settingsForm [name="site_name"]').value = s.site_name || '';
    $('#settingsForm [name="site_tagline"]').value = s.site_tagline || '';
    $('#settingsForm [name="contact_email"]').value = s.contact_email || '';
    var pay = $('#paymentsForm');
    if (pay) {
      pay.querySelector('[name="subscription_enabled"]').checked = String(s.subscription_enabled) === '1';
      pay.querySelector('[name="subscription_price"]').value = s.subscription_price || '';
      pay.querySelector('[name="subscription_currency"]').value = s.subscription_currency || 'EGP';
      pay.querySelector('[name="subscription_days"]').value = s.subscription_days || '30';
    }
  }

  $('#settingsForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var form = e.target;
    try {
      await api('/admin/settings', {
        method: 'PUT',
        body: {
          site_name: form.site_name.value.trim(),
          site_tagline: form.site_tagline.value.trim(),
          contact_email: form.contact_email.value.trim()
        }
      });
      toast('Settings saved');
      state.meta = await api('/meta');
    } catch (err) { toast(err.message, true); }
  });

  var paymentsForm = $('#paymentsForm');
  if (paymentsForm) paymentsForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    var form = e.target;
    try {
      await api('/admin/payments', {
        method: 'PUT',
        body: {
          subscription_enabled: form.subscription_enabled.checked ? 1 : 0,
          subscription_price: form.subscription_price.value.trim(),
          subscription_currency: form.subscription_currency.value.trim(),
          subscription_days: form.subscription_days.value.trim()
        }
      });
      toast('Payment settings saved');
      state.meta = await api('/meta');
    } catch (err) { toast(err.message, true); }
  });

  $('#passwordForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var form = e.target;
    try {
      await api('/admin/password', { method: 'POST', body: { current: form.current.value, next: form.next.value } });
      form.reset();
      toast('Password updated');
    } catch (err) { toast(err.message, true); }
  });

  $('#logoutBtn').addEventListener('click', async function () {
    try {
      await api('/logout', { method: 'POST' });
    } catch (err) { /* ignore */ }
    window.location.href = '/admin';
  });

  // ---------------------------------------------------------------- boot

  (async function boot() {
    try {
      await loadMeta();
      await loadStats();
      var hash = (location.hash || '#overview').replace('#', '');
      showTab(['overview', 'resources', 'new', 'categories', 'software', 'links', 'messages', 'data', 'settings'].indexOf(hash) > -1 ? hash : 'overview');
      if (hash === 'resources') loadResources();
    } catch (err) {
      toast(err.message, true);
    }
  })();
})();
