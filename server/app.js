import { createCompanyRouter } from './routes/company.js';
import { createHomeRouter } from './routes/home.js';
import { workspaceControls } from './routes/workspace.js';
import { calendarRouter } from './routes/calendar.js';
import { requireAuth } from './auth.js';
import express from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireSameOrigin } from './auth.js';
import { createBoardEventBus } from './events.js';
import { createAuthRouter } from './routes/auth.js';
import { createUsersRouter } from './routes/users.js';
import { createBoardsRouter } from './routes/boards.js';
import { createListsRouter } from './routes/lists.js';
import { createCardsRouter } from './routes/cards.js';
import { createLabelsRouter } from './routes/labels.js';
import { createStickersRouter } from './routes/stickers.js';
import { createDueRouter } from './routes/due.js';
import { createChecklistsRouter } from './routes/checklists.js';
import { createCommentsRouter } from './routes/comments.js';

export function createApp(db, options = {}) {
  const {
    allowedOrigins = [],
    sessionTtlHours = 168,
    isSecure = false,
    serveStatic = false,
    distDir = fileURLToPath(new URL('../dist', import.meta.url)),
  } = options;

  const app = express();
  const eventBus = createBoardEventBus();

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use('/api', requireSameOrigin(allowedOrigins));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });


  app.use('/api/auth', createAuthRouter(db, { sessionTtlHours, isSecure }));
  workspaceControls(app,db,eventBus,options.now);
  app.use('/api/company', createCompanyRouter(db, eventBus));
  app.use('/api/home', createHomeRouter(db, eventBus));
  app.use('/api/calendar', calendarRouter(db, eventBus));
  app.use('/api/users', createUsersRouter(db));
  app.use('/api/boards', createBoardsRouter(db, eventBus));
  app.use('/api', createListsRouter(db, eventBus));
  app.use('/api', createCardsRouter(db, eventBus));
  app.use('/api', createLabelsRouter(db, eventBus));
  app.use('/api', createStickersRouter(db, eventBus));
  app.use('/api', createDueRouter(db, eventBus));
  app.use('/api', createChecklistsRouter(db, eventBus));
  app.use('/api', createCommentsRouter(db, eventBus));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (serveStatic && existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(resolve(distDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[server error]', err);
    res.status(500).json({ error: 'Terjadi kesalahan internal server.' });
  });

  return { app, eventBus };
}

