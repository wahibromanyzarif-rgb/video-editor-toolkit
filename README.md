# EditVault — VIDEO EDITOR ULTIMATE TOOLKIT

Live: <https://editvault-toolkit.vercel.app> (Vercel, Postgres on Neon). The site name in
Settings drives the header wordmark, so renaming it renames the site.

A working resource library for video editors, built by specialty. This is the
Phase 1 deliverable: the platform, the database and the admin dashboard. It ships
with an **empty library on purpose** — no placeholder rows, no fake download links.

---

## Run it

Requirements: Node.js 22.5 or newer. For local use there is nothing else to install:
the project runs on SQLite through Node's built-in `node:sqlite`, with no dependencies
at all. Postgres (used in production) needs one package, `pg`, which `npm install`
brings in.

```bash
cd vet
npm start            # or: node src/server.js
```

Open <http://localhost:3000>. Admin: <http://localhost:3000/admin>.

**Sign-in password:** `VetAdmin-2026-x7Qm` (also in `data/admin-credentials.txt`).
Change it from **Admin → Settings** as soon as the site is public.

Environment variables (all optional):

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | *(unset)* | `postgres://…` switches the app to Postgres; unset means SQLite |
| `PORT` | `3000` | HTTP port |
| `DB_PATH` | `data/app.db` | SQLite database file (ignored when `DATABASE_URL` is set) |
| `UPLOAD_DIR` | `uploads/` | Where uploaded files are stored |
| `ADMIN_PASSWORD` | generated | Sets the admin password on a **fresh** database only |

---

## Two database backends

| | SQLite (default) | Postgres (`DATABASE_URL`) |
|---|---|---|
| Setup | none, file at `data/app.db` | `npm install` (one package: `pg`, pinned) |
| Used for | local development, single small server | production on Render or Vercel, with Neon |
| Schema | `db/schema.sqlite.sql` | `db/schema.postgres.sql` |
| Search | FTS5 index + triggers | `to_tsvector('simple', …)` + GIN index |
| Created | automatically on first boot | automatically on first boot (`CREATE TABLE IF NOT EXISTS`) |

`GET /health` reports which backend is live. Both are covered by the test suites.

## Three ways to run it

| Entry point | Command | What it is |
|---|---|---|
| Local server | `npm start` | A normal Node HTTP server on `PORT` (default 3000). SQLite by default, Postgres when `DATABASE_URL` is set. |
| Render / any PaaS | `npm start` | The same server. Long-running, so uploads and a disk exist. |
| Vercel | `api/index.js` | A serverless function wrapping the same router (`src/serverless.js`). Postgres only, uploads off, boot runs once per warm instance. |

The Vercel path is an addition, not a rewrite: the pages, the API, the admin area and the
database layer are the same code. `vercel.json` rewrites every request to the function and
bundles the schema and seed files with it. On that host the filesystem is read-only, so
uploads answer with a clear message instead of pretending to save, and the admin form
offers links only.

## What is in the database

| Table | Rows | What it holds |
|---|---|---|
| `sections` | 5 | The five editor specialties |
| `categories` | 96 | 78 specialty categories from the brief + the 18 central library asset types |
| `software` | 15 | Premiere, After Effects, Resolve, Final Cut, CapCut, Photoshop, … used by the software filter |
| `resources` | 0 | The library itself — empty until you add real resources |
| `resource_files` | 0 | One row per download destination (Drive, Dropbox, direct link, uploaded file) |
| `messages` | 0 | Submissions from the About & Contact form |
| `settings` | 3 | Site name, tagline, admin password hash |

Full-text search uses SQLite FTS5 with triggers, so search stays in sync on every
insert, update and delete.

---

## Phase 2 content — Social Media & Reels (53 resources)

The section is populated with 53 real, licence-checked resources:

| Category | Resources |
|---|---|
| Social Media Fonts | 14 |
| Transitions · Sound Effects · Trending Music · Text Animations · Background Videos | 4 each |
| Intro & Outro Templates · Vertical Video Overlays | 3 each |
| Color Presets & LUTs · Motion Graphics · Captions & Subtitles · Premiere Pro Presets · After Effects Presets | 2 each |
| TikTok Templates · Trending Effects · Green Screen Assets | 1 each |
| Instagram Reels Templates · YouTube Shorts Templates | 0 (see below) |

