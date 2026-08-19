import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { isManualOnly } from './blocked-hosts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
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

const seedAll = db.transaction((rows) => {
  db.prepare('DELETE FROM review_queue').run();
  db.prepare('DELETE FROM requirements').run();
  for (const row of rows) {
    insert.run({ ...row, fetch_status: isManualOnly(row.source_url) ? 'manual_only' : 'automated' });
  }
});

seedAll(seedData);

console.log(`Seeded ${seedData.length} requirements into the database.`);
