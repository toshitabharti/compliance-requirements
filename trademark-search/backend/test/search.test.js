import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';

let server;

before(async () => {
  delete process.env.USPTO_API_KEY;

  const express = (await import('express')).default;
  const cors = (await import('cors')).default;
  const { router } = await import('../src/routes/search.js');

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/', router);

  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
});

after(() => {
  server?.close();
});

function baseUrl() {
  return `http://127.0.0.1:${server.address().port}`;
}

test('returns 400 when brand is missing', async () => {
  const res = await fetch(`${baseUrl()}/search`);
  assert.equal(res.status, 400);
});

test('returns 400 when brand is blank', async () => {
  const res = await fetch(`${baseUrl()}/search?brand=%20%20`);
  assert.equal(res.status, 400);
});

test('fans out to both jurisdictions and echoes the query', async () => {
  const res = await fetch(`${baseUrl()}/search?brand=Acme`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.query_brand_name, 'Acme');
  assert.ok(body.retrieved_at);
  assert.ok(body.jurisdictions.US);
  assert.ok(body.jurisdictions.UK);
});

test('US jurisdiction reports unavailable without an API key configured', async () => {
  const res = await fetch(`${baseUrl()}/search?brand=Acme`);
  const body = await res.json();
  assert.equal(body.jurisdictions.US.status, 'unavailable');
  assert.deepEqual(body.jurisdictions.US.results, []);
  assert.match(body.jurisdictions.US.message, /API key/);
});

test('UK jurisdiction reports unavailable (no public UK IPO API in v1)', async () => {
  const res = await fetch(`${baseUrl()}/search?brand=Acme`);
  const body = await res.json();
  assert.equal(body.jurisdictions.UK.status, 'unavailable');
  assert.deepEqual(body.jurisdictions.UK.results, []);
});

test('an "unavailable" jurisdiction never reports as a false "no matches" result', async () => {
  const res = await fetch(`${baseUrl()}/search?brand=Acme`);
  const body = await res.json();
  for (const j of Object.values(body.jurisdictions)) {
    if (j.status === 'unavailable') {
      assert.notEqual(j.status, 'ok');
      assert.ok(j.message, 'unavailable status must carry an explanatory message');
    }
  }
});
