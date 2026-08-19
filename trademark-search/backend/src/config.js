// USPTO Open Data Portal API key, obtained via https://my.uspto.gov/ (personal account
// registration required — cannot be provisioned automatically). Unset in v1.
export const USPTO_API_KEY = process.env.USPTO_API_KEY || '';
export const USPTO_API_BASE_URL = process.env.USPTO_API_BASE_URL || 'https://api.uspto.gov';

// The exact search endpoint path could not be confirmed from this environment —
// developer.uspto.gov's API catalog/Swagger docs sit behind bot protection that blocked
// automated fetches during development. Confirm the current path against
// https://developer.uspto.gov/api-catalog before relying on the default below.
export const USPTO_SEARCH_PATH = process.env.USPTO_SEARCH_PATH || '/trademarks/v1/search';
