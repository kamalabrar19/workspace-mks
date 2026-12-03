import { WORKSPACE_THEMES } from '../../shared/workspaceThemes.js';
import { broadcastBoardUpdate } from '../events.js';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../db.js';
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSession,
  deleteSessionByToken,
  formatPublicUser,
  getUserFromRequest,
  hashPassword,
  parseCookies,
  pickAvatarColor,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from '../auth.js';

export function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function isValidUsername(username) {
  return /^[a-z0-9._-]{3,32}$/.test(username);
}

export function createAuthRouter(db, { sessionTtlHours = 168, isSecure = false } = {}) {
  const router = Router();

  router.patch('/preferences', requireAuth(db), (req, res) => {
    const uiTheme = req.body?.uiTheme;
    if (!WORKSPACE_THEMES.some(theme => theme.id === uiTheme)) return res.status(400).json({ error: 'Pilih salah satu dari lima tema workspace.' });
    db.prepare('UPDATE users SET ui_theme=? WHERE id=?').run(uiTheme, req.user.id);
    broadcastBoardUpdate('workspace', { type: 'preferences_changed' });
    res.json({ user: formatPublicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)) });
  });

  router.get('/status', (req, res) => {
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
    const user = getUserFromRequest(db, req);
    res.json({
      needsSetup: count === 0,
      user,
    });
  });

  router.post('/setup', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const displayName = String(req.body?.displayName || '').trim();
    const password = String(req.body?.password || '');

    if (!isValidUsername(username)) {
      return res.status(400).json({
        error: 'Username harus 3–32 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung).',
      });
    }
    if (displayName.length < 2 || displayName.length > 60) {
      return res.status(400).json({ error: 'Nama tampilan harus 2–60 karakter.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password minimal 8 karakter.' });
    }

    try {
      const createdUser = withTransaction(db, () => {
        const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
        if (count > 0) {
          const err = new Error('Setup awal sudah selesai. Silakan login.');
          err.statusCode = 409;
          throw err;
        }

        const id = randomUUID();
        const now = new Date().toISOString();
        const passwordHash = hashPassword(password);
        if(username !== 'xangabe') throw Object.assign(new Error('Akun awal harus xangabe.'),{status:400});
        const avatarColor = pickAvatarColor(username);

        db.prepare(
          `INSERT INTO users (id, username, display_name, password_hash, role, avatar_color, is_active, created_at)
           VALUES (?, ?, ?, ?, 'admin', ?, 1, ?)`
        ).run(id, username, displayName, passwordHash, avatarColor, now);

        return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      });

      const session = createSession(db, createdUser.id, sessionTtlHours);
      setSessionCookie(res, session.token, session.expiresAt, isSecure);
      res.status(201).json({ user: formatPublicUser(createdUser) });
    } catch (err) {
      if (err.statusCode === 409) {
        return res.status(409).json({ error: err.message });
      }
      throw err;
    }
  });

  router.post('/login', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi.' });
    }

    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Username atau password salah.' });
    }
    if (!row.is_active) {
      return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Admin.' });
    }

    const session = createSession(db, row.id, sessionTtlHours);
    setSessionCookie(res, session.token, session.expiresAt, isSecure);
    res.json({ user: formatPublicUser(row) });
  });

  router.post('/logout', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    deleteSessionByToken(db, cookies[SESSION_COOKIE]);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get('/me', requireAuth(db), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
