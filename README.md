# Cross-Border Compliance Requirements Tool (v1 / MVP)

Lets a seller pick a product category and a destination country and get back a
sourced, consolidated list of applicable compliance requirements. Built per
the PRD's v1 scope: 3 product categories (Electronics, Toys, Cosmetics) x 4
countries (United States, Canada, United Kingdom, Germany).

**This tool is a research starting point, not legal advice.** See "Data
provenance" below before using this for real shipping decisions.

## Stack

- **Backend:** Node.js + Express + SQLite (`better-sqlite3`) — `GET /requirements?product=X&country=Y`
- **Frontend:** React (Vite) — category/country form + results table
- **Data seeding:** `backend/data/seed-data.json` loaded by `backend/src/seed.js`

## Project layout

```
backend/
  src/
    server.js          Express app entry point
    routes/requirements.js
    db.js               SQLite connection + schema bootstrap
    schema.sql
    seed.js              Loads seed-data.json into the database
  data/
    seed-data.json       Hand-curated seed dataset (20 requirements)
  test/
    requirements.test.js API tests (node:test), incl. known-correct cases
frontend/
  src/
    App.jsx              Form + results table + disclaimer banner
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

## API

`GET /requirements?product=<category>&country=<country>`
Returns a JSON array of matching `Requirement` objects (empty array if none match).

`GET /requirements/options`
Returns `{ categories: string[], countries: string[] }` for populating the form dropdowns from whatever is actually in the database.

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
  "last_verified_date": "2026-08-19"
}
```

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
- **4 of 20** URLs (fcc.gov, csagroup.org, fda.gov ×2, echa.europa.eu) sit
  behind bot-protection that returns 403/401 to automated fetches
  domain-wide, regardless of path. These could not be fetched directly in
  this environment, so they were instead corroborated via targeted web
  search (title + content snippets matching the cited requirement) and
  updated to the most specific/current page found. **A human should still
  click through these four manually** before treating them as fully
  confirmed: FCC Equipment Authorization, CSA Group certification, FDA
  MoCRA Cosmetics Direct, and ECHA REACH.
- One description was corrected for accuracy: the UK Toys (Safety)
  Regulations 2011 entry used "responsible person" (a cosmetics-regulation
  term); the toys regulation's actual language is "manufacturer or their
  authorised representative."

`last_verified_date` reflects this verification pass (2026-08-19) for every
entry. The frontend disclaimer banner ("This is a starting point for
research, not legal advice...") remains the primary user-facing safeguard
and is always visible regardless of verification status.

**Still worth doing before treating this as fully authoritative:**
1. Manually click through the 4 bot-protected URLs listed above.
2. Re-run this verification periodically — regulations and page URLs both
   drift over time, and the PRD explicitly scopes ongoing monitoring out of
   v1 (see "Open questions" below).

## What's implemented vs. PRD build order

1. ✅ Repo structure + data model/schema
2. ✅ Backend API against hand-seeded dataset, with automated tests
3. ✅ Minimal frontend form + results table
4. ✅ Frontend wired to backend (Vite dev proxy; adjust for production hosting)
5. ✅ Disclaimer/citation UI treatment (banner + per-row source links + status badges)
6. ⏳ Expand dataset — only the PRD's initial 3 categories x 4 countries are seeded (20 requirements); broader coverage and product sub-categories are future work
7. ⏳ Stretch: CSV export, caching, search/filter — not implemented

## Open questions (from PRD, still open)

- Sub-category granularity (e.g. "Electronics" spans radios, batteries, plugged-in appliances with different rules) is not yet modeled — v1 treats each category as a single bucket.
- No mechanism yet for detecting when underlying regulations change (PRD explicitly scopes this out of v1).
- No defined data-maintenance owner/cadence for keeping `last_verified_date` current.
