// Regulatory sites confirmed to block plain server-side HTTP requests
// domain-wide (401/403 regardless of path or User-Agent) — see README
// §Data provenance for the two rounds these were found in. Entries whose
// source_url resolves to one of these hosts are seeded as
// fetch_status='manual_only' and skipped by the scheduled refresh job; they
// need a human to check them periodically instead.
//
// Note the two rounds: fcc.gov/csagroup.org/fda.gov/echa.europa.eu were
// caught during the initial URL-verification pass (blocked even Claude's
// own fetch tool). cpsc.gov looked fine in that pass but failed here, the
// first time this refresh job actually ran with a plain server-side HTTP
// client — a reminder that "worked when Claude checked it" isn't proof a
// deployed server can reach the same page; only a real run of this job is.
export const BLOCKED_HOSTS = new Set([
  'www.fcc.gov',
  'www.csagroup.org',
  'www.fda.gov',
  'echa.europa.eu',
  'www.cpsc.gov',
]);

export function isManualOnly(sourceUrl) {
  try {
    return BLOCKED_HOSTS.has(new URL(sourceUrl).hostname);
  } catch {
    return true;
  }
}
