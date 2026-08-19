CREATE TABLE IF NOT EXISTS requirements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_category TEXT NOT NULL,
  country TEXT NOT NULL,
  requirement_name TEXT NOT NULL,
  requirement_description TEXT NOT NULL,
  regulatory_body TEXT NOT NULL,
  source_url TEXT NOT NULL,
  mandatory_or_recommended TEXT NOT NULL CHECK (mandatory_or_recommended IN ('Mandatory', 'Recommended')),
  last_verified_date TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_requirements_category_country
  ON requirements (product_category, country);
