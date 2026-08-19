import cors from 'cors';
import express from 'express';
import { router as requirementsRouter } from './routes/requirements.js';
import { router as reviewRouter } from './routes/review.js';
import { startScheduler } from './scheduler.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/', requirementsRouter);
app.use('/', reviewRouter);

app.listen(PORT, () => {
  console.log(`Compliance requirements API listening on port ${PORT}`);
});

if (process.env.DISABLE_SCHEDULER !== 'true') {
  startScheduler();
}
