# Brand Trademark Search Tool (US + UK) — v1 / MVP

Lets a user enter a single brand/word name and get back a consolidated view of matching marks
in the US (USPTO) and UK (UK IPO) trademark registers, sourced from each registry's live data.
Built per the PRD's v1 scope: word-mark search only, US + UK only.

**This tool is a research starting point, not legal advice or a clearance opinion.** See "Data
access status" below — as shipped, it does not yet return live results from either registry.

## Stack

- **Backend:** Node.js + Express — `GET /search?brand=X` fans out to a US adapter and a UK
  adapter in parallel and returns a combined JSON response. No database (per PRD §8 — live
  lookups only, no pre-seeded data).
- **Frontend:** React (Vite) — single text input + submit, two results tables (US / UK),
  disclaimer banner, loading state.

## Project layout

```
backend/
  src/
    server.js              Express app entry point
    routes/search.js       GET /search?brand=X — fans out to both adapters
    adapters/
      us_adapter.js         USPTO Trademark Search / ODP API integration
      uk_adapter.js          UK IPO integration (stubbed — see below)
      types.js               JSDoc for the shared TrademarkResult / JurisdictionResult shape
    config.js                Env var handling (USPTO_API_KEY, etc.)
  test/
    search.test.js          API tests (node:test)
frontend/
  src/
    App.jsx                 Form + per-jurisdiction results + disclaimer banner
    App.css
```

## Running locally

**Backend** (defaults to port 3002):

```bash
cd backend
npm install
npm start      # or `npm run dev` for auto-restart on change
```

**Frontend** (defaults to port 5173/5174, proxies `/search` to `localhost:3002`):

```bash
cd frontend
npm install
npm run dev
```

**Backend tests:**

```bash
cd backend
npm test
```

## API

`GET /search?brand=<name>` → `400` if `brand` is missing/blank, otherwise:

```json
{
  "query_brand_name": "Acme",
  "retrieved_at": "2026-08-19T12:00:00.000Z",
  "jurisdictions": {
    "US": { "status": "unavailable", "message": "...", "source": "...", "results": [] },
    "UK": { "status": "unavailable", "message": "...", "source": "...", "results": [] }
  }
}
```

Each jurisdiction's `status` is one of:

- `ok` — live results returned, `results` is a `TrademarkResult[]` (empty array = confirmed no
  matches, not "not checked")
- `unavailable` — no live data source is currently wired up for this jurisdiction (see below);
  `message` explains why and what's needed to enable it
- `error` — a live lookup was attempted and failed; `message` carries the underlying error

The frontend renders `unavailable` and `error` states distinctly from a genuine empty result set,
per the PRD's success criterion that "no matches found" must never read as a false "you're clear"
signal.

## Data access status — read before using this for real decisions

Per the PRD's own step 1 ("confirm access path for each jurisdiction... resolve before writing
adapter code") and §7 ("no LLM-generated or inferred data in v1 — every field must trace to a
registry record"), this build does **not** fabricate or seed trademark data. Instead:

- **US (USPTO):** The USPTO does publish an official Trademark Search / Open Data Portal API,
  but it requires a personal `my.uspto.gov` account and an API key — this could not be
  provisioned in this build environment. `backend/src/adapters/us_adapter.js` is wired against
  the documented auth flow (`USPTO_API_KEY`, `USPTO_API_BASE_URL`, `USPTO_SEARCH_PATH` env vars)
  and will attempt a real lookup once a key is set, but **the exact search endpoint path/response
  schema was not independently confirmed** — developer.uspto.gov's API catalog and Swagger docs
  were behind bot protection that blocked automated fetches during development. Confirm the
  current path against https://developer.uspto.gov/api-catalog before relying on it, and adjust
  `USPTO_SEARCH_PATH` / the response-mapping in `normalize()` if it differs.
- **UK (UK IPO):** The UK IPO has no public trademark search API as of this build. Ipsum (its
  former programmatic access point) was retired in December 2024; its announced replacement,
  "One IPO Search," had not shipped a public API. Its public search UI
  (`trademarks.ipo.gov.uk`) is CAPTCHA-gated, so — per the PRD §7 requirement that fallback
  scraping "must respect each site's terms of service" — `uk_adapter.js` does not attempt
  scraping and always reports `unavailable`. Re-check UK IPO API availability, or plug in a
  licensed/manual data source, to enable live UK results.

**Before shipping this to real users:** obtain and configure a USPTO API key, confirm the search
endpoint/response schema against current docs, and resolve a UK data source (API once available,
or a ToS-compliant/licensed alternative) — the app is structurally ready to plug either in without
changing the route or frontend contract.

## What's implemented vs. PRD build order

1. ✅ Repo structure + shared `TrademarkResult` schema
2. ⏳ US adapter — wired to the documented USPTO auth flow, but not live-tested (no API key
   available in this environment; endpoint path unconfirmed — see above)
3. ⏳ UK adapter — intentionally stubbed; no public API exists and scraping was ruled out (see
   above)
4. ✅ Backend API that fans out to both adapters in parallel and normalizes results
5. ✅ Minimal frontend form + two results tables
6. ✅ Frontend wired to backend (Vite dev proxy; adjust for production hosting)
7. ✅ Disclaimer/citation UI treatment (banner + per-row source links + distinct
   unavailable/error/no-match states)
8. ⏳ Stretch: trademark-class filtering, phonetic/similar-name matching, CSV export — not
   implemented

## Open questions (from PRD, still open)

- API access vs. scraping for each jurisdiction — resolved for now as "neither is available
  without further setup"; revisit once a USPTO API key is obtained and/or UK IPO ships a public
  API.
- How to handle "similar but not identical" names (plurals, common misspellings) — exact match
  only in v1; no fuzzy matching implemented.
- How to represent multi-class filings clearly in a simple table — currently a comma-joined list
  in one column; untested against real multi-class data.
- Response time for live dual-registry lookups — a loading state is implemented; whether a
  spinner is sufficient vs. needing async/polling is untested without live adapters.
