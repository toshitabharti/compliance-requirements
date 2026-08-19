CREATE TABLE IF NOT EXISTS requirements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_category TEXT NOT NULL,
  country TEXT NOT NULL,
  requirement_name TEXT NOT NULL,
  requirement_description TEXT NOT NULL,
  regulatory_body TEXT NOT NULL,
  source_url TEXT NOT NULL,
  mandatory_or_recommended TEXT NOT NULL CHECK (mandatory_or_recommended IN ('Mandatory', 'Recommended')),
  last_verified_date TEXT NOT NULL,
  fetch_status TEXT NOT NULL DEFAULT 'automated' CHECK (fetch_status IN ('automated', 'manual_only')),
  content_hash TEXT
);

CREATE INDEX IF NOT EXISTS idx_requirements_category_country
  ON requirements (product_category, country);

-- Populated by the scheduled refresh job (backend/src/refresh.js) whenever a
-- source page's content changes since the last check. Nothing here updates
-- a live requirement automatically — a human approves or rejects via
-- POST /review-queue/:id/approve|reject before last_verified_date moves.
CREATE TABLE IF NOT EXISTS review_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requirement_id INTEGER NOT NULL REFERENCES requirements(id),
  checked_at TEXT NOT NULL,
  previous_hash TEXT,
  new_hash TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_review_queue_status ON review_queue (status);
