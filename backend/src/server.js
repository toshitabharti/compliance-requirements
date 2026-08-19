import cors from 'cors';
import express from 'express';
import { router as requirementsRouter } from './routes/requirements.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/', requirementsRouter);

app.listen(PORT, () => {
  console.log(`Compliance requirements API listening on port ${PORT}`);
});
