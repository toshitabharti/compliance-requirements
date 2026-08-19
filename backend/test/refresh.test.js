import assert from 'node:assert/strict';
import { test, before, beforeEach, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DB_PATH = path.join(__dirname, 'refresh-test.db');

process.env.DB_PATH = TEST_DB_PATH;

let db;
let runRefresh;
let app;
let server;

function fakeFetch(text, { ok = true, status = 200 } = {}) {
  return async () => ({ ok, status, text: async () => text });
}

before(async () => {
  if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);

  ({ db } = await import('../src/db.js'));
  ({ runRefresh } = await import('../src/refresh.js'));

  const express = (await import('express')).default;
  const cors = (await import('cors')).default;
  const { router: requirementsRouter } = await import('../src/routes/requirements.js');
  const { router: reviewRouter } = await import('../src/routes/review.js');

  app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/', requirementsRouter);
  app.use('/', reviewRouter);

  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
});

after(() => {
  server?.close();
  for (const suffix of ['', '-wal', '-shm']) {
    const f = TEST_DB_PATH + suffix;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
});

// `db` is assigned inside before(), but this closure only reads it once a
// test actually calls insertRequirement(), by which point before() has run.
function insertRequirement(row) {
  return db
    .prepare(
      `INSERT INTO requirements
        (product_category, country, requirement_name, requirement_description,
         regulatory_body, source_url, mandatory_or_recommended, last_verified_date, fetch_status)
       VALUES (@product_category, @country, @requirement_name, @requirement_description,
         @regulatory_body, @source_url, @mandatory_or_recommended, @last_verified_date, @fetch_status)`
    )
    .run(row);
}

beforeEach(() => {
  db.exec('DELETE FROM review_queue; DELETE FROM requirements;');
});

function baseUrl() {
  return `http://127.0.0.1:${server.address().port}`;
}

const BASE_ROW = {
  product_category: 'Electronics',
  country: 'United States',
  requirement_name: 'Test Requirement',
  requirement_description: 'A test requirement.',
  regulatory_body: 'Test Body',
  source_url: 'https://example.com/rule',
  mandatory_or_recommended: 'Mandatory',
  last_verified_date: '2026-01-01',
};

test('first run on a new requirement just records a baseline hash, no review flagged', async () => {
  const info = insertRequirement({ ...BASE_ROW, fetch_status: 'automated' });
  const results = await runRefresh({ fetchImpl: fakeFetch('<html><body>Rule text v1</body></html>') });

  assert.equal(results.checked, 1);
  assert.equal(results.changed, 0);
  const row = db.prepare('SELECT content_hash FROM requirements WHERE id = ?').get(info.lastInsertRowid);
  assert.ok(row.content_hash);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM review_queue').get().n, 0);
});

test('a changed source is flagged into the review queue, not applied automatically', async () => {
  const info = insertRequirement({ ...BASE_ROW, fetch_status: 'automated' });

  await runRefresh({ fetchImpl: fakeFetch('<html><body>Rule text v1</body></html>') });
  const beforeVerifiedDate = db
    .prepare('SELECT last_verified_date FROM requirements WHERE id = ?')
    .get(info.lastInsertRowid).last_verified_date;

  const results = await runRefresh({ fetchImpl: fakeFetch('<html><body>Rule text v2 — updated</body></html>') });

  assert.equal(results.changed, 1);
  const afterVerifiedDate = db
    .prepare('SELECT last_verified_date FROM requirements WHERE id = ?')
    .get(info.lastInsertRowid).last_verified_date;
  assert.equal(afterVerifiedDate, beforeVerifiedDate, 'refresh must not touch last_verified_date itself');

  const pending = db.prepare('SELECT * FROM review_queue WHERE status = ?').all('pending');
  assert.equal(pending.length, 1);
  assert.equal(pending[0].requirement_id, info.lastInsertRowid);
});

test('manual_only sources are never fetched', async () => {
  insertRequirement({ ...BASE_ROW, source_url: 'https://www.fda.gov/cosmetics', fetch_status: 'manual_only' });

  let called = false;
  const results = await runRefresh({
    fetchImpl: async () => {
      called = true;
      return { ok: true, status: 200, text: async () => '' };
    },
  });

  assert.equal(called, false);
  assert.equal(results.checked, 0);
});

test('a fetch failure is flagged for review with an explanatory note', async () => {
  insertRequirement({ ...BASE_ROW, fetch_status: 'automated' });
  const results = await runRefresh({ fetchImpl: fakeFetch('', { ok: false, status: 403 }) });

  assert.equal(results.failed, 1);
  const pending = db.prepare('SELECT * FROM review_queue WHERE status = ?').all('pending');
  assert.equal(pending.length, 1);
  assert.match(pending[0].note, /HTTP 403/);
});

test('repeated failures do not pile up duplicate pending entries', async () => {
  insertRequirement({ ...BASE_ROW, fetch_status: 'automated' });
  await runRefresh({ fetchImpl: fakeFetch('', { ok: false, status: 500 }) });
  const results = await runRefresh({ fetchImpl: fakeFetch('', { ok: false, status: 500 }) });

  assert.equal(results.skippedDuplicate, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM review_queue').get().n, 1);
});

test('approving a review item stamps last_verified_date and clears it from the queue', async () => {
  const info = insertRequirement({ ...BASE_ROW, fetch_status: 'automated' });
  await runRefresh({ fetchImpl: fakeFetch('<html><body>v1</body></html>') });
  await runRefresh({ fetchImpl: fakeFetch('<html><body>v2</body></html>') });

  const pendingRes = await fetch(`${baseUrl()}/review-queue`);
  const pending = await pendingRes.json();
  assert.equal(pending.length, 1);
  assert.equal(pending[0].requirement_name, 'Test Requirement');

  const approveRes = await fetch(`${baseUrl()}/review-queue/${pending[0].id}/approve`, { method: 'POST' });
  assert.equal(approveRes.status, 200);

  const today = new Date().toISOString().slice(0, 10);
  const row = db.prepare('SELECT last_verified_date FROM requirements WHERE id = ?').get(info.lastInsertRowid);
  assert.equal(row.last_verified_date, today);

  const stillPendingRes = await fetch(`${baseUrl()}/review-queue`);
  assert.deepEqual(await stillPendingRes.json(), []);
});

test('rejecting a review item clears it without touching last_verified_date', async () => {
  const info = insertRequirement({ ...BASE_ROW, fetch_status: 'automated' });
  await runRefresh({ fetchImpl: fakeFetch('<html><body>v1</body></html>') });
  await runRefresh({ fetchImpl: fakeFetch('<html><body>v2</body></html>') });

  const pending = await (await fetch(`${baseUrl()}/review-queue`)).json();
  const rejectRes = await fetch(`${baseUrl()}/review-queue/${pending[0].id}/reject`, { method: 'POST' });
  assert.equal(rejectRes.status, 200);

  const row = db.prepare('SELECT last_verified_date FROM requirements WHERE id = ?').get(info.lastInsertRowid);
  assert.equal(row.last_verified_date, BASE_ROW.last_verified_date);
});

test('approving an unknown review id returns 404', async () => {
  const res = await fetch(`${baseUrl()}/review-queue/999999/approve`, { method: 'POST' });
  assert.equal(res.status, 404);
});
