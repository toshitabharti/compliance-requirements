# Compliance & Trademark Research Tools

This repo hosts two independent v1/MVP tools, each built from its own PRD:

- **[Cross-Border Compliance Requirements Tool](#cross-border-compliance-requirements-tool-v1--mvp)**
  (`backend/`, `frontend/`) — documented below.
- **[Brand Trademark Search Tool (US + UK)](trademark-search/README.md)**
  (`trademark-search/`) — see its own README for stack, API, and data-access status.

---

## Cross-Border Compliance Requirements Tool (v1 / MVP)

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
  "source_url": "https://www.fcc.gov/oet/ea/",
  "mandatory_or_recommended": "Mandatory",
  "last_verified_date": "2026-08-19"
}
```

## Data provenance — read before using this for real decisions

The seed dataset (`backend/data/seed-data.json`) was drafted by an LLM
(Claude) from general regulatory knowledge, **not** pulled live from
government sources in this environment (outbound network access to
`.gov`/`.gov.uk`/`europa.eu` domains was blocked in the sandbox this was
built in). The requirement names, regulatory bodies, and general
descriptions are drawn from well-established, long-standing regulatory
frameworks (FCC Part 15, CPSIA, EU RoHS/CE marking, EU Cosmetics Regulation
1223/2009, MoCRA, etc.), but per the PRD (`§7 Data Sourcing Strategy`):

> Do NOT present ungrounded LLM output directly to end users as
> authoritative. Every LLM-generated entry must be human-reviewed before
> going live.

**Before shipping this to real users:**
1. Have a human click through every `source_url` and confirm it resolves to
   the described page (a few URL paths — especially the EU Commission's
   `single-market-economy.ec.europa.eu` and UK `gov.uk` guidance pages — are
   reconstructed from memory and are the most likely to have shifted).
2. Confirm each requirement's description against the primary source text.
3. Update `last_verified_date` to the date of actual human verification, not
   the seed-generation date currently in the file.

The `last_verified_date` field currently reflects when the draft entry was
generated, not a confirmed human review. The frontend disclaimer banner
("This is a starting point for research, not legal advice...") is the
primary user-facing safeguard called for in the PRD and is always visible.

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
