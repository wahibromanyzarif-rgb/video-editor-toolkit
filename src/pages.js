'use strict';

const db = require('./db');
const { uploadsEnabled } = require('./api');
const payments = require('./payments');
const R = require('./render');

const { esc, icon, layout, resourceCard, emptyState, filterBar, pagination, crumbs, priceBadge, formatDate } = R;

async function metaFor() {
  return {
    sections: await db.sections(),
    cats: await db.categories(),
    software: await db.softwareList(),
    formatList: await db.formats()
  };
}

function resourceGrid(items, emptyTitle, emptyText, opts = {}) {
  if (!items.length) {
    return emptyState({
      title: emptyTitle,
      text: emptyText,
      ctaHref: opts.ctaHref || '/admin',
      ctaLabel: opts.ctaLabel || 'Add the first resource',
      iconName: opts.iconName || 'folder'
    });
  }
  return `<div class="grid cards">${items.map(resourceCard).join('')}</div>`;
}

function countLabel(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

// ---------------------------------------------------------------- home

async function home() {
  const meta = await metaFor();
  const sections = meta.sections, cats = meta.cats, software = meta.software;
  const stats = await db.stats();
  const library = cats.filter((c) => c.kind === 'library');
  const latest = await db.listResources({ perPage: 8, sort: 'newest' });
  const featured = await db.listResources({ perPage: 4, featured: 1 });
  const popular = await db.listResources({ perPage: 4, sort: 'downloads' });
  const freeItems = await db.listResources({ perPage: 4, price: 'free', sort: 'newest' });

  const body = `
  <main class="content">
    <section class="hero">
      <div class="hero-glow"></div>
      <div class="hero-inner">
        <p class="eyebrow">${icon('sparkle')} Built for editors, not for browsers</p>
        <h1>Every asset a video editor needs.<br><span class="grad">One library.</span></h1>
        <p class="hero-sub">Five specialty libraries, ${cats.length} categories, one search. Templates, transitions, LUTs, SFX, fonts, motion graphics and the AI stack — each item with its official link, format and required software.</p>
        <form class="hero-search" action="/search" method="get" role="search">
          ${icon('search')}
          <input type="search" name="q" placeholder="Try “film grain”, “lower thirds”, “LUT”, “voice clone”…" aria-label="Search the library">
          <button class="btn btn-primary" type="submit">Search</button>
        </form>
        <div class="hero-stats">
          <div><strong>5</strong><span>Specialties</span></div>
          <div><strong>${cats.length}</strong><span>Categories</span></div>
          <div><strong>${stats.published}</strong><span>Resources live</span></div>
          <div><strong>${software.length}</strong><span>Software filters</span></div>
        </div>
      </div>
    </section>

    <section class="block">
      <div class="block-head">
        <div>
          <h2>Pick your specialty</h2>
          <p class="muted">Each library holds only what that kind of editor actually reaches for.</p>
        </div>
      </div>
      <div class="grid sections-grid">
        ${sections
          .map(
            (s) => `
          <a class="section-card" href="/sections/${s.slug}">
            <span class="section-ic">${icon(s.icon)}</span>
            <h3>${esc(s.name)}</h3>
            <p>${esc(s.tagline || '')}</p>
            <div class="section-meta">
              <span>${s.category_count} categories</span>
              <span class="sep"></span>
              <span>${s.resource_count} resources</span>
            </div>
            <span class="section-go">Open library ${icon('arrow')}</span>
          </a>`
          )
          .join('')}
      </div>
    </section>

    ${featured.items.length ? `
    <section class="block">
      <div class="block-head"><div><h2>Featured</h2><p class="muted">Hand-picked by the editor.</p></div>
      <a class="link-more" href="/resources">All resources ${icon('arrow')}</a></div>
      ${resourceGrid(featured.items, '', '')}
    </section>` : ''}

    <section class="block">
      <div class="block-head">
        <div><h2>Latest in the library</h2><p class="muted">Newest resources across all five specialties.</p></div>
        <a class="link-more" href="/resources">Browse all ${icon('arrow')}</a>
      </div>
      ${resourceGrid(
        latest.items,
        'The library is built and waiting for its first resources',
        'Nothing has been published yet — this is the empty shelf, not a broken page. Every category above is live and will fill as resources are added from the admin dashboard.',
        { ctaLabel: 'Open admin dashboard' }
      )}
    </section>

    <section class="block">
      <div class="block-head">
        <div><h2>Most popular</h2><p class="muted">The resources editors open most from this library.</p></div>
        <a class="link-more" href="/resources?sort=downloads">See the ranking ${icon('arrow')}</a>
      </div>
      ${resourceGrid(popular.items, 'Nothing opened yet', 'The ranking fills as resources get opened from this library.')}
    </section>

    <section class="block">
      <div class="block-head">
        <div><h2>Free downloads</h2><p class="muted">Free and freemium only — no card, no subscription.</p></div>
        <a class="link-more" href="/free">All free resources ${icon('arrow')}</a>
      </div>
      ${resourceGrid(freeItems.items, 'No free resources yet', 'Everything in the library is paid right now.')}
    </section>

    <section class="block">
      <div class="block-head">
        <div><h2>Central asset library</h2><p class="muted">The 18 asset types that cut across every specialty.</p></div>
        <a class="link-more" href="/resources">Filter the library ${icon('arrow')}</a>
      </div>
      <div class="tag-cloud">
        ${library.map((c) => `<a class="tag-pill" href="/resources?category=${esc(c.slug)}">${icon('tag')} ${esc(c.name)} <span>${c.resource_count}</span></a>`).join('')}
      </div>
    </section>

    <section class="block how">
      <div class="how-item">
        <span class="how-num">01</span>
        <h3>Choose the specialty</h3>
        <p>Reels, commercials, YouTube, cinema or AI. The library narrows to the work you actually do.</p>
      </div>
      <div class="how-item">
        <span class="how-num">02</span>
        <h3>Filter by what you edit with</h3>
        <p>Software, file format and price are real filters, not decoration. Premiere, Resolve, CapCut, After Effects.</p>
      </div>
      <div class="how-item">
        <span class="how-num">03</span>
        <h3>Download or go to the source</h3>
        <p>Every item shows its format, required software and licence. Paid files always point to the creator.</p>
      </div>
    </section>
  </main>`;

  return await layout({ title: '', description: 'A resource library for video editors: templates, transitions, LUTs, SFX, fonts, motion graphics and AI tools, sorted by specialty.', active: 'home', body });
}

// ---------------------------------------------------------------- section

async function sectionPage(slug, params = {}) {
  const section = await db.sectionBySlug(slug);
  if (!section) return null;
  const cats = await db.categories({ sectionId: section.id });
  const { software, formatList } = await metaFor();
  const list = await db.listResources({
    section: slug,
    q: params.q || '',
    category: params.category || '',
    software: params.software || '',
    format: params.format || '',
    price: params.price || '',
    sort: params.sort || 'newest',
    page: Number(params.page) || 1,
    perPage: 12
  });

  const body = `
  <main class="content">
    ${crumbs([{ label: 'Home', href: '/' }, { label: section.name }])}
    <section class="page-hero">
      <span class="page-hero-ic">${icon(section.icon)}</span>
      <div>
        <p class="eyebrow">Specialty library</p>
        <h1>${esc(section.name)}</h1>
        <p class="page-sub">${esc(section.description || '')}</p>
        <div class="page-meta">
          <span>${countLabel(cats.length, 'category', 'categories')}</span>
          <span class="sep"></span>
          <span>${countLabel(list.total, 'resource', 'resources')}</span>
        </div>
      </div>
    </section>

    <section class="block">
      <div class="block-head"><div><h2>Categories</h2><p class="muted">Every shelf in this library.</p></div></div>
      <div class="grid cats-grid">
        ${cats
          .map(
            (c) => `
          <a class="cat-card" href="/sections/${section.slug}/${c.slug}">
            <span class="cat-name">${esc(c.name)}</span>
            <span class="cat-count">${c.resource_count}</span>
          </a>`
          )
          .join('')}
      </div>
    </section>

    <section class="block" id="resources">
      <div class="block-head"><div><h2>Resources</h2><p class="muted">Filtered inside this specialty.</p></div></div>
      ${filterBar({
        action: `/sections/${section.slug}`,
        params,
        sections: [],
        cats,
        software,
        formatList,
        showSection: false
      })}
      ${resourceGrid(
        list.items,
        `No resources in ${esc(section.short_name || section.name)} yet`,
        'The section, its categories, filters and search are live. Add a resource from the admin dashboard and it appears here immediately.',
        { ctaLabel: `Add a ${esc(section.short_name || '')} resource`.replace('  ', ' ') }
      )}
      ${pagination({ page: list.page, pages: list.pages, base: `/sections/${section.slug}`, params })}
    </section>
  </main>`;

  return await layout({ title: section.name, description: section.description, active: 'section:' + section.slug, body });
}

// ---------------------------------------------------------------- category

async function categoryPage(sectionSlug, categorySlug, params = {}) {
  const section = await db.sectionBySlug(sectionSlug);
  if (!section) return null;
  const cat = await db.get('SELECT * FROM categories WHERE section_id = ? AND slug = ?', section.id, categorySlug);
  if (!cat) return null;
  const cats = await db.categories({ sectionId: section.id });
  const { software, formatList } = await metaFor();
  const list = await db.listResources({
    section: sectionSlug,
    category: categorySlug,
    q: params.q || '',
    software: params.software || '',
    format: params.format || '',
    price: params.price || '',
    sort: params.sort || 'newest',
    page: Number(params.page) || 1,
    perPage: 12
  });

  const body = `
  <main class="content">
    ${crumbs([
      { label: 'Home', href: '/' },
      { label: section.short_name || section.name, href: `/sections/${section.slug}` },
      { label: cat.name }
    ])}
    <section class="page-hero compact">
      <span class="page-hero-ic">${icon('folder')}</span>
      <div>
        <p class="eyebrow">${esc(section.name)}</p>
        <h1>${esc(cat.name)}</h1>
        <div class="page-meta"><span>${countLabel(list.total, 'resource', 'resources')}</span></div>
      </div>
    </section>

    <section class="block">
      ${filterBar({ action: `/sections/${section.slug}/${cat.slug}`, params, cats: [], software, formatList, showSection: false })}
      ${resourceGrid(
        list.items,
        'This category is empty for now',
        'It is ready to hold resources and will list them the moment they are published from the admin dashboard.',
        { ctaLabel: 'Add a resource here' }
      )}
      ${pagination({ page: list.page, pages: list.pages, base: `/sections/${section.slug}/${cat.slug}`, params })}
    </section>
  </main>`;

  return await layout({ title: `${cat.name} · ${section.short_name || section.name}`, active: 'section:' + section.slug, body });
}

// ---------------------------------------------------------------- all / free / premium

async function listPage({ title, subtitle, active, params = {}, fixedPrice = null, eyebrow = 'Library' }) {
  const { sections, cats, software, formatList } = await metaFor();
  const query = { ...params, price: fixedPrice || params.price || '' };
  const list = await db.listResources({
    q: query.q || '',
    section: query.section || '',
    category: query.category || '',
    software: query.software || '',
    format: query.format || '',
    price: query.price || '',
    sort: query.sort || 'newest',
    page: Number(query.page) || 1,
    perPage: 12
  });
  const library = cats.filter((c) => c.kind === 'library');

  const emptyCopy = query.q || query.section || query.category || query.software || query.format
    ? {
        title: 'Nothing matches those filters yet',
        text: 'No published resource matches this combination. Clear a filter, or add the resource from the admin dashboard — it will show up here instantly.'
      }
    : {
        title: `${esc(title)} is live and empty`,
        text: 'No resources have been published yet. The library, filters and search are working — this is a real empty shelf, not placeholder data.'
      };

  const body = `
  <main class="content">
    ${crumbs([{ label: 'Home', href: '/' }, { label: title }])}
    <section class="page-hero compact">
      <div>
        <p class="eyebrow">${esc(eyebrow)}</p>
        <h1>${esc(title)}</h1>
        <p class="page-sub">${esc(subtitle)}</p>
        <div class="page-meta"><span>${countLabel(list.total, 'resource', 'resources')}</span></div>
      </div>
    </section>

    <section class="block">
      ${filterBar({
        action: active === 'all' ? '/resources' : active === 'free' ? '/free' : '/premium',
        params: query,
        sections,
        cats,
        software,
        formatList,
        showPrice: !fixedPrice
      })}
      ${resourceGrid(list.items, emptyCopy.title, emptyCopy.text)}
      ${pagination({
        page: list.page,
        pages: list.pages,
        base: active === 'all' ? '/resources' : active === 'free' ? '/free' : '/premium',
        params: query
      })}
    </section>

    ${library.length ? `
    <section class="block">
      <div class="block-head"><div><h2>Jump to an asset type</h2><p class="muted">The central library taxonomy.</p></div></div>
      <div class="tag-cloud">
        ${library.map((c) => `<a class="tag-pill" href="/resources?category=${esc(c.slug)}">${icon('tag')} ${esc(c.name)} <span>${c.resource_count}</span></a>`).join('')}
      </div>
    </section>` : ''}
  </main>`;

  return await layout({ title, description: subtitle, active, body });
}

// ---------------------------------------------------------------- search

async function searchPage(params = {}) {
  const q = (params.q || '').trim();
  const { sections, cats, software, formatList } = await metaFor();
  const list = q
    ? await db.listResources({
        q,
        section: params.section || '',
        category: params.category || '',
        software: params.software || '',
        format: params.format || '',
        price: params.price || '',
        sort: params.sort || 'newest',
        page: Number(params.page) || 1,
        perPage: 12
      })
    : { items: [], total: 0, page: 1, pages: 1 };

  const body = `
  <main class="content">
    ${crumbs([{ label: 'Home', href: '/' }, { label: 'Search' }])}
    <section class="page-hero compact">
      <div>
        <p class="eyebrow">Search</p>
        <h1>${q ? `Results for “${esc(q)}”` : 'Search the library'}</h1>
        <p class="page-sub">${q ? `${countLabel(list.total, 'resource matches', 'resources match')} across all five specialties.` : 'Search by name, tag, software or format.'}</p>
      </div>
    </section>

    <section class="block">
      ${filterBar({
        action: '/search',
        params: { ...params, q },
        sections,
        cats,
        software,
        formatList
      })}
      ${
        q
          ? resourceGrid(
              list.items,
              `No results for “${esc(q)}”`,
              'Nothing in the library matches that yet. Try a broader term, or add the resource so the next search finds it.',
              { ctaLabel: 'Add a resource' }
            )
          : emptyState({
              title: 'Type something to search',
              text: 'The search covers titles, descriptions, tags, categories and software.',
              cta: false,
              iconName: 'search'
            })
      }
      ${q ? pagination({ page: list.page, pages: list.pages, base: '/search', params: { ...params, q } }) : ''}
    </section>
  </main>`;

  return await layout({ title: q ? `Search: ${q}` : 'Search', active: '', body });
}

// ---------------------------------------------------------------- resource detail

async function resourcePage(slug, opts = {}) {
  const r = await db.resourceBySlug(slug);
  if (!r || r.status !== 'published') return null;
  const files = await db.filesFor(r.id);
  const relatedList = await db.listResources({ category: r.category_slug, section: r.section_slug, perPage: 4 });
  const related = relatedList.items.filter((x) => x.id !== r.id).slice(0, 3);

  const primary = files[0];
  const premium = Number(r.premium) === 1;
  const priceLabel = premium ? `${esc(r.premium_price || '')} ${esc(r.premium_currency || 'EGP')}` : '';
  const owned = premium ? await payments.canAccess(opts.access, r.id) : true;
  const payStatus = payments.status();
  // On a premium resource the real link is never printed in the HTML: downloads go
  // through /go/<id>, which checks the paid entitlement first.
  const downloadHref = premium
    ? primary && owned
      ? `/go/${primary.id}`
      : ''
    : primary
      ? primary.url
      : r.download_url || r.official_url || '';

  const notices = {
    locked: 'This is a paid resource. Buy it below to unlock the download.',
    paid: 'Payment received. The download is unlocked on this browser, and you can restore it any time with your email on the Access page.',
    pending: 'The payment confirmation has not come back yet. If you have paid, refresh in a minute — the order updates itself.',
    failed: 'That payment did not complete. Nothing was charged for an unfinished payment; you can try again below.'
  };
  const notice = opts.notice && notices[opts.notice] ? `<div class="notice ${opts.notice === 'paid' ? 'ok' : 'err'}">${icon(opts.notice === 'paid' ? 'check' : 'info')} ${notices[opts.notice]}</div>` : '';

  const buyPanel = premium
    ? `<section class="panel buy-panel" id="buy">
         <h3>${icon('card')} Buy this resource</h3>
         <p class="buy-price">${priceLabel}</p>
         ${
           owned
             ? `<p class="small muted">You own this. The download button is unlocked.</p>`
             : payStatus.configured
               ? `<form method="post" action="/checkout/start" class="buy-form">
                    <input type="hidden" name="kind" value="resource">
                    <input type="hidden" name="slug" value="${esc(r.slug)}">
                    <label class="field"><span>Your name</span><input name="name" required maxlength="120"></label>
                    <label class="field"><span>Email</span><input name="email" type="email" required maxlength="160" placeholder="you@example.com"></label>
                    <label class="field"><span>Mobile</span><input name="mobile" required maxlength="20" placeholder="01xxxxxxxxx"></label>
                    <button class="btn btn-primary" type="submit">${icon('card')} Pay ${priceLabel}</button>
                    <p class="small muted">You are taken to the payment provider to pay, and the download unlocks as soon as the payment is confirmed.</p>
                  </form>`
               : `<p class="small muted">This one is sold by its creator. Use the official link above to get it from the source — nothing is re-uploaded here.</p>`
         }
         <p class="small muted">Already bought it? <a href="/access">Restore access with your email</a>.</p>
       </section>`
    : '';

  const metaRow = (label, value) => (value ? `<div class="meta-row"><dt>${esc(label)}</dt><dd>${value}</dd></div>` : '');

  const body = `
  <main class="content">
    ${crumbs([
      { label: 'Home', href: '/' },
      { label: r.section_name || 'Library', href: `/sections/${r.section_slug}` },
      { label: r.category_name || 'Resources', href: `/sections/${r.section_slug}/${r.category_slug}` },
      { label: r.title }
    ])}
    <article class="detail">
      <div class="detail-main">
        ${notice}
        <div class="detail-hero">
          <div class="detail-preview">
            <span class="detail-glyph">${icon('play')}</span>${r.preview_image_url ? `<img class="detail-img" src="${esc(r.preview_image_url)}" alt="${esc(r.title)} preview" onerror="this.remove()">` : ''}
          </div>
          <div class="detail-head">
            <div class="chips">${priceBadge(r.price)}${r.file_format ? `<span class="badge badge-fmt">${esc(r.file_format)}</span>` : ''}${r.featured ? `<span class="badge badge-feat">Featured</span>` : ''}</div>
            <h1>${esc(r.title)}</h1>
            <p class="page-sub">${esc(r.summary || '')}</p>
            <div class="detail-actions">
              ${downloadHref ? `<a class="btn btn-primary" href="${esc(downloadHref)}" target="_blank" rel="noopener" data-download="${r.id}">${icon('download')} ${primary ? 'Download' : 'Get it'}</a>` : ''}
              ${premium && !owned ? `<a class="btn btn-primary" href="#buy">${icon('card')} Buy ${priceLabel}</a>` : ''}
              ${r.official_url ? `<a class="btn btn-ghost" href="${esc(r.official_url)}" target="_blank" rel="noopener">${icon('external')} Official site</a>` : ''}
            </div>
          </div>
        </div>

        ${r.description ? `<section class="prose"><h2>About this resource</h2><p>${esc(r.description).replace(/\n/g, '</p><p>')}</p></section>` : ''}

        ${
          files.filter(() => !premium || owned).length
            ? `<section class="prose"><h2>Download links</h2><div class="file-list">${files
                .filter(() => !premium || owned)
                .map(
                  (f) => `<a class="file-row" href="${esc(premium ? `/go/${f.id}` : f.url)}" target="_blank" rel="noopener">
                    <span class="file-ic">${icon(f.provider === 'upload' ? 'file' : 'link')}</span>
                    <span class="file-label">${esc(f.label || 'Download')}</span>
                    <span class="file-meta">${esc(f.provider)}${f.format ? ' · ' + esc(f.format) : ''}${f.size ? ' · ' + esc(f.size) : ''}</span>
                    ${icon('download', 'file-dl')}
                  </a>`
                )
                .join('')}</div></section>`
            : ''
        }
      </div>

      <aside class="detail-side">
        <div class="panel">
          <h3>Details</h3>
          <dl class="meta-list">
            ${metaRow('Specialty', r.section_name ? `<a href="/sections/${r.section_slug}">${esc(r.section_name)}</a>` : '')}
            ${metaRow('Category', r.category_name ? `<a href="/sections/${r.section_slug}/${r.category_slug}">${esc(r.category_name)}</a>` : '')}
            ${metaRow('Type', esc(r.kind))}
            ${metaRow('Price', priceBadge(r.price) + (r.price_note ? ` <span class="muted small">${esc(r.price_note)}</span>` : ''))}
            ${metaRow('File format', r.file_format ? `<span class="badge badge-fmt">${esc(r.file_format)}</span>` : '')}
            ${metaRow('File size', esc(r.file_size || ''))}
            ${metaRow('Software', (r.software || []).map((s) => `<span class="chip">${esc(s.name)}</span>`).join(' '))}
            ${metaRow('Added', esc(formatDate(r.created_at)))}
            ${r.license_note ? metaRow('Licence', esc(r.license_note)) : ''}
          </dl>
        </div>
        <div class="panel panel-soft">
          <h3>${icon('shield')} Rights first</h3>
          <p class="small muted">This library links to the creator's own page. Paid packs are never re-uploaded here — buying them from the source is what keeps them being made.</p>
        </div>
        ${buyPanel}
      </aside>
    </article>

    ${
      related.length
        ? `<section class="block"><div class="block-head"><div><h2>More in ${esc(r.category_name || 'this category')}</h2></div></div>
           <div class="grid cards">${related.map(resourceCard).join('')}</div></section>`
        : ''
    }
  </main>`;

  return await layout({ title: r.title, description: r.summary || '', active: 'section:' + r.section_slug, body });
}

// ---------------------------------------------------------------- about

async function aboutPage(notice = '') {
  const stats = await db.stats();
  const body = `
  <main class="content">
    ${crumbs([{ label: 'Home', href: '/' }, { label: 'About & Contact' }])}
    <section class="page-hero">
      <div>
        <p class="eyebrow">About</p>
        <h1>One library instead of forty browser tabs</h1>
        <p class="page-sub">${esc(await db.setting('site_name', 'EditVault'))} is a curated index of the tools, templates and assets video editors actually use — organised by the kind of editing you do, with every item pointing at its official source.</p>
      </div>
    </section>

    <section class="block two-col">
      <div class="prose">
        <h2>How the library is built</h2>
        <p>Each of the five specialties has its own categories: social and reels, commercial and brand, YouTube and creators, cinematic and professional, and the AI toolkit. The central asset library adds the eighteen asset types that cut across all of them.</p>
        <p>Every resource records its format (ZIP, MP4, MOV, WAV, MP3, PNG, PSD, AEP, PRPROJ, CUBE), the software it needs, and whether it is free or paid. Links are checked before an item is published.</p>
        <h2>Rules this site keeps</h2>
        <ul class="ticks">
          <li>No fake download links and no file names without a real file behind them.</li>
          <li>Free and openly licensed resources link straight to the creator's download.</li>
          <li>Paid packs are never re-uploaded. You get the official store link.</li>
          <li>If a direct file is not available, the official source is shown plainly instead.</li>
        </ul>
        <h2>Where it stands today</h2>
        <p>The platform is live and the database is real. ${stats.published} resources are published at the moment — the shelves are deliberately empty until a resource passes the checks above, rather than padded with placeholder rows.</p>
      </div>
      <div class="panel">
        <h3>Contact</h3>
        ${notice === 'sent' ? `<div class="notice ok">${icon('check')} Message received. We'll reply to the address you left.</div>` : ''}
        ${notice === 'error' ? `<div class="notice err">${icon('alert')} Please add a message before sending.</div>` : ''}
        <form class="stack" action="/contact" method="post">
          <label class="field"><span>Your name</span><input type="text" name="name" autocomplete="name"></label>
          <label class="field"><span>Email</span><input type="email" name="email" autocomplete="email"></label>
          <label class="field"><span>Subject</span>
            <select name="subject">
              <option>Suggest a resource</option>
              <option>Report a broken link</option>
              <option>Copyright / takedown</option>
              <option>Partnership</option>
              <option>Something else</option>
            </select>
          </label>
          <label class="field"><span>Message</span><textarea name="body" rows="5" required></textarea></label>
          <button class="btn btn-primary" type="submit">${icon('message')} Send message</button>
        </form>
      </div>
    </section>
  </main>`;

  const siteName = await db.setting('site_name', 'EditVault');
  return await layout({ title: 'About & Contact', description: `About ${siteName} and how to get in touch.`, active: 'about', body });
}

// ---------------------------------------------------------------- access

const ACCESS_NOTICES = {
  paid: 'Payment confirmed. Your access is active on this browser.',
  restored: 'Welcome back — your purchases are unlocked on this browser.',
  'no-order': 'No paid order found for that email. Check the address you paid with.',
  'bad-email': 'That email address does not look right.',
  'signed-out': 'Signed out on this browser. Your purchases are safe; restore them with your email.',
  pending: 'The payment is not confirmed yet. Refresh in a minute — it updates by itself.',
  failed: 'That payment did not complete. You can try again from the resource page.',
  unknown: 'We could not match that payment to an order.'
};

async function accessPage(summary, notice = '', payStatus = payments.status()) {
  const subPrice = String(await db.setting('subscription_price', '') || '').trim();
  const subCurrency = String(await db.setting('subscription_currency', '') || payStatus.currency || 'EGP');
  const subDays = String(await db.setting('subscription_days', '30') || '30');
  const subOn = String(await db.setting('subscription_enabled', '0')) === '1';

  const noticeHtml = notice && ACCESS_NOTICES[notice]
    ? `<div class="notice ${['paid', 'restored'].includes(notice) ? 'ok' : 'err'}">${icon(['paid', 'restored'].includes(notice) ? 'check' : 'info')} ${esc(ACCESS_NOTICES[notice])}</div>`
    : '';

  const body = `
  <main class="content">
    ${crumbs([{ label: 'Home', href: '/' }, { label: 'Your access' }])}
    <section class="page-hero">
      <div>
        <p class="eyebrow">Access</p>
        <h1>${payStatus.configured ? 'Your purchases' : 'Your access'}</h1>
        <p class="page-sub">${payStatus.configured
          ? 'Buying a premium resource unlocks its download on this browser. If you switch browser or device, restore access with the email you paid with.'
          : 'Nothing on this library needs unlocking: every resource is free to browse and download from its own page, and paid packs link straight to the creator.'}</p>
      </div>
    </section>
    ${noticeHtml}

    <section class="block two-col">
      <div class="panel">
        <h3>What you own</h3>
        ${
          summary
            ? `<p class="small muted">Signed in as <strong>${esc(summary.email)}</strong> · <a href="/access/logout">sign out</a></p>
               ${summary.subscription ? `<p>Subscription active until <strong>${esc(formatDate(summary.subscription.expires_at))}</strong>. Every premium resource is unlocked.</p>` : ''}
               ${
                 summary.resources.length
                   ? `<ul class="file-list">${summary.resources
                       .map(
                         (r) => `<li class="file-row"><a class="file-label" href="/resource/${esc(r.slug)}">${esc(r.title)}</a>${icon('check', 'file-dl')}</li>`
                       )
                       .join('')}</ul>`
                   : summary.subscription
                     ? ''
                     : '<p class="muted">Nothing yet.</p>'
               }`
            : `<p class="muted">No purchases are linked to this browser yet.</p>
               <form method="post" action="/access/restore" class="buy-form">
                 <label class="field"><span>Email you paid with</span><input name="email" type="email" required placeholder="you@example.com"></label>
                 <button class="btn btn-primary" type="submit">${icon('check')} Restore access</button>
               </form>`
        }
      </div>

      <div class="panel">
        <h3>${icon('card')} Subscription</h3>
        ${
          subOn && subPrice && payStatus.configured
            ? `<p class="buy-price">${esc(subPrice)} ${esc(subCurrency)} <span class="muted small">/ ${esc(subDays)} days</span></p>
               <form method="post" action="/checkout/start" class="buy-form">
                 <input type="hidden" name="kind" value="subscription">
                 <label class="field"><span>Your name</span><input name="name" required maxlength="120"></label>
                 <label class="field"><span>Email</span><input name="email" type="email" required maxlength="160"></label>
                 <label class="field"><span>Mobile</span><input name="mobile" required maxlength="20"></label>
                 <button class="btn btn-primary" type="submit">${icon('card')} Subscribe</button>
               </form>
               <p class="small muted">One payment covers ${esc(subDays)} days of every premium resource in the library.</p>`
            : `<p class="small muted">${payStatus.configured ? 'No subscription is on sale right now.' : 'There is no subscription on sale — the library is open to browse and use for free.'}</p>`
        }
      </div>
    </section>
  </main>`;

  return await layout({ title: 'Your access', active: '', body });
}

async function checkoutErrorPage(message, slug = '') {
  const body = `
  <main class="content">
    ${crumbs([{ label: 'Home', href: '/' }, { label: 'Checkout' }])}
    <section class="page-hero"><div>
      <p class="eyebrow">Checkout</p>
      <h1>The payment could not start</h1>
      <p class="page-sub">${esc(message)}</p>
    </div></section>
    <p><a class="btn btn-ghost" href="${slug ? `/resource/${esc(slug)}` : '/'}">${icon('arrow')} Go back</a></p>
  </main>`;
  return await layout({ title: 'Checkout', active: '', body });
}

// ---------------------------------------------------------------- admin

async function adminLogin(error = '') {
  const body = `
  <main class="content login-wrap">
    <div class="login-card">
      <span class="login-mark">${icon('shield')}</span>
      <h1>Admin access</h1>
      <p class="muted">Sign in to add, edit and publish resources.</p>
      ${error ? `<div class="notice err">${icon('alert')} ${esc(error)}</div>` : ''}
      <form class="stack" action="/admin/login" method="post">
        <label class="field"><span>Password</span><input type="password" name="password" required autofocus autocomplete="current-password"></label>
        <button class="btn btn-primary" type="submit">${icon('logout')} Sign in</button>
      </form>
      <p class="muted small">The initial password is printed by the server on first start and saved to <code>data/admin-credentials.txt</code>. Change it in Settings after your first sign-in.</p>
    </div>
  </main>`;
  return await layout({ title: 'Admin', active: 'admin', body, noSearch: true });
}

async function adminDashboard() {
  const orders = await payments.listOrders(100);
  const revenue = await payments.ordersSummary();
  const money = Object.entries(revenue.paid)
    .map(([cur, total]) => `${Number(total).toFixed(2)} ${esc(cur)}`)
    .join(' · ');
  const ordersHtml = `
    <div class="stat-grid">
      <div class="stat-card"><strong>${revenue.counts.paid || 0}</strong><span>Paid orders</span></div>
      <div class="stat-card"><strong>${revenue.counts.pending || 0}</strong><span>Awaiting payment</span></div>
      <div class="stat-card warn"><strong>${revenue.counts.failed || 0}</strong><span>Failed</span></div>
      <div class="stat-card"><strong>${money || '0.00 EGP'}</strong><span>Revenue</span></div>
    </div>
    ${
      orders.length
        ? `<div class="table-wrap"><table class="table"><thead><tr>
             <th>Reference</th><th>Buyer</th><th>Item</th><th>Amount</th><th>Status</th><th>Paid</th><th></th>
           </tr></thead><tbody>${orders
             .map((o) => {
               const item = o.kind === 'subscription' ? 'Subscription' : `Resource #${o.resource_id || '?'}`;
               const badge = `<span class="badge badge-${o.status === 'paid' ? 'feat' : 'fmt'}">${esc(o.status)}</span>`;
               return `<tr>
                 <td><code>${esc(o.reference)}</code></td>
                 <td>${esc(o.buyer_name || '')}<br><span class="muted small">${esc(o.buyer_email || '')}</span></td>
                 <td>${esc(item)}</td>
                 <td>${esc(o.amount)} ${esc(o.currency)}</td>
                 <td>${badge}</td>
                 <td>${o.paid_at ? esc(formatDate(o.paid_at)) : '<span class="muted">—</span>'}</td>
                 <td>${
                   o.status === 'paid'
                     ? `<button class="btn btn-ghost btn-sm" data-order-status="refunded" data-order-id="${o.id}">Mark refunded</button>`
                     : `<button class="btn btn-ghost btn-sm" data-order-status="paid" data-order-id="${o.id}">Mark paid</button>`
                 }</td>
               </tr>`;
             })
             .join('')}</tbody></table></div>`
        : `<p class="muted">No orders yet. Mark a resource as premium and the buy form appears on its page.</p>`
    }`;

  const body = `
  <main class="content admin-content" id="adminRoot">
    <div class="admin-head">
      <div>
        <p class="eyebrow">Admin</p>
        <h1>Library dashboard</h1>
      </div>
      <div class="admin-head-actions">
        <a class="btn btn-ghost btn-sm" href="/" target="_blank" rel="noopener">${icon('external')} View site</a>
        <button class="btn btn-ghost btn-sm" id="logoutBtn">${icon('logout')} Sign out</button>
      </div>
    </div>

    <nav class="tabs" id="adminTabs">
      <button class="tab is-active" data-tab="overview">${icon('grid')} Overview</button>
      <button class="tab" data-tab="resources">${icon('library')} Resources</button>
      <button class="tab" data-tab="new">${icon('plus')} Add resource</button>
      <button class="tab" data-tab="categories">${icon('folder')} Categories</button>
      <button class="tab" data-tab="software">${icon('settings')} Software</button>
      <button class="tab" data-tab="links">${icon('link')} Link health</button>
      <button class="tab" data-tab="orders">${icon('card')} Orders</button>
      <button class="tab" data-tab="messages">${icon('message')} Messages</button>
      <button class="tab" data-tab="data">${icon('import')} Import / Export</button>
      <button class="tab" data-tab="settings">${icon('settings')} Settings</button>
    </nav>

    <div class="tab-panels">
      <section class="tab-panel is-active" data-panel="overview" id="panel-overview">
        <div class="stat-grid" id="statGrid"></div>
        <div class="panel">
          <h3>What to do next</h3>
          <ol class="steps">
            <li>Add your first resource with <strong>Add resource</strong>: title, specialty, category, format, software and a working link.</li>
            <li>Use <strong>Import / Export</strong> to load hundreds of rows at once from a JSON or CSV file.</li>
            <li>Run <strong>Link health</strong> after a bulk import so no dead link ever reaches a visitor.</li>
          </ol>
        </div>
      </section>

      <section class="tab-panel" data-panel="resources" id="panel-resources">
        <div class="panel">
          <div class="panel-head">
            <h3>Resources</h3>
            <div class="panel-tools">
              <input type="search" id="resSearch" placeholder="Search resources…">
              <select id="resStatus"><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select>
              <button class="btn btn-primary btn-sm" id="newResBtn">${icon('plus')} New</button>
            </div>
          </div>
          <div class="table-wrap"><table class="table" id="resTable"><thead>
            <tr><th>Title</th><th>Specialty</th><th>Category</th><th>Price</th><th>Format</th><th>Status</th><th></th></tr>
          </thead><tbody></tbody></table></div>
          <div class="table-foot" id="resFoot"></div>
        </div>
      </section>

      <section class="tab-panel" data-panel="new" id="panel-form">
        <form class="panel form-grid" id="resForm">
          <div class="panel-head"><h3 id="formTitle">Add resource</h3><span class="muted small" id="formState"></span></div>
          <input type="hidden" name="id">
          <div class="form-row">
            <label class="field"><span>Title *</span><input name="title" required maxlength="160"></label>
            <label class="field"><span>URL slug</span><input name="slug" placeholder="auto from title" maxlength="120"></label>
          </div>
          <div class="form-row full">
            <label class="field"><span>Short summary</span><input name="summary" maxlength="220" placeholder="One line that shows on the card"></label>
          </div>
          <div class="form-row full">
            <label class="field"><span>Description</span><textarea name="description" rows="5" placeholder="What it is, what's inside, how to use it"></textarea></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Specialty *</span><select name="section_id" id="fSection" required></select></label>
            <label class="field"><span>Category *</span><select name="category_id" id="fCategory" required></select></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Type</span><select name="kind">
              <option value="tool">Tool</option><option value="file">File</option><option value="template">Template</option>
              <option value="preset">Preset</option><option value="asset">Asset</option><option value="audio">Audio</option>
              <option value="font">Font</option><option value="footage">Footage</option>
            </select></label>
            <label class="field"><span>Price</span><select name="price">
              <option value="free">Free</option><option value="freemium">Freemium</option><option value="paid">Paid</option>
            </select></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Price note</span><input name="price_note" placeholder="e.g. Free tier · Pro $29/mo"></label>
            <label class="field"><span>File format</span><input name="file_format" list="fmtList" placeholder="ZIP, MP4, CUBE, AEP…"><datalist id="fmtList"></datalist></label>
          </div>
          <div class="form-row">
            <label class="field"><span>File size</span><input name="file_size" placeholder="e.g. 240 MB"></label>
            <label class="field"><span>Licence note</span><input name="license_note" placeholder="e.g. Free for personal use"></label>
          </div>
          <div class="form-row full">
            <label class="field"><span>Official URL</span><input name="official_url" type="url" placeholder="https://"></label>
          </div>
          <div class="form-row full">
            <label class="field"><span>Primary download URL</span><input name="download_url" type="url" placeholder="https:// (Drive, Dropbox or direct file)"></label>
          </div>
          <div class="form-row full">
            <label class="field"><span>Preview image URL</span><input name="preview_image_url" placeholder="https:// or /uploads/…"></label>
          </div>
          <div class="form-row full">
            <label class="field"><span>Tags (comma separated)</span><input name="tags" placeholder="grain, 35mm, halation"></label>
          </div>
          <div class="form-row full">
            <span class="field-label">Required software</span>
            <div class="checkgrid" id="softwareChecks"></div>
          </div>
          <div class="form-row">
            <label class="field"><span>Status</span><select name="status"><option value="published">Published</option><option value="draft">Draft</option></select></label>
            <label class="field checkbox"><input type="checkbox" name="featured" value="1"><span>Featured on home</span></label>
          </div>

          <div class="form-row full">
            <span class="field-label">Sell this on the site</span>
            <label class="field checkbox"><input type="checkbox" name="premium" value="1"><span>Premium: the download stays locked until it is paid for</span></label>
            <div class="form-row">
              <label class="field"><span>Price</span><input name="premium_price" inputmode="decimal" placeholder="150.00"></label>
              <label class="field"><span>Currency</span><input name="premium_currency" placeholder="EGP" maxlength="3"></label>
            </div>
            <p class="muted small">Buyers are let back in automatically after payment. Leave this off for resources that are bought from the creator instead.</p>
          </div>

          <div class="form-row full">
            <span class="field-label">Extra download links (Google Drive, Dropbox, direct)</span>
            <div class="file-editor" id="fileEditor"></div>
            <button type="button" class="btn btn-ghost btn-sm" id="addFileRow">${icon('plus')} Add link</button>
          </div>

          <div class="form-row full">
            <span class="field-label">Upload a file</span>
            ${uploadsEnabled()
              ? `<div class="upload-row">
              <input type="file" id="uploadInput">
              <button type="button" class="btn btn-ghost btn-sm" id="uploadBtn">${icon('upload')} Upload</button>
              <span class="muted small" id="uploadState"></span>
            </div>
            <p class="muted small">Stored on this server's disk. On a host with an ephemeral filesystem the file disappears on the next deploy.</p>`
              : `<p class="muted small">Uploads are off on this deployment: it has no disk that survives a request. Add a Google Drive, Dropbox or direct link in "Extra download links" above. Links are the main way files are attached here, and they keep working after a redeploy.</p>`}
          </div>

          <div class="form-actions">
            <button class="btn btn-primary" type="submit">${icon('check')} Save resource</button>
            <button class="btn btn-ghost" type="button" id="resetForm">Reset</button>
            <button class="btn btn-danger" type="button" id="deleteRes" hidden>${icon('trash')} Delete</button>
          </div>
        </form>
      </section>

      <section class="tab-panel" data-panel="categories" id="panel-categories">
        <div class="panel">
          <div class="panel-head"><h3>Categories</h3><span class="muted small">Add shelves to any specialty, or to the central library.</span></div>
          <form class="inline-form" id="catForm">
            <input name="name" placeholder="Category name" required>
            <select name="section_id" id="catSection"></select>
            <button class="btn btn-primary btn-sm" type="submit">${icon('plus')} Add</button>
          </form>
          <div id="catList" class="cat-admin"></div>
        </div>
      </section>

      <section class="tab-panel" data-panel="software" id="panel-software">
        <div class="panel">
          <div class="panel-head"><h3>Software</h3><span class="muted small">Used by the software filter on every page.</span></div>
          <form class="inline-form" id="swForm">
            <input name="name" placeholder="Software name" required>
            <button class="btn btn-primary btn-sm" type="submit">${icon('plus')} Add</button>
          </form>
          <div id="swList" class="cat-admin"></div>
        </div>
      </section>

      <section class="tab-panel" data-panel="links" id="panel-links">
        <div class="panel">
          <div class="panel-head"><h3>Link health</h3>
            <div class="panel-tools"><button class="btn btn-primary btn-sm" id="checkAllLinks">${icon('refresh')} Check all links</button></div>
          </div>
          <p class="muted small">Sends a real request to each download and official link and records the response. Anything that fails is flagged here and shown as unverified on the site.</p>
          <div class="table-wrap"><table class="table" id="linkTable"><thead>
            <tr><th>Resource</th><th>Provider</th><th>URL</th><th>Status</th><th>Checked</th><th></th></tr>
          </thead><tbody></tbody></table></div>
        </div>
      </section>

      <section class="tab-panel" data-panel="orders" id="panel-orders">
        <div class="panel">
          <div class="panel-head">
            <h3>Orders and revenue</h3>
            <span class="muted small">${payments.isConfigured() ? 'Checkout is connected' : 'Checkout is off'}</span>
          </div>
          ${ordersHtml}
        </div>
      </section>

      <section class="tab-panel" data-panel="messages" id="panel-messages">
        <div class="panel">
          <div class="panel-head"><h3>Messages</h3><span class="muted small">From the About &amp; Contact form.</span></div>
          <div id="msgList"></div>
        </div>
      </section>

      <section class="tab-panel" data-panel="data" id="panel-data">
        <div class="panel">
          <h3>Bulk import</h3>
          <p class="muted small">Paste a JSON array or upload a CSV. Categories and software are matched by name; unknown ones are created. Nothing is published until it passes validation.</p>
          <div class="form-row">
            <button class="btn btn-ghost btn-sm" id="downloadTemplate">${icon('download')} Download CSV template</button>
            <label class="btn btn-ghost btn-sm" for="importFile">${icon('upload')} Choose file<input type="file" id="importFile" accept=".json,.csv" hidden></label>
          </div>
          <textarea id="importText" rows="8" placeholder='[{"title":"…","section":"cinematic","category":"Cinematic LUTs","price":"free","file_format":"CUBE","software":["DaVinci Resolve"],"download_url":"https://…"}]'></textarea>
          <div class="form-actions">
            <button class="btn btn-primary btn-sm" id="runImport">${icon('import')} Import</button>
            <button class="btn btn-ghost btn-sm" id="exportBtn">${icon('download')} Export everything (JSON)</button>
          </div>
          <div id="importReport" class="muted small"></div>
        </div>
      </section>

      <section class="tab-panel" data-panel="settings" id="panel-settings">
        <div class="panel">
          <h3>Site settings</h3>
          <form class="stack" id="settingsForm">
            <label class="field"><span>Site name</span><input name="site_name"></label>
            <label class="field"><span>Tagline</span><input name="site_tagline"></label>
            <label class="field"><span>Contact email (optional)</span><input name="contact_email" type="email"></label>
            <button class="btn btn-primary btn-sm" type="submit">${icon('check')} Save settings</button>
          </form>
        </div>
        <div class="panel">
          <h3>${icon('card')} Payments</h3>
          <p class="small muted">${payments.isConfigured()
            ? 'EasyKash is connected. Keys come from the environment (EASYKASH_API_KEY, EASYKASH_HMAC_SECRET), never from this page.'
            : 'No EasyKash keys are set on this deployment, so nothing can be bought. Add EASYKASH_API_KEY and EASYKASH_HMAC_SECRET in the host settings and redeploy.'}</p>
          <form class="stack" id="paymentsForm">
            <label class="field checkbox"><input type="checkbox" name="subscription_enabled" value="1"><span>Sell a subscription to the whole library</span></label>
            <div class="form-row">
              <label class="field"><span>Subscription price</span><input name="subscription_price" inputmode="decimal" placeholder="400.00"></label>
              <label class="field"><span>Currency</span><input name="subscription_currency" maxlength="3" placeholder="EGP"></label>
              <label class="field"><span>Days</span><input name="subscription_days" inputmode="numeric" placeholder="30"></label>
            </div>
            <button class="btn btn-primary btn-sm" type="submit">${icon('check')} Save payment settings</button>
          </form>
        </div>
        <div class="panel">
          <h3>Change admin password</h3>
          <form class="stack" id="passwordForm">
            <label class="field"><span>Current password</span><input type="password" name="current" required></label>
            <label class="field"><span>New password</span><input type="password" name="next" minlength="8" required></label>
            <button class="btn btn-primary btn-sm" type="submit">${icon('shield')} Update password</button>
          </form>
        </div>
      </section>
    </div>
  </main>
  <div class="toast" id="toast"></div>
  <script src="/public/js/admin.js" defer></script>`;

  return await layout({ title: 'Admin dashboard', active: 'admin', body, noSearch: true, admin: true, bodyClass: 'admin' });
}

async function notFound() {
  const body = `
  <main class="content">
    <div class="empty tall">
      <div class="empty-art"><span class="empty-ring"></span><span class="empty-ic">${icon('search')}</span></div>
      <h3>Page not found</h3>
      <p>That URL doesn't exist on this site.</p>
      <a class="btn btn-ghost" href="/">${icon('arrow')} Back to the library</a>
    </div>
  </main>`;
  return await layout({ title: 'Not found', body });
}


async function favoritesPage() {
  const all = await db.listResources({ perPage: 500, status: 'published' });
  const data = all.items.map((r) => ({
    slug: r.slug,
    title: r.title,
    summary: r.summary || '',
    category: r.category_name || r.section_name || 'Resource',
    price: r.price || 'free',
    format: r.file_format || '',
    image: r.preview_image_url || '',
    official: r.official_url || ''
  }));
  const blob = JSON.stringify(data).replace(/</g, '\\u003c');
  const body = `
  <main class="content">
    <section class="page-head">
      <p class="eyebrow">${icon('star')} Saved by you</p>
      <h1>Favorites</h1>
      <p class="page-sub">Everything you saved with the Save button. Favorites live in this browser, so they follow the device you saved them on and need no account.</p>
    </section>
    <section class="block">
      <div id="fav-page">
        <div id="fav-empty" class="empty" hidden>
          <div class="empty-art"><span class="empty-ring"></span><span class="empty-ic">${icon('star')}</span></div>
          <h3>No favorites yet</h3>
          <p>Press Save on any resource card and it shows up here.</p>
          <a class="btn btn-primary" href="/resources">Browse the library ${icon('arrow')}</a>
        </div>
        <div id="fav-results" class="grid"></div>
      </div>
      <script id="fav-data" type="application/json">${blob}</script>
    </section>
  </main>`;
  return await layout({ title: 'Favorites', active: 'favorites', body });
}

module.exports = {
  home,
  sectionPage,
  categoryPage,
  listPage,
  searchPage,
  resourcePage,
  aboutPage,
  favoritesPage,
  adminLogin,
  adminDashboard,
  accessPage,
  checkoutErrorPage,
  notFound
};
