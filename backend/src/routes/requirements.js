import { Router } from 'express';
import { db } from '../db.js';

export const router = Router();

const listCategories = db.prepare(
  'SELECT DISTINCT product_category FROM requirements ORDER BY product_category'
);
const listCountries = db.prepare(
  'SELECT DISTINCT country FROM requirements ORDER BY country'
);
const findRequirements = db.prepare(`
  SELECT id, product_category, country, requirement_name, requirement_description,
         regulatory_body, source_url, mandatory_or_recommended, last_verified_date, fetch_status
  FROM requirements
  WHERE product_category = ? AND country = ?
  ORDER BY mandatory_or_recommended ASC, requirement_name ASC
`);

// GET /requirements/options - distinct category/country values for populating dropdowns
router.get('/requirements/options', (req, res) => {
  const categories = listCategories.all().map((r) => r.product_category);
  const countries = listCountries.all().map((r) => r.country);
  res.json({ categories, countries });
});

// GET /requirements?product=X&country=Y
router.get('/requirements', (req, res) => {
  const { product, country } = req.query;

  if (!product || !country) {
    return res.status(400).json({
      error: 'Both "product" and "country" query parameters are required.',
    });
  }

  const results = findRequirements.all(product, country);
  res.json(results);
});
