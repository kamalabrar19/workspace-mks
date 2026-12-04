import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { ensureDefaultBoardLabels, withTransaction } from '../db.js';
import { POSITION_STEP } from '../ordering.js';
import {
  canAccessBoard,
  canManageBoard,
  formatPublicUser,
  requireAuth,
} from '../auth.js';
import {
  formatActivityRow,
  formatLabelRow,
  hydrateCards,
} from '../cardData.js';

export const BOARD_BACKGROUNDS = [
  'ocean',
  'slate',
  'emerald',
  'sunset',
  'indigo',
  'rose',
  'amber',
  'midnight',
];

function formatBoardSummary(row) {
  return {
    id: row.id,
    title: row.title,
    background: row.background,
    visibility: row.visibility,
    createdBy: row.created_by,
    createdAt: row.created_at,
    isStarred: Boolean(row.is_starred),
    listCount: Number(row.list_count || 0),
    progress: Number(row.progress || 0),
    cardCount: Number(row.card_count || 0),
  };
}

export function getBoardDetailPayload(db, boardId, currentUserId) {
  const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(boardId);
  if (!board) return null;

  ensureDefaultBoardLabels(db, boardId);

  const star = db
    .prepare('SELECT 1 FROM board_stars WHERE board_id = ? AND user_id = ?')
    .get(boardId, currentUserId);

  const lists = db
    .prepare(
      `SELECT id, board_id, title, position, created_at, is_report_trigger
       FROM lists
       WHERE board_id = ? AND is_archived = 0
       ORDER BY position ASC, created_at ASC`
    )
    .all(boardId)
    .map((l) => ({
      id: l.id,
      boardId: l.board_id,
      title: l.title,
      isReportTrigger: Boolean(l.is_report_trigger),
      position: l.position,
      createdAt: l.created_at,
    }));

  const cards = db
    .prepare(
      `SELECT *
       FROM cards
       WHERE board_id = ? AND is_archived = 0
       ORDER BY position ASC, created_at ASC`
    )
    .all(boardId);

  const formattedCards = hydrateCards(db, cards);

  const labels = db
    .prepare(
      `SELECT id, board_id, name, color, position
       FROM board_labels
       WHERE board_id = ?
       ORDER BY position ASC, name ASC`
    )
    .all(boardId)
    .map(formatLabelRow);

  const members = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.role, u.avatar_color, u.is_active, u.created_at, bm.role AS board_role
       FROM board_members bm
       JOIN users u ON u.id = bm.user_id
       WHERE bm.board_id = ? AND u.is_active = 1
       ORDER BY u.display_name ASC`
    )
    .all(boardId)
    .map((m) => ({
      ...formatPublicUser(m),
      boardRole: m.board_role,
    }));

  const activities = db
    .prepare(
      `SELECT ba.*, u.username, u.display_name, u.avatar_color
       FROM board_activities ba
       JOIN users u ON u.id = ba.user_id
       WHERE ba.board_id = ?
       ORDER BY ba.created_at DESC
       LIMIT 40`
    )
    .all(boardId)
    .map(formatActivityRow);

  return {
    board: {
      id: board.id,
      title: board.title,
      background: board.background,
      visibility: board.visibility,
      createdBy: board.created_by,
      createdAt: board.created_at,
      isStarred: Boolean(star),
    },
    lists,
    cards: formattedCards,
    members,
    labels,
    activities,
  };
}

export function createBoardsRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const rows = db
      .prepare(
        `SELECT b.*,
          EXISTS(SELECT 1 FROM board_stars bs WHERE bs.board_id = b.id AND bs.user_id = ?) AS is_starred,
          (SELECT COUNT(*) FROM lists l WHERE l.board_id = b.id AND l.is_archived = 0) AS list_count,
          (SELECT COUNT(*) FROM cards c WHERE c.board_id = b.id AND c.is_archived = 0) AS card_count,
          (SELECT round(avg(CASE WHEN l.is_report_trigger=1 THEN 100 WHEN l.stage='in progress' THEN 50 WHEN l.stage='for review' THEN 75 WHEN l.stage IN ('done','daily report') THEN 100 ELSE 0 END)) FROM cards c JOIN lists l ON c.list_id=l.id WHERE c.board_id=b.id AND c.is_archived=0 AND l.is_archived=0) AS progress
         FROM boards b
         WHERE b.is_archived = 0
           AND (
             ? OR b.visibility = 'team'
             OR b.created_by = ?
             OR EXISTS(SELECT 1 FROM board_members bm WHERE bm.board_id = b.id AND bm.user_id = ?)
           )
         ORDER BY is_starred DESC, b.created_at DESC`
      )
      .all(req.user.id, Number(req.user.username === 'owner' || (req.user.username === 'xangabe' && req.user.role === 'admin')), req.user.id, req.user.id);

    res.json({ boards: rows.map(row => ({ ...formatBoardSummary(row), canManage: req.user.username !== 'owner' && canManageBoard(db, row, req.user) })) });
  });

  router.post('/', (req, res) => {
    const title = String(req.body?.title || '').trim();
    const background = BOARD_BACKGROUNDS.includes(req.body?.background)
      ? req.body.background
      : 'ocean';
    const visibility = req.body?.visibility === 'private' ? 'private' : 'team';
    const createDefaultLists = req.body?.createDefaultLists !== false;

    if (title.length < 1 || title.length > 80) {
      return res.status(400).json({ error: 'Judul board harus 1–80 karakter.' });
    }

    const boardId = randomUUID();
    const now = new Date().toISOString();

    withTransaction(db, () => {
      db.prepare(
        `INSERT INTO boards (id, title, background, visibility, created_by, is_archived, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`
      ).run(boardId, title, background, visibility, req.user.id, now);

      db.prepare(
        `INSERT INTO board_members (board_id, user_id, role) VALUES (?, ?, 'owner')`
      ).run(boardId, req.user.id);

      ensureDefaultBoardLabels(db, boardId);

      if (createDefaultLists) {
        const defaults = ['TO DO', 'ON PROGRESS', 'FOR REVIEW', 'COMPLETED'];
        const insertList = db.prepare(
          `INSERT INTO lists (id, board_id, title, position, is_archived, created_at,stage,is_report_trigger)
           VALUES (?, ?, ?, ?, 0, ?,?,?)`
        );
        defaults.forEach((listTitle, idx) => {
          insertList.run(randomUUID(), boardId, listTitle, (idx + 1) * POSITION_STEP, now,['to do','in progress','for review','daily report'][idx],Number(idx===3));
        });
      }
    });

    eventBus.broadcastBoardUpdate(boardId, { type: 'board_created' });
    const detail = getBoardDetailPayload(db, boardId, req.user.id);
    res.status(201).json(detail);
  });

  router.get('/:id', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan atau Anda tidak memiliki akses.' });
    }
    res.json(getBoardDetailPayload(db, board.id, req.user.id));
  });

  router.patch('/:id', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }
    if (!canManageBoard(db, board, req.user)) {
      return res.status(403).json({ error: 'Hanya pembuat board atau Admin yang dapat mengubah pengaturan board.' });
    }

    const updates = [];
    const params = [];

    if (req.body?.title !== undefined) {
      const title = String(req.body.title).trim();
      if (title.length < 1 || title.length > 80) {
        return res.status(400).json({ error: 'Judul board harus 1–80 karakter.' });
      }
      updates.push('title = ?');
      params.push(title);
    }

    if (req.body?.background !== undefined) {
      if (!BOARD_BACKGROUNDS.includes(req.body.background)) {
        return res.status(400).json({ error: 'Pilihan background tidak valid.' });
      }
      updates.push('background = ?');
      params.push(req.body.background);
    }

    if (req.body?.visibility !== undefined) {
      const visibility = req.body.visibility === 'private' ? 'private' : 'team';
      updates.push('visibility = ?');
      params.push(visibility);
    }

    if (updates.length > 0) {
      params.push(board.id);
      db.prepare(`UPDATE boards SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      eventBus.broadcastBoardUpdate(board.id, {
        type: 'board_updated',
        actorId: req.user.id,
        actorName: req.user.displayName,
        summary: 'mengubah pengaturan board',
      });
    }

    res.json(getBoardDetailPayload(db, board.id, req.user.id));
  });

  router.post('/:id/star', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    const existing = db
      .prepare('SELECT 1 FROM board_stars WHERE board_id = ? AND user_id = ?')
      .get(board.id, req.user.id);

    if (existing) {
      db.prepare('DELETE FROM board_stars WHERE board_id = ? AND user_id = ?').run(board.id, req.user.id);
      return res.json({ isStarred: false });
    }

    db.prepare('INSERT INTO board_stars (board_id, user_id, created_at) VALUES (?, ?, ?)').run(
      board.id,
      req.user.id,
      new Date().toISOString()
    );
    res.json({ isStarred: true });
  });

  router.post('/:id/members', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }
    if (!canManageBoard(db, board, req.user)) {
      return res.status(403).json({ error: 'Hanya pembuat board atau Admin yang dapat menambah anggota.' });
    }

    const userId = String(req.body?.userId || '').trim();
    const targetUser = db.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(userId);
    if (!targetUser) {
      return res.status(404).json({ error: 'Anggota tim tidak ditemukan.' });
    }

    db.prepare(
      `INSERT OR IGNORE INTO board_members (board_id, user_id, role) VALUES (?, ?, 'member')`
    ).run(board.id, userId);

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'board_members_updated',
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menambahkan ${targetUser.display_name} ke board`,
    });
    res.status(201).json(getBoardDetailPayload(db, board.id, req.user.id));
  });

  router.delete('/:id/members/:userId', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }
    if (!canManageBoard(db, board, req.user)) {
      return res.status(403).json({ error: 'Hanya pembuat board atau Admin yang dapat menghapus anggota.' });
    }
    if (req.params.userId === board.created_by) {
      return res.status(400).json({ error: 'Pembuat board tidak dapat dihapus dari board.' });
    }

    db.prepare('DELETE FROM board_members WHERE board_id = ? AND user_id = ?').run(
      board.id,
      req.params.userId
    );
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'board_members_updated',
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: 'memperbarui anggota board',
    });
    res.json(getBoardDetailPayload(db, board.id, req.user.id));
  });

  router.get('/:id/activities', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }
    const activities = db
      .prepare(
        `SELECT ba.*, u.username, u.display_name, u.avatar_color
         FROM board_activities ba
         JOIN users u ON u.id = ba.user_id
         WHERE ba.board_id = ?
         ORDER BY ba.created_at DESC
         LIMIT 50`
      )
      .all(board.id)
      .map(formatActivityRow);
    res.json({ activities });
  });

  router.delete('/:id', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }
    if (!canManageBoard(db, board, req.user)) {
      return res.status(403).json({ error: 'Hanya pembuat board atau Admin yang dapat mengarsipkan board.' });
    }

    db.prepare('UPDATE boards SET is_archived = 1 WHERE id = ?').run(board.id);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'board_archived',
      actorId: req.user.id,
      actorName: req.user.displayName,
    });
    res.json({ ok: true });
  });

  router.get('/:id/events', (req, res) => {
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }
    eventBus.subscribe(board.id, res);
  });

  return router;
}
