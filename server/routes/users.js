import { broadcastBoardUpdate } from '../events.js';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import {
  formatPublicUser,
  hashPassword,
  pickAvatarColor,
  requireAdmin,
  requireAuth,
} from '../auth.js';
import { isValidUsername, normalizeUsername } from './auth.js';

export function createUsersRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const includeInactive = req.query.includeInactive === '1' && req.user.role === 'admin';
    const sql = includeInactive
      ? 'SELECT * FROM users ORDER BY display_name ASC'
      : 'SELECT * FROM users WHERE is_active = 1 ORDER BY display_name ASC';
    const rows = db.prepare(sql).all();
    res.json({ users: rows.map(formatPublicUser) });
  });

  router.post('/', requireAdmin, (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const displayName = String(req.body?.displayName || '').trim();
    const password = String(req.body?.password || '');
    const role = req.body?.role === 'admin' ? 'admin' : 'member';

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

    const existing = db.prepare('SELECT 1 FROM users WHERE username = ?').get(username);
    if (existing) {
      return res.status(409).json({ error: 'Username sudah dipakai anggota lain.' });
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const avatarColor = pickAvatarColor(username);

    db.prepare(
      `INSERT INTO users (id, username, display_name, password_hash, role, avatar_color, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(id, username, displayName, passwordHash, role, avatarColor, now);

    broadcastBoardUpdate('workspace', { type: 'users_changed' });
    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    res.status(201).json({ user: formatPublicUser(created) });
  });

  router.patch('/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Anggota tidak ditemukan.' });
    }

    const updates = [];
    const params = [];
    let revokeSessions = false;

    if (req.body?.canAccessCompanyMgmt !== undefined) {
      if (typeof req.body.canAccessCompanyMgmt !== 'boolean') return res.status(400).json({ error: 'Izin harus boolean.' });
      updates.push('can_access_company_mgmt = ?');
      params.push(Number(req.body.canAccessCompanyMgmt));
    }

    if (req.body?.displayName !== undefined) {
      const displayName = String(req.body.displayName).trim();
      if (displayName.length < 2 || displayName.length > 60) {
        return res.status(400).json({ error: 'Nama tampilan harus 2–60 karakter.' });
      }
      updates.push('display_name = ?');
      params.push(displayName);
    }

    if (req.body?.role !== undefined) {
      const role = req.body.role === 'admin' ? 'admin' : 'member';
      if (id === req.user.id && role !== 'admin') {
        return res.status(400).json({ error: 'Anda tidak dapat menurunkan role Admin milik Anda sendiri.' });
      }
      updates.push('role = ?');
      params.push(role);
    }

    if (req.body?.isActive !== undefined) {
      const isActive = Boolean(req.body.isActive);
      if (id === req.user.id && !isActive) {
        return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
      }
      updates.push('is_active = ?');
      params.push(isActive ? 1 : 0);
      if (!isActive) revokeSessions = true;
    }

    if (req.body?.password !== undefined && req.body.password !== '') {
      const password = String(req.body.password);
      if (password.length < 8) {
        return res.status(400).json({ error: 'Password baru minimal 8 karakter.' });
      }
      updates.push('password_hash = ?');
      params.push(hashPassword(password));
      revokeSessions = true;
    }

    if (updates.length === 0) {
      return res.json({ user: formatPublicUser(existing) });
    }

    params.push(id);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    if (revokeSessions) {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    }

    broadcastBoardUpdate('workspace', { type: 'permissions_changed' });
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    res.json({ user: formatPublicUser(updated) });
  });

  return router;
}
