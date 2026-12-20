# Deploying VIDEO EDITOR ULTIMATE TOOLKIT

Target setup: **Neon Postgres** (free) + **Render free Web Service**.
Total cost: $0. Time: about 15 minutes.

The app runs on SQLite locally with no setup. On Render it runs on Postgres, chosen
automatically by the `DATABASE_URL` environment variable.

---

## Step 1 — Create the Postgres database (Neon)

1. Go to <https://neon.tech> and sign up (GitHub or Google is fastest).
2. **Create project** → name it `video-editor-toolkit`, pick the region closest to your
   users (for Egypt: `AWS eu-central-1` Frankfurt or `eu-west-2` London).
3. On the project dashboard open **Connect** and copy the connection string. It looks like:

   ```
   postgresql://neondb_owner:AbC123...@ep-cool-name-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```

   Use the **direct** (non-pooled) string. Keep `?sslmode=require` — the app turns on TLS
   for Neon hosts automatically.

You do not need to create any tables. The app creates the schema and seeds the five
specialties, 96 categories and 15 software entries the first time it boots against an
empty database.

---

## Step 2 — Deploy the code (Render)

1. Push this folder to a GitHub repository (private is fine).
2. Go to <https://render.com> → **New** → **Web Service** → connect the repository.
3. Use exactly these settings:

   | Setting | Value |
   |---|---|
   | **Runtime** | Node |
   | **Build command** | `npm install` |
   | **Start command** | `npm start` |
   | **Health check path** | `/health` |
   | **Instance type** | Free |

4. Add the environment variables:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | the Neon connection string from step 1 |
   | `ADMIN_PASSWORD` | a password you choose, at least 12 characters |
   | `NODE_VERSION` | `22.24.0` |

   `ADMIN_PASSWORD` is only read when the database has no admin password yet, i.e. on the
   very first boot. If you leave it out, the app generates one and prints it once in the
   Render logs (`[admin] initial password: …`). You can change it later in **Admin → Settings**.

5. **Create Web Service**. The first deploy builds, boots, creates the schema, seeds the
   taxonomy and starts serving.

6. Open the URL Render gives you (`https://your-service.onrender.com`), then `/admin`.

---

## Step 3 — After the first deploy

- **The content loads itself.** On first boot against an empty database the app
  creates the schema, seeds the taxonomy and loads the curated resources
  (`src/content.js`). Nothing to run by hand — and nothing to run in a shell,
  because a **free Render web service has no Shell and no SSH** (Render docs,
  "SSH and Shell Access": Free web service ❌ ❌). This database was already filled
  during setup, so the first deploy simply connects to a populated library.
  Set `AUTO_SEED=0` if you ever want an empty library to stay empty.

- Sign in at `/admin` and **change the admin password** (Settings tab).
- Add one real resource and open its page to confirm the whole path works.
- Optional: add your own domain in Render → Settings → Custom Domains.

---

## Things that behave differently on the free tier

| Topic | What happens | What to do |
|---|---|---|
| **Idle sleep** | A free Render service sleeps after ~15 minutes without traffic; the next request takes 30–60 s to wake. | Normal for the free tier. Upgrade later if it matters. |
| **Uploads** | The disk is ephemeral: files uploaded through the admin disappear on every deploy or restart. | Use a Drive / Dropbox / direct URL as the primary link (the form is built for that). The upload box warns about this. Permanent uploads need an object store (S3 / Cloudflare R2) — a later step. |
| **Database limits** | Neon free: 0.5 GB storage, scales to zero after inactivity (first query after a pause takes a second or two). | Fine for thousands of resources. |
| **Build minutes** | Render free includes 750 build minutes/month. | Normal use is far below that. |

---

## Running against Postgres locally (optional)

```bash
npm install                                   # installs the one optional dependency, pg
DATABASE_URL="postgres://user:pass@localhost:5432/vet" npm start
```

To run the test suite against a real Postgres server:

```bash
(cd /tmp/pgenv && npm i embedded-postgres)    # throwaway Postgres binaries, not a project dependency
npm run test:pg                               # 100 HTTP + 15 browser checks against Postgres
npm test                                      # same suite against SQLite
```

---

## Which database is it using?

`GET /health` reports it:

```json
{ "ok": true, "backend": "postgres", "uptime": 12.3 }
```

`backend` is `postgres` when `DATABASE_URL` is set, otherwise `sqlite`.

---

## Notes on the Postgres implementation

- One dependency only: `pg` (pinned in `optionalDependencies`). Everything else is Node's
  standard library.
- The schema lives in `db/schema.postgres.sql` and is applied with `CREATE TABLE IF NOT
  EXISTS` on every boot, so it is safe to redeploy.
- Search uses Postgres full-text search (`to_tsvector('simple', …)`) with a GIN index; on
  SQLite it uses FTS5. Same behaviour, same fields, both tested.
- Timestamps are stored as `TIMESTAMPTZ` and normalised to ISO strings on read, so the
  templates and JSON API behave identically on both backends.
