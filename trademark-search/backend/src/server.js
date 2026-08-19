import cors from 'cors';
import express from 'express';
import { router as searchRouter } from './routes/search.js';

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/', searchRouter);

app.listen(PORT, () => {
  console.log(`Trademark search API listening on port ${PORT}`);
});
