import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { config } from './config.js';
import { apiRouter } from './routes.js';

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server / curl / Netlify reverse-proxy requests without an Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      if (config.corsOrigins.includes(origin) || config.corsOrigins.includes('*')) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.use(express.json({ limit: '256kb' }));

app.use('/api', apiRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled API error:', err.message);
  if (err.message.includes('CORS')) {
    res.status(403).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(config.port, '0.0.0.0', () => {
  console.log(`DealLens API listening on http://0.0.0.0:${config.port}`);
  console.log(`Allowed CORS origins: ${config.corsOrigins.join(', ')}`);
});
