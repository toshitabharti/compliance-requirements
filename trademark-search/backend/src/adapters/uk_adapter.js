const SOURCE_NAME = 'UK IPO trademark register';

// GET /search?brand=X -> queries the live UK IPO register for word marks matching `brandName`.
//
// Not implemented in v1: the UK IPO has no public trademark search API. Ipsum (its former
// programmatic access point) was retired in Dec 2024; its announced replacement, "One IPO
// Search", had not shipped a public API as of this build. The public search UI at
// trademarks.ipo.gov.uk is CAPTCHA-gated, so scraping it would conflict with the PRD §7
// requirement to respect each registry's terms of service — this adapter intentionally does
// not attempt it. Re-check https://www.gov.uk/topic/intellectual-property for API availability,
// or plug in a licensed/manual data source, to enable live UK results.
export async function search(brandName) {
  return {
    status: 'unavailable',
    message:
      'UK IPO does not currently publish a public trademark search API, and its search UI is ' +
      'CAPTCHA-gated (scraping it was intentionally not implemented, per the PRD\'s requirement ' +
      'to respect registry terms of service). No live UK results are available in v1.',
    source: SOURCE_NAME,
    results: [],
  };
}
