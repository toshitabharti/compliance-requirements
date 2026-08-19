/**
 * @typedef {Object} TrademarkResult
 * @property {string} id
 * @property {string} query_brand_name
 * @property {'US'|'UK'} country
 * @property {string} mark_name
 * @property {string} status - e.g. live, dead, pending, registered, opposed
 * @property {string} owner_name
 * @property {string|null} filing_date
 * @property {string|null} registration_date
 * @property {number[]} trademark_classes - e.g. [25, 35]
 * @property {string|null} source_url
 * @property {string} retrieved_at - timestamp of the real-time lookup
 */

/**
 * @typedef {Object} JurisdictionResult
 * @property {'ok'|'unavailable'|'error'} status
 * @property {string|null} message
 * @property {string} source
 * @property {TrademarkResult[]} results
 */

export {};
