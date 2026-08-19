# Cross-Border Compliance Requirements Tool (v1 / MVP)

Lets a seller pick a product category and a destination country and get back a
sourced, consolidated list of applicable compliance requirements. Built per
the PRD's v1 scope: 3 product categories (Electronics, Toys, Cosmetics) x 4
countries (United States, Canada, United Kingdom, Germany).

**This tool is a research starting point, not legal advice.** See "Data
provenance" below before using this for real shipping decisions.

## Stack

- **Backend:** Node.js + Express + SQLite (`better-sqlite3`) — `GET /requirements?product=X&country=Y`
- **Frontend:** React (Vite) — category/country form + results table + review queue
- **Data seeding:** `backend/data/seed-data.json` loaded by `backend/src/seed.js`
- **Scheduled refresh:** `node-cron` job (`backend/src/scheduler.js`) that re-checks
  every automatable source weekly and flags changes for human review — see
  "Live refresh" below.

## Project layout

```
backend/
  src/
    server.js          Express app entry point; also starts the weekly scheduler
    routes/requirements.js
    routes/review.js    Review-queue endpoints (GET/approve/reject)
    db.js               SQLite connection + schema bootstrap
    schema.sql
    seed.js              Loads seed-data.json into the database
    blocked-hosts.js     Domains known to reject automated fetches -> manual_only
    refresh.js           Fetches each automated source, diffs it, flags changes
    scheduler.js          Wires refresh.js into a weekly cron schedule
  data/
    seed-data.json       Hand-curated seed dataset (20 requirements)
  test/
    requirements.test.js API tests (node:test), incl. known-correct cases
    refresh.test.js      Refresh/diff/review-queue logic (network calls injected)
frontend/
  src/
    App.jsx              Search view + review-queue view + disclaimer banner
    App.css
```

## Running locally

**Backend** (defaults to port 3001):

```bash
cd backend
npm install
npm run seed   # populates backend/data/compliance.db from seed-data.json
npm start      # or `npm run dev` for auto-restart on change
```

**Frontend** (defaults to port 5173, proxies `/requirements` to `localhost:3001`):

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:5173.

**Backend tests:**

```bash
cd backend
npm test
```

**Run the source-refresh check manually** (the scheduler runs this automatically
every Monday 03:00 UTC while `npm start` is running; this lets you trigger it
on demand):

```bash
cd backend
npm run refresh
```

## Live refresh

Instead of only trusting `last_verified_date` from the last time a human
re-checked every source by hand, a scheduled job re-fetches each **automated**
source weekly, hashes its text content, and compares it to the hash from the
last check.

- **No change detected** → nothing happens; the stored hash updates so the
  next check has a fresh baseline.
- **Content changed** → a row is added to the review queue
  (`GET /review-queue`, or the "Review queue" tab in the frontend). The
  underlying requirement is **not** updated automatically — `last_verified_date`
  only moves once a human calls `POST /review-queue/:id/approve` (or the
  frontend's Approve button). Reject dismisses a false positive without
  touching the requirement.
- **Fetch fails** (network error, or the host blocks the request) → also
  flagged into the review queue with an explanatory note, so a failing source
  surfaces instead of silently going stale.
- Sources marked `fetch_status: "manual_only"` are skipped entirely by the
  job — see the blocked-host list below.

This is a real, working version of the "scheduled refresh" approach
recommended over fetching live on every search: search stays instant because
it always reads the local database, and no automated change reaches a user
without a human approving it first — this is compliance guidance, so nothing
publishes unattended.

**Known limitation:** the change-detection diff is a naive full-page text
hash, not a parser tuned to each source. It's cheap and source-agnostic, but
it can false-positive on a page's non-substantive changes (nav links,
footers, embedded counters) — treat a flagged item as "worth a human look,"
not "confirmed changed."

## API

`GET /requirements?product=<category>&country=<country>`
Returns a JSON array of matching `Requirement` objects (empty array if none match).

`GET /requirements/options`
Returns `{ categories: string[], countries: string[] }` for populating the form dropdowns from whatever is actually in the database.

`GET /review-queue`
Returns pending source-change/fetch-failure flags awaiting human review (see "Live refresh" below).

`POST /review-queue/:id/approve`
Marks a flagged change as reviewed and stamps the underlying requirement's `last_verified_date` as today.

`POST /review-queue/:id/reject`
Dismisses a flagged change as a false positive; does not touch `last_verified_date`.

### Requirement object

```json
{
  "id": 1,
  "product_category": "Electronics",
  "country": "United States",
  "requirement_name": "FCC Equipment Authorization (Part 15)",
  "requirement_description": "...",
  "regulatory_body": "Federal Communications Commission (FCC)",
  "source_url": "https://www.fcc.gov/engineering-technology/laboratory-division/general/equipment-authorization",
  "mandatory_or_recommended": "Mandatory",
  "last_verified_date": "2026-08-19",
  "fetch_status": "manual_only"
}
```

