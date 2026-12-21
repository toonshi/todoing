import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { authRouter } from './auth.js';
import { apiRouter } from './api.js';

const isProd = process.env.NODE_ENV === 'production';
const PgStore = connectPgSimple(session);

export function createApp() {
  const secret = process.env.SESSION_SECRET;
  if (isProd && !secret) throw new Error('SESSION_SECRET is not set');

  const app = express();
  app.set('trust proxy', 1); // Render terminates TLS in front of us; needed for secure cookies.
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '20kb' }));
  app.use(
    session({
      name: 'sid',
      store: new PgStore({ pool, tableName: 'session' }),
      secret: secret || 'dev-only-secret',
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, refreshed on activity
      },
    }),
  );

  app.get('/healthz', (req, res) => res.send('ok'));
  app.use('/api/auth', authRouter);
  app.use('/api', apiRouter);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // Serve the built React app. The shell holds no user data; the board loads it from the authenticated API.
  const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist, { index: false }));
    app.get('/{*splat}', (req, res) => res.sendFile('index.html', { root: dist }));
  }

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  return app;
}
