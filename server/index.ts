import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initDatabase } from './db.js';
import { registerAuthRoutes } from './auth.js';
import { registerAdsManagerRoutes } from './routes/adsManager.js';
import { registerAdEngineRoutes } from './routes/adEngine.js';
import { registerBillingRoutes } from './routes/billing.js';
import { registerSdkRoute } from './routes/sdk.js';

const app = express();
const PORT = Number(process.env.PORT || 4100);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

initDatabase();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'hacklab-ads', timestamp: new Date().toISOString() });
});

registerAuthRoutes(app);
registerAdsManagerRoutes(app);
registerAdEngineRoutes(app);
registerBillingRoutes(app);
registerSdkRoute(app);

app.listen(PORT, () => {
  console.log(`[hacklab-ads] API & Ad Engine running on http://localhost:${PORT}`);
});