Every entry was checked by hand before it was added:

- the URL was fetched and answered (48 direct 200s; 5 are behind bot walls — Pexels, Pixabay, ZapSplat — confirmed live through a browser fetch instead),
- the licence was read on the provider's own licence or terms page and written into the resource's licence field in plain words (commercial use, attribution, redistribution),
- nothing paid is re-hosted: every download points at the creator or vendor,
- no URL and no title appears twice.

Providers used: Mixkit, Pexels, Pixabay, Coverr, Google Fonts (SIL OFL), Lutify.me (CC BY-SA), DAEDAL (CC0), Enchanted Media, ZapSplat, Freesound, Free Music Archive, Uppbeat, CapCut, Freevisuals, Spotlight FX.

**Thin or empty on purpose:** Instagram Reels Templates and YouTube Shorts Templates have no entry — the only free, licence-clear vertical template library is CapCut's, already listed once under TikTok Templates. Green Screen Assets (1), TikTok Templates (1) and Trending Effects (1) are thin for the same reason: most green-screen and template packs are either paid or carry licences that forbid reuse.

Re-run the loader (idempotent — it skips anything already there):

```bash
node scripts/seed-social.mjs            # add --no-images to skip preview fetching
```

The dataset lives in `data/seed/social-media.js` so every entry can be reviewed, corrected or extended without touching the database by hand.

---

## Phase 3 content — Commercial & Brand Advertising Editor (56 resources)

The second section is filled from `data/seed/commercial.js`: 56 resources across all 20
categories the brief lists, every URL fetched before it was added, every licence read on
the provider's own page. 55 are free or freemium, 1 is a paid agency; nothing is uploaded
to this server (0 files), and all 56 links answered 200 at the time of the pass.

The library now loads per section: a section with no resources gets its dataset on boot,
a section that already has content is left alone (`src/content.js`).

## Payments

Premium resources and a subscription can be sold through EasyKash. With no
`EASYKASH_API_KEY` / `EASYKASH_HMAC_SECRET` the site works exactly as before and shows
"payments are not switched on". What the EasyKash API documents, what is built, and what
is deliberately left as a TODO is in [PAYMENTS.md](PAYMENTS.md).

## Pages

1. `/` Home
2. `/sections/social-media` Social Media & Reels Editor
3. `/sections/commercial` Commercial & Brand Advertising Editor
4. `/sections/youtube` YouTube & Content Creator Editor
5. `/sections/cinematic` Cinematic & Professional Editor
6. `/sections/ai` AI Video Editor Toolkit
7. `/resources` All Resources
8. `/free` Free Resources
9. `/premium` Premium Resources
10. `/search?q=…` Search results
11. `/admin` Admin dashboard
12. `/about` About & Contact

Each specialty also has one page per category (`/sections/cinematic/cinematic-luts`),
and every resource has its own page (`/resource/<slug>`). Plus `/sitemap.xml`,
`/robots.txt` and `/health`.

---

## Admin dashboard

- **Overview** — live counts: published, drafts, free, paid, links, broken links, messages.
- **Resources** — search, filter by status, edit, delete, paginated table.
- **Add / edit resource** — title, slug, summary, description, specialty, category,
  type, price (+ note), file format, file size, licence, official URL, download URL,
  preview image, tags, required software (multi-select), status, featured.
- **Extra download links** — unlimited links per resource, tagged Drive / Dropbox /
  direct / uploaded, each with its own format and size.
- **Upload** — real multipart upload to `uploads/`. Images become the preview,
  anything else becomes a download link.
- **Categories** — add, rename, delete (delete is blocked while resources use it).
- **Software** — add/remove entries in the software filter.
- **Link health** — sends a real request to every stored link and records the status
  code; broken links are flagged.
- **Messages** — contact form inbox with read/archive/delete.
- **Import / Export** — CSV or JSON bulk import (hundreds of rows at once, with a
  per-row error report and a downloadable CSV template), full JSON export as backup.
- **Settings** — site name, tagline, contact email, admin password.

---

## How the rules from the brief are enforced

- **No fake resources.** The shipped database has zero resources. Empty states are
  designed, not accidental.
- **No invented download links.** URLs are validated on save: only `http(s)` links or
  files actually uploaded to this server are accepted.
- **Links are checked before they matter.** The Link health tab records a real
  response per link; anything unreachable is marked broken.
