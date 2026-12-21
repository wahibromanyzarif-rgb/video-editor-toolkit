'use strict';

const db = require('./db');

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ICONS = {
  reels: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3 8.5h18M8.5 3l3 5.5M15.5 3l3 5.5"/><path d="M11 12.2v4.6l4-2.3z"/>',
  commercial: '<path d="M3 9.5 20 4v16L3 14.5z"/><path d="M7.5 11.6V17a3 3 0 0 0 3 3h1"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.4 9.3v5.4l4.6-2.7z"/>',
  cinematic: '<path d="M3 5.5h18v13H3z"/><path d="M3 9h18M3 15h18M8 5.5v13M16 5.5v13"/>',
  ai: '<rect x="7" y="7" width="10" height="10" rx="2.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  library: '<path d="M4 4.5h4v15H4zM10 4.5h4v15h-4z"/><path d="M16.2 5.6l3.4 1.2-4 13.4-3.4-1.2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  download: '<path d="M12 3v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 19.5h16"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 10.5 13.5"/><path d="M18 14.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7.5A1.5 1.5 0 0 1 5 6h4.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="m14.5 5.5 4 4"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  link: '<path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 1 0-5.7-5.7L11.5 6"/><path d="M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 1 0 5.7 5.7l1.3-1.3"/>',
  upload: '<path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  alert: '<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.2v.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.2"/>',
  message: '<path d="M4 5.5h16v11H9l-5 4z"/>',
  folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2.5h9A1.5 1.5 0 0 1 21 10v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/>',
  file: '<path d="M6 3.5h7.5L19 9v11.5H6z"/><path d="M13.5 3.5V9H19"/>',
  arrow: '<path d="M4 12h15"/><path d="m13.5 6 5.5 6-5.5 6"/>',
  filter: '<path d="M3.5 5.5h17l-6.5 7.5v6l-4 2v-8z"/>',
  star: '<path d="m12 3.8 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  shield: '<path d="M12 3.5 5 6.3v6c0 4.2 3 7.1 7 8.2 4-1.1 7-4 7-8.2v-6z"/><path d="m8.8 12 2.3 2.3 4.2-4.4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 14.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1h.2a2 2 0 1 1 0 4H21a1.6 1.6 0 0 0-1.5 1z"/>',
  logout: '<path d="M9.5 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h3.5"/><path d="M14 8l4 4-4 4M18 12H9"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4h-4"/>',
  import: '<path d="M12 15V3"/><path d="m7.5 7.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.2 2"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10.2 8.8v6.4l5-3.2z"/>',
  sparkle: '<path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9z"/>',
  tag: '<path d="M4 11.5V5h6.5L20 14.5 14.5 20z"/><circle cx="8" cy="8" r="1.2"/>'
};

function icon(name, cls = '') {
  const body = ICONS[name] || ICONS.file;
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function qs(params = {}) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || v === 'all') continue;
    search.set(k, v);
  }
  const s = search.toString();
  return s ? `?${s}` : '';
}

function priceLabel(price) {
  if (price === 'paid') return 'Paid';
  if (price === 'freemium') return 'Freemium';
  return 'Free';
}