`fetch_status` is `"automated"` for sources the scheduled refresh job checks on
its own, or `"manual_only"` for sources whose host is known to block
server-side requests outright (see `backend/src/blocked-hosts.js`) — those
stay on the same human-verification process used to build this dataset.

## Data provenance — read before using this for real decisions

The seed dataset (`backend/data/seed-data.json`) was originally drafted by an
LLM (Claude) from general regulatory knowledge. It has since had a
verification pass (2026-08-19) where every `source_url` was fetched or
corroborated against live regulatory-body search results:

- **10 of 20** URLs resolved directly and their content was confirmed to
  match the cited `requirement_name`/`requirement_description`.
- **6 of 20** URLs had moved (404) and were updated to the current live page
  on the same regulatory body's site: ISED wireless certification, CSA Group
  certification, the UK Radio Equipment Regulations 2017 and Toys (Safety)
  Regulations 2011 `gov.uk` publication pages, the Health Canada toys
  industry guide, and the UK cosmetics SCPN notification service (the old
  `gov.uk/guidance/cosmetic-products-regulations-uk` guidance page no longer
  exists; the live SCPN service page covers the same Responsible
  Person/notification requirement).
- **5 of 20** URLs (fcc.gov, csagroup.org, fda.gov ×2, echa.europa.eu) sit
  behind bot-protection that returns 403/401 to automated fetches
  domain-wide, regardless of path. These could not be fetched directly in
  this environment, so they were instead corroborated via targeted web
  search (title + content snippets matching the cited requirement) and
  updated to the most specific/current page found. **A human should still
  click through these manually** before treating them as fully confirmed:
  FCC Equipment Authorization, CSA Group certification, FDA MoCRA Cosmetics
  Direct, FDA Cosmetic Labeling, and ECHA REACH.
- One description was corrected for accuracy: the UK Toys (Safety)
  Regulations 2011 entry used "responsible person" (a cosmetics-regulation
  term); the toys regulation's actual language is "manufacturer or their
  authorised representative."

`last_verified_date` reflects this verification pass (2026-08-19) for every
entry. The frontend disclaimer banner ("This is a starting point for
research, not legal advice...") remains the primary user-facing safeguard
and is always visible regardless of verification status.

**Important correction, found only once the live-refresh job actually ran
against these sources:** the two CPSC.gov entries (CPSIA, ASTM F963) fetched
fine when checked by hand during this verification pass, but fail with a 403
when requested by a plain server-side HTTP client — confirmed with `curl`
using both no User-Agent and a full browser User-Agent string, so it isn't a
header issue. **"Fetches fine when a human (or Claude's own tools) checks it"
is not proof a deployed server can reach the same page** — only running the
actual refresh job is. `backend/src/blocked-hosts.js` now includes cpsc.gov,
bringing the real count to **7 of 20 entries across 5 blocked domains** that
are `fetch_status: "manual_only"` and need periodic human re-checks — not the
4 domains this was originally scoped around. Assume this list can grow further
the same way; the review queue's fetch-failure flagging (see "Live refresh"
below) is the safety net for a source that stops responding after this was
written.

**Still worth doing before treating this as fully authoritative:**
1. Manually click through the 5 bot-protected domains' URLs listed above.
2. Let the scheduled refresh job run for a few weeks and review what it
   flags — that's now the mechanism for catching further drift, replacing
   the "no mechanism yet" gap noted below.

## What's implemented vs. PRD build order

1. ✅ Repo structure + data model/schema
2. ✅ Backend API against hand-seeded dataset, with automated tests
3. ✅ Minimal frontend form + results table
4. ✅ Frontend wired to backend (Vite dev proxy; adjust for production hosting)
5. ✅ Disclaimer/citation UI treatment (banner + per-row source links + status badges)
6. ⏳ Expand dataset — only the PRD's initial 3 categories x 4 countries are seeded (20 requirements); broader coverage and product sub-categories are future work
7. ⏳ Stretch: CSV export, caching, search/filter — not implemented

Beyond the original v1 scope: a scheduled weekly refresh job now re-checks
every automatable source and routes changes through a human review queue
before anything goes live (see "Live refresh" above) — this was originally
scoped as a deliberate v1 non-goal, then built as a follow-up once the seed
data was verified.

## Open questions (from PRD, still open)

- Sub-category granularity (e.g. "Electronics" spans radios, batteries, plugged-in appliances with different rules) is not yet modeled — v1 treats each category as a single bucket.
- ~~No mechanism yet for detecting when underlying regulations change~~ — the
  scheduled refresh job now covers this for 13 of 20 sources. Still open: no
  named owner for the review queue (see the Live Refresh Roadmap's "decisions
  we need" list — cadence, ownership, and a legal read on scraping terms of
  use are unresolved), and the 7 manual-only sources have no automated
  reminder cadence of their own yet.
- No defined data-maintenance owner/cadence for keeping `last_verified_date`
  current for the manual-only sources specifically.