- **Format, software and price are required information.** They are stored per
  resource and drive the public filters.
- **Paid files are not redistributed.** A paid resource points at its official
  store/creator URL; there is no upload path that pretends otherwise.

---

## Tests

Two suites, both run against a throwaway database, both green:

```bash
npm test                      # 105 HTTP-level checks, SQLite
npm run test:ui               # 15 browser checks, SQLite (needs Chrome)
npm run test:pg               # both suites against a real Postgres server
npm run test:vercel           # the same 105 checks through the serverless entry point
npm run test:seed-boot        # first boot on an empty database loads 53 resources, once
npm run shots                 # regenerates the screenshots
```

- `test-results.txt` / `test-results-postgres.txt` / `test-results-serverless.txt` — 105 passed, 0 failed on each path (SQLite, Postgres, serverless entry point). Covers every page, auth, validation,
  create/edit/delete, drafts, search, all filters, pagination, uploads, download
  tracking, link checking (live and dead), CSV/JSON import, export, contact form,
  settings, password change, escaping.
- `ui-test-results.txt` — 15 passed, 0 failed. Drives the real dashboard in Chrome:
  sign-in, create a resource through the form, verify it appears on the public site,
  search it, edit it, delete it, add a category, open every tab, mobile menu, no
  horizontal overflow, no JS errors.

The browser suites need Chrome and `puppeteer-core`; they were run with a temporary
install outside the project, which is why the app itself stays dependency-free.
`npm run test:pg` starts a throwaway Postgres (binaries from the `embedded-postgres`
package, installed outside the project) so the production database path is tested
against a real server rather than assumed to work.

---

## Project layout

```
vet/
├─ src/
│  ├─ server.js      HTTP server, routing, static files, /go/<id> download tracking
│  ├─ api.js         JSON API: resources, files, uploads, categories, software,
│  │                 link checks, messages, import/export, settings, password
│  ├─ pages.js       every page renderer
│  ├─ render.js      layout, sidebar, cards, filters, pagination, icons
│  ├─ db.js          SQLite access + query builder
│  ├─ seed.js        the 5 specialties, 96 categories, 15 software entries
│  └─ auth.js        scrypt password hashing + sessions
├─ db/schema.sqlite.sql   tables, indexes, FTS5 index and triggers
├─ db/schema.postgres.sql tables, indexes, GIN full-text index
├─ public/           css, js, favicon
├─ data/app.db       the database (already created and seeded)
├─ uploads/          uploaded files land here
├─ docs/screenshots/ screenshots of every main page and the dashboard
│                    (delivered separately as images; regenerate with `npm run shots`)
├─ scripts/          test.mjs, ui-test.mjs, test-pg.mjs, shots.mjs
├─ DEPLOY.md         Neon + Render setup, step by step
└─ package.json      one optional dependency (pg)
```

---

## Going public — what is needed from you

The chosen path (free): **Neon Postgres + Render free Web Service**. `DEPLOY.md` has the
exact settings, build command, start command and environment variables.

1. **Neon account** (free) — one Postgres database; copy its connection string.
2. **Render account** (free) — one Web Service, build `npm install`, start `npm start`,
   env `DATABASE_URL` + `ADMIN_PASSWORD`.
3. **A domain (optional).** Render gives you a free subdomain.
4. **No API keys.** No Drive, Dropbox, storage or AI keys are used: Drive/Dropbox links
   are pasted as URLs and nothing is authenticated.
5. **Change the admin password** after the first sign-in; Render serves HTTPS by default.

### About uploads

Uploads work and are served from `/uploads/`. They live on the server's disk. On a
host with a persistent disk they survive restarts; on an ephemeral free tier they
do not. The link-based path (Drive, Dropbox, direct URL) is therefore the primary
route and works everywhere. If you later want uploads that survive any host, that
is a storage bucket (Cloudflare R2 / S3) — it needs an account and API keys, and is
a Phase 2 item.

---

## Known limits (deliberate, Phase 1)

- The interface is in English because the brief's section and category names are
  English. Arabic/English switching is not built yet.
- No user accounts or comments: the site is a public library with one admin.
- No analytics and no rate limiting beyond the basics — add them with the host or
  a CDN when traffic justifies it.
- Search is keyword based (FTS5 with prefix matching), not semantic.
