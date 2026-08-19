import crypto from 'node:crypto';
import { db } from './db.js';

// Naive full-page text diff: strips tags/scripts/styles and hashes what's
// left. It catches "this page changed" cheaply without a custom parser per
// source, but it's not immune to false positives from non-substantive
// changes (nav links, footers, embedded timestamps or counters). Treat a
// flagged entry as "worth a human look," not "confirmed changed."
function extractText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashText(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

const listAutomated = db.prepare(
  `SELECT id, requirement_name, source_url, content_hash FROM requirements WHERE fetch_status = 'automated'`
);
const updateHash = db.prepare(`UPDATE requirements SET content_hash = ? WHERE id = ?`);
const findPending = db.prepare(
  `SELECT id FROM review_queue WHERE requirement_id = ? AND status = 'pending'`
);
const insertReview = db.prepare(`
  INSERT INTO review_queue (requirement_id, checked_at, previous_hash, new_hash, note)
  VALUES (@requirement_id, @checked_at, @previous_hash, @new_hash, @note)
`);

// Checks every automated source once, flagging changes into review_queue
// instead of touching the live requirement. Injectable fetchImpl/log make
// this testable without hitting the network.
export async function runRefresh({ fetchImpl = fetch, log = console.log } = {}) {
  const rows = listAutomated.all();
  const results = { checked: 0, changed: 0, failed: 0, skippedDuplicate: 0 };

  for (const row of rows) {
    results.checked += 1;
    const checkedAt = new Date().toISOString();

    let newHash = null;
    let note = null;

    try {
      const res = await fetchImpl(row.source_url, {
        headers: { 'User-Agent': 'compliance-requirements-tool/1.0 (+scheduled source check)' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      newHash = hashText(extractText(await res.text()));

      if (row.content_hash && row.content_hash !== newHash) {
        results.changed += 1;
        note = `Source content changed for "${row.requirement_name}" — review before treating as re-verified.`;
      }
    } catch (err) {
      results.failed += 1;
      note = `Fetch failed: ${err.message}`;
    }

    if (note) {
      if (findPending.get(row.id)) {
        results.skippedDuplicate += 1;
      } else {
        insertReview.run({
          requirement_id: row.id,
          checked_at: checkedAt,
          previous_hash: row.content_hash,
          new_hash: newHash,
          note,
        });
      }
      log(`[refresh] ${newHash ? 'CHANGED' : 'FAILED'}: ${row.requirement_name} (${row.source_url})`);
    }

    // Always advance the baseline on a successful fetch, changed or not —
    // otherwise every future run re-diffs against the same stale hash and
    // re-flags a change we already surfaced.
    if (newHash) updateHash.run(newHash, row.id);
  }

  return results;
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  runRefresh().then((results) => {
    console.log(
      `Refresh complete: ${results.checked} checked, ${results.changed} changed, ` +
        `${results.failed} failed, ${results.skippedDuplicate} already pending review.`
    );
    process.exit(0);
  });
}
