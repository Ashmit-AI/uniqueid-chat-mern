import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { createCorsOptions } from './config/cors.js';
import authRoutes from './routes/authRoutes.js';
import chatRoutes from './routes/chatRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(cors(createCorsOptions()));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true, service: 'uniqueid-chat-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/chat', chatRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  const shouldServeClient =
    process.env.SERVE_CLIENT === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.SERVE_CLIENT !== 'false');
  const clientIndexPath = path.join(clientDistDir, 'index.html');

  if (shouldServeClient && fs.existsSync(clientIndexPath)) {
    app.use(express.static(clientDistDir));
    app.get('*', (_req, res) => {
      res.sendFile(clientIndexPath);
    });
  } else {
    app.use((_req, res) => {
      res.status(404).json({ error: 'Route not found' });
    });
  }

  app.use((err, _req, res, _next) => {
    if (err?.name === 'ValidationError') {
      const firstIssue = Object.values(err.errors)[0];
      return res.status(400).json({ error: firstIssue?.message || 'Validation failed' });
    }
    const statusCode = err.statusCode || 500;
    if (statusCode >= 500) {
      console.error('Unhandled server error:', err);
    }
    return res.status(statusCode).json({
      error: statusCode >= 500 ? 'Internal server error' : err.message,
    });
  });

  return app;
}
