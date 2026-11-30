import { createDatabase } from './db.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '127.0.0.1';
const dbPath = process.env.DB_PATH || './data/mks-board.db';
const sessionTtlHours = Number(process.env.SESSION_TTL_HOURS || 168);
const isProduction = process.env.NODE_ENV === 'production';
const appOrigin = process.env.APP_ORIGIN || (isProduction ? '' : 'http://127.0.0.1:5173');
const allowedOrigins = appOrigin ? [appOrigin] : [];
const isSecure = appOrigin.startsWith('https://');

const db = createDatabase(dbPath);
const { app, eventBus } = createApp(db, {
  allowedOrigins,
  sessionTtlHours,
  isSecure,
  serveStatic: isProduction,
});

const server = app.listen(port, host, () => {
  console.log(`MKS Board server listening on http://${host}:${port} (${isProduction ? 'production' : 'development'})`);
});

function shutdown() {
  eventBus.closeAll();
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
