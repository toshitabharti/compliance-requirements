import { USPTO_API_KEY, USPTO_API_BASE_URL, USPTO_SEARCH_PATH } from '../config.js';

const SOURCE_NAME = 'USPTO Trademark Search API (developer.uspto.gov / Open Data Portal)';

// GET /search?brand=X -> queries the live USPTO register for word marks matching `brandName`.
// Per PRD §7: no LLM-generated or inferred data — every field must trace to a registry record.
// Returns { status: 'ok'|'unavailable'|'error', message, source, results: TrademarkResult[] }.
export async function search(brandName) {
  if (!USPTO_API_KEY) {
    return {
      status: 'unavailable',
      message:
        'USPTO API key not configured. Register a USPTO.gov account at https://my.uspto.gov/, ' +
        'obtain an Open Data Portal API key, and set the USPTO_API_KEY env var (confirming ' +
        'USPTO_SEARCH_PATH against the current Swagger docs) to enable live US results.',
      source: SOURCE_NAME,
      results: [],
    };
  }

  const url = new URL(USPTO_SEARCH_PATH, USPTO_API_BASE_URL);
  url.searchParams.set('q', brandName);

  try {
    const res = await fetch(url, {
      headers: { 'X-API-KEY': USPTO_API_KEY, Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`USPTO API responded ${res.status}`);
    }
    const data = await res.json();
    return { status: 'ok', message: null, source: SOURCE_NAME, results: normalize(data, brandName) };
  } catch (err) {
    return {
      status: 'error',
      message: `USPTO lookup failed: ${err.message}`,
      source: SOURCE_NAME,
      results: [],
    };
  }
}

// Maps raw ODP response records to the shared TrademarkResult shape (see adapters/types.js).
// Field names are provisional pending confirmation of the live response schema.
function normalize(data, brandName) {
  const records = Array.isArray(data?.results) ? data.results : [];
  const retrieved_at = new Date().toISOString();
  return records.map((r, i) => ({
    id: `US-${r.serialNumber ?? i}`,
    query_brand_name: brandName,
    country: 'US',
    mark_name: r.markLiteralElement ?? r.mark ?? '',
    status: r.status ?? 'unknown',
    owner_name: r.owner ?? '',
    filing_date: r.filingDate ?? null,
    registration_date: r.registrationDate ?? null,
    trademark_classes: r.classes ?? [],
    source_url: r.serialNumber
      ? `https://tsdr.uspto.gov/#caseNumber=${r.serialNumber}&caseType=SERIAL_NO`
      : null,
    retrieved_at,
  }));
}
