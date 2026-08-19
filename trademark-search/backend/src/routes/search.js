import { Router } from 'express';
import { search as searchUS } from '../adapters/us_adapter.js';
import { search as searchUK } from '../adapters/uk_adapter.js';

export const router = Router();

// GET /search?brand=X - fans out to the US and UK adapters in parallel and returns
// a combined, per-jurisdiction result (see adapters/types.js for the shared shape).
router.get('/search', async (req, res) => {
  const brand = (req.query.brand || '').trim();

  if (!brand) {
    return res.status(400).json({ error: 'Query parameter "brand" is required.' });
  }

  const [US, UK] = await Promise.all([searchUS(brand), searchUK(brand)]);

  res.json({
    query_brand_name: brand,
    retrieved_at: new Date().toISOString(),
    jurisdictions: { US, UK },
  });
});