function priceClass(price) {
  if (price === 'paid') return 'badge-paid';
  if (price === 'freemium') return 'badge-freemium';
  return 'badge-free';
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function navModel() {
  const sections = await db.sections();
  const stats = await db.stats();
  return { sections, stats };
}

function sidebar({ active = '', stats, sections, siteName = 'VIDEO EDITOR ULTIMATE TOOLKIT' }) {
  // The wordmark follows the site name in Settings: first word big, the rest small.
  const brandWords = String(siteName).trim().split(/\s+/);
  const brandFirst = brandWords[0] || 'EditVault';
  const brandRest = brandWords.slice(1).join(' ');
  const navSection = (s) => `
    <a class="nav-item ${active === 'section:' + s.slug ? 'is-active' : ''}" href="/sections/${s.slug}">
      <span class="nav-ic">${icon(s.icon)}</span>
      <span class="nav-label">${esc(s.short_name || s.name)}</span>
      <span class="nav-count">${s.resource_count || ''}</span>
    </a>`;

  return `
  <aside class="sidebar" id="sidebar">
    <a class="brand" href="/">
      <span class="brand-mark">${icon('play')}</span>
      <span class="brand-text">
        <strong>${esc(brandFirst)}</strong>
        ${brandRest ? `<small>${esc(brandRest)}</small>` : ''}
      </span>
    </a>

    <nav class="nav">
      <p class="nav-heading">Specialties</p>
      ${sections.map(navSection).join('')}

      <p class="nav-heading">Library</p>
      <a class="nav-item ${active === 'all' ? 'is-active' : ''}" href="/resources">
        <span class="nav-ic">${icon('grid')}</span><span class="nav-label">All Resources</span>
        <span class="nav-count">${stats.published || ''}</span>
      </a>
      <a class="nav-item ${active === 'free' ? 'is-active' : ''}" href="/free">
        <span class="nav-ic">${icon('star')}</span><span class="nav-label">Free Resources</span>
        <span class="nav-count">${stats.free || ''}</span>
      </a>
      <a class="nav-item ${active === 'premium' ? 'is-active' : ''}" href="/premium">
        <span class="nav-ic">${icon('shield')}</span><span class="nav-label">Premium Resources</span>
        <span class="nav-count">${stats.paid || ''}</span>
      </a>

      <p class="nav-heading">Site</p>
      <a class="nav-item ${active === 'favorites' ? 'is-active' : ''}" href="/favorites">
        <span class="nav-ic">${icon('star')}</span><span class="nav-label">Favorites</span>
        <span class="nav-count" id="fav-count"></span>
      </a>
      <a class="nav-item ${active === 'about' ? 'is-active' : ''}" href="/about">
        <span class="nav-ic">${icon('info')}</span><span class="nav-label">About &amp; Contact</span>
      </a>
      <a class="nav-item ${active === 'admin' ? 'is-active' : ''}" href="/admin">
        <span class="nav-ic">${icon('settings')}</span><span class="nav-label">Admin Dashboard</span>
      </a>
    </nav>

    <div class="sidebar-foot">
      <div class="sidebar-note">
        <span class="dot"></span>
        <span>${stats.published} resources live · ${sections.length} specialties</span>
      </div>
    </div>
  </aside>`;
}

async function layout({ title, description = '', active = '', body = '', bodyClass = '', admin = false, noSearch = false }) {
  const { sections, stats } = await navModel();
  const siteName = await db.setting('site_name', 'EditVault');
  const tagline = await db.setting('site_tagline', '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title ? title + ' · ' + siteName : siteName)}</title>
<meta name="description" content="${esc(description || tagline)}">
<meta name="theme-color" content="#07070B">
<link rel="icon" href="/public/img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/public/css/app.css">
</head>
<body class="${bodyClass}">
<div class="app ${admin ? 'app-admin' : ''}">
  ${sidebar({ active, stats, sections, siteName })}
  <div class="main">
    <header class="topbar">
      <button class="icon-btn menu-btn" id="menuBtn" aria-label="Open navigation">${icon('menu')}</button>
      ${noSearch ? '' : `
      <form class="topsearch" action="/search" method="get" role="search">
        ${icon('search', 'topsearch-ic')}
        <input type="search" name="q" placeholder="Search tools, templates, LUTs, SFX…" aria-label="Search resources" value="">
        <kbd>/</kbd>
      </form>`}
      <div class="topbar-actions">
        <a class="btn btn-ghost btn-sm hide-sm" href="/about">About</a>
        <a class="btn btn-ghost btn-sm" href="/admin" aria-label="Admin dashboard">${icon('lock')} <span class="btn-label">Admin</span></a>
      </div>
    </header>
    ${body}
    <footer class="footer">
      <div class="footer-inner">
        <div>
          <strong>${esc(siteName)}</strong>
          <p class="muted small">${esc(tagline)}</p>
        </div>
        <div class="footer-links">
          <a href="/resources">All resources</a>
          <a href="/free">Free</a>
          <a href="/premium">Premium</a>
          <a href="/about">About &amp; contact</a>
          <a href="/admin">Admin</a>
        </div>
      </div>
      <p class="muted small footer-note">All resources link to their official source. Paid files are never redistributed here — you always download from the creator or vendor.</p>
    </footer>
  </div>
</div>
<div class="scrim" id="scrim"></div>
<script src="/public/js/site.js" defer></script>
</body>
</html>`;
}

function priceBadge(price) {
  return `<span class="badge ${priceClass(price)}">${priceLabel(price)}</span>`;
}

function resourceCard(r) {
  const media = r.preview_image_url
    ? `<img src="${esc(r.preview_image_url)}" alt="${esc(r.title)} preview" loading="lazy">`
    : `<span class="card-glyph">${icon(r.section_slug === 'ai' ? 'ai' : r.section_slug === 'cinematic' ? 'cinematic' : r.section_slug === 'commercial' ? 'commercial' : r.section_slug === 'youtube' ? 'youtube' : 'reels')}</span>`;
  const sw = (r.software || []).slice(0, 2).map((s) => `<span class="chip">${esc(s.name)}</span>`).join('');
  const href = `/resource/${r.slug}`;
  return `
  <article class="card">
    <a class="card-media" href="${href}" aria-label="${esc(r.title)}">
      ${media}
      <span class="card-badges">${priceBadge(r.price)}${r.file_format ? `<span class="badge badge-fmt">${esc(r.file_format)}</span>` : ''}</span>
    </a>
    <div class="card-body">
      <p class="card-cat">${esc(r.category_name || r.section_name || 'Resource')}</p>
      <h3 class="card-title"><a href="${href}">${esc(r.title)}</a></h3>
      <p class="card-summary">${esc(r.summary || '')}</p>
      <div class="chips">${sw}</div>
    </div>
    <div class="card-foot">
      <a class="btn btn-primary btn-sm" href="${href}">${icon('download')} View &amp; download</a>
      ${r.official_url ? `<a class="btn btn-ghost btn-sm" href="${esc(r.official_url)}" target="_blank" rel="noopener">${icon('external')} Official</a>` : ''}
      <button class="btn btn-ghost btn-sm fav-btn" type="button" data-fav="${esc(r.slug)}" aria-pressed="false" aria-label="Save ${esc(r.title)} to favorites">${icon('star')} <span class="fav-label">Save</span></button>
    </div>
  </article>`;
}

function emptyState({ title, text, cta, ctaHref = '/admin', ctaLabel = 'Open admin dashboard', iconName = 'folder' }) {
  return `
  <div class="empty">
    <div class="empty-art">
      <span class="empty-ring"></span>
      <span class="empty-ic">${icon(iconName)}</span>
    </div>
    <h3>${esc(title)}</h3>
    <p>${text}</p>
    ${cta === false ? '' : `<a class="btn btn-ghost" href="${ctaHref}">${icon('plus')} ${esc(ctaLabel)}</a>`}
  </div>`;
}

function filterBar({ action, params = {}, sections = [], cats = [], software = [], formatList = [], showSection = true, showPrice = true }) {
  const sel = (name, label, options, current, allLabel) => `
    <label class="field field-inline">
      <span>${label}</span>
      <select name="${name}" data-autosubmit>
        <option value="">${allLabel}</option>
        ${options.map((o) => `<option value="${esc(o.value)}" ${String(current) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
      </select>
    </label>`;

  const sectionOpts = sections.map((s) => ({ value: s.slug, label: s.short_name || s.name }));
  const catOpts = cats.map((c) => ({ value: c.slug, label: c.name }));
  const swOpts = software.map((s) => ({ value: s.slug, label: s.name }));
  const fmtOpts = formatList.map((f) => ({ value: f.format, label: f.format }));

  return `
  <form class="filterbar" action="${action}" method="get">
    <div class="filterbar-search">
      ${icon('search')}
      <input type="search" name="q" value="${esc(params.q || '')}" placeholder="Search by name, tag or software…" aria-label="Search">
    </div>
    ${showSection ? sel('section', 'Specialty', sectionOpts, params.section, 'All specialties') : ''}
    ${sel('category', 'Category', catOpts, params.category, 'All categories')}
    ${sel('software', 'Software', swOpts, params.software, 'Any software')}
    ${sel('format', 'Format', fmtOpts, params.format, 'Any format')}
    ${showPrice ? sel('price', 'Price', [
      { value: 'free', label: 'Free' },
      { value: 'paid', label: 'Paid' },
      { value: 'freemium', label: 'Freemium' }
    ], params.price, 'Free & paid') : ''}
    ${sel('sort', 'Sort', [
      { value: 'newest', label: 'Newest first' },
      { value: 'downloads', label: 'Most downloaded' },
      { value: 'az', label: 'A → Z' },
      { value: 'za', label: 'Z → A' }
    ], params.sort || 'newest', 'Newest first')}
    <button class="btn btn-primary btn-sm" type="submit">${icon('filter')} Apply</button>
    <a class="btn btn-ghost btn-sm" href="${action}">Reset</a>
  </form>`;
}

function pagination({ page, pages, base, params = {} }) {
  if (pages <= 1) return '';
  const link = (p, label, disabled) => {
    const q = qs({ ...params, page: p });
    return disabled
      ? `<span class="page-btn is-disabled">${label}</span>`
      : `<a class="page-btn" href="${base}${q}">${label}</a>`;
  };
  return `<nav class="pagination">
    ${link(page - 1, '← Prev', page <= 1)}
    <span class="page-status">Page ${page} of ${pages}</span>
    ${link(page + 1, 'Next →', page >= pages)}
  </nav>`;
}

function crumbs(items) {
  return `<nav class="crumbs">${items
    .map((it, i) =>
      it.href
        ? `<a href="${it.href}">${esc(it.label)}</a>${i < items.length - 1 ? '<span>/</span>' : ''}`
        : `<span class="current">${esc(it.label)}</span>`
    )
    .join('')}</nav>`;
}

module.exports = {
  esc,
  icon,
  qs,
  layout,
  resourceCard,
  emptyState,
  filterBar,
  pagination,
  crumbs,
  priceBadge,
  priceLabel,
  formatDate,
  sidebar,
  navModel
};
