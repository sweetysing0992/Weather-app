import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getWeatherFromSearchParams,
  searchLocations,
  WeatherServiceError,
} from './shared/weatherService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();

  app.get('/api/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (q.trim().length < 2) {
      res.json({ results: [] });
      return;
    }
    try {
      const results = await searchLocations(q, process.env);
      res.json({ results });
    } catch (err) {
      const status = err instanceof WeatherServiceError ? err.status : 502;
      const message = err instanceof Error ? err.message : 'Location search failed.';
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/weather', async (req, res) => {
    try {
      const params = new URLSearchParams();
      for (const [key, val] of Object.entries(req.query)) {
        if (typeof val === 'string') {
          params.set(key, val);
        }
      }
      const payload = await getWeatherFromSearchParams(params, process.env);
      res.json(payload);
    } catch (err) {
      const status = err instanceof WeatherServiceError ? err.status : 502;
      const message = err instanceof Error ? err.message : 'Unable to fetch weather details.';
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Skylens server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
