import { Router } from 'express';
import { db } from '../db.js';

export const router = Router();

const listPending = db.prepare(`
  SELECT rq.id, rq.requirement_id, rq.checked_at, rq.previous_hash, rq.new_hash, rq.note,
         r.requirement_name, r.product_category, r.country, r.source_url, r.regulatory_body
  FROM review_queue rq
  JOIN requirements r ON r.id = rq.requirement_id
  WHERE rq.status = 'pending'
  ORDER BY rq.checked_at DESC
`);
const getPending = db.prepare(`SELECT * FROM review_queue WHERE id = ? AND status = 'pending'`);
const setStatus = db.prepare(`UPDATE review_queue SET status = ? WHERE id = ?`);
const touchVerifiedDate = db.prepare(`UPDATE requirements SET last_verified_date = ? WHERE id = ?`);

// GET /review-queue - pending source changes/fetch failures awaiting human review
router.get('/review-queue', (req, res) => {
  res.json(listPending.all());
});

// POST /review-queue/:id/approve - confirms the source change is fine;
// marks the underlying requirement as freshly verified today
router.post('/review-queue/:id/approve', (req, res) => {
  const item = getPending.get(req.params.id);
  if (!item) return res.status(404).json({ error: 'No pending review item with that id.' });

  setStatus.run('approved', item.id);
  touchVerifiedDate.run(new Date().toISOString().slice(0, 10), item.requirement_id);
  res.json({ status: 'approved' });
});

// POST /review-queue/:id/reject - dismisses a false-positive flag (e.g. a
// noisy page change unrelated to the requirement) without touching last_verified_date
router.post('/review-queue/:id/reject', (req, res) => {
  const item = getPending.get(req.params.id);
  if (!item) return res.status(404).json({ error: 'No pending review item with that id.' });

  setStatus.run('rejected', item.id);
  res.json({ status: 'rejected' });
});
