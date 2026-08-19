import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DB_PATH = path.join(__dirname, 'test.db');

process.env.DB_PATH = TEST_DB_PATH;

let app;
let server;

before(async () => {
  if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);

  const { db } = await import('../src/db.js');
  const { isManualOnly } = await import('../src/blocked-hosts.js');
  const seedData = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'data', 'seed-data.json'), 'utf-8')
  );
  const insert = db.prepare(`
    INSERT INTO requirements
      (product_category, country, requirement_name, requirement_description,
       regulatory_body, source_url, mandatory_or_recommended, last_verified_date, fetch_status)
    VALUES
      (@product_category, @country, @requirement_name, @requirement_description,
       @regulatory_body, @source_url, @mandatory_or_recommended, @last_verified_date, @fetch_status)
  `);
  for (const row of seedData) {
    insert.run({ ...row, fetch_status: isManualOnly(row.source_url) ? 'manual_only' : 'automated' });
  }

  const express = (await import('express')).default;
  const cors = (await import('cors')).default;
  const { router } = await import('../src/routes/requirements.js');

  app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/', router);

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

function baseUrl() {
  return `http://127.0.0.1:${server.address().port}`;
}

test('returns 400 when product or country is missing', async () => {
  const res = await fetch(`${baseUrl()}/requirements`);
  assert.equal(res.status, 400);
});

test('returns known-correct results for Electronics + United States', async () => {
  const res = await fetch(`${baseUrl()}/requirements?product=Electronics&country=United%20States`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body));
  assert.ok(body.length > 0);
  const names = body.map((r) => r.requirement_name);
  assert.ok(names.includes('FCC Equipment Authorization (Part 15)'));
  for (const r of body) {
    assert.ok(r.source_url.startsWith('https://'));
    assert.ok(['Mandatory', 'Recommended'].includes(r.mandatory_or_recommended));
  }
});

test('returns known-correct results for Cosmetics + Germany', async () => {
  const res = await fetch(`${baseUrl()}/requirements?product=Cosmetics&country=Germany`);
  const body = await res.json();
  const names = body.map((r) => r.requirement_name);
  assert.ok(names.includes('EU Cosmetics Regulation (EC) No 1223/2009'));
});

test('returns empty array for a valid but non-matching combination', async () => {
  const res = await fetch(`${baseUrl()}/requirements?product=Nonexistent&country=Nowhere`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body, []);
});

test('options endpoint returns distinct categories and countries', async () => {
  const res = await fetch(`${baseUrl()}/requirements/options`);
  const body = await res.json();
  assert.ok(body.categories.includes('Toys'));
  assert.ok(body.countries.includes('United Kingdom'));
});
