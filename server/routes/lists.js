import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../db.js';
import { canAccessBoard, requireAuth } from '../auth.js';
import {
  POSITION_STEP,
  computeInsertPosition,
  rebalanceOrderedIds,
} from '../ordering.js';

export function createListsRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.post('/boards/:boardId/lists', (req, res) => {
    const board = db
      .prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0')
      .get(req.params.boardId);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    const title = String(req.body?.title || '').trim();
    if (title.length < 1 || title.length > 80) {
      return res.status(400).json({ error: 'Judul list harus 1–80 karakter.' });
    }

    const listId = randomUUID();
    const now = new Date().toISOString();

    const list = withTransaction(db, () => {
      const maxRow = db
        .prepare(
          'SELECT COALESCE(MAX(position), 0) AS maxPos FROM lists WHERE board_id = ? AND is_archived = 0'
        )
        .get(board.id);
      const position = Number(maxRow.maxPos) + POSITION_STEP;

      db.prepare(
        `INSERT INTO lists (id, board_id, title, position, is_archived, created_at)
         VALUES (?, ?, ?, ?, 0, ?)`
      ).run(listId, board.id, title, position, now);

      return db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
    });

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'list_created',
      listId,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menambah list "${title}"`,
    });

    res.status(201).json({
      list: {
        id: list.id,
        boardId: list.board_id,
        title: list.title,
        isReportTrigger: Boolean(list.is_report_trigger),
        position: list.position,
        createdAt: list.created_at,
      },
    });
  });

  router.patch('/lists/:id', (req, res) => {
    const list = db.prepare('SELECT * FROM lists WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!list) {
      return res.status(404).json({ error: 'List tidak ditemukan.' });
    }
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(list.board_id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    const updates = [];
    const params = [];

    if (req.body?.title !== undefined) {
      const title = String(req.body.title).trim();
      if (title.length < 1 || title.length > 80) {
        return res.status(400).json({ error: 'Judul list harus 1–80 karakter.' });
      }
      updates.push('title = ?');
      params.push(title);
    }

    if (req.body?.isReportTrigger !== undefined) {
      if (typeof req.body.isReportTrigger !== 'boolean') return res.status(400).json({ error: 'Penanda laporan harus boolean.' });
      updates.push('is_report_trigger = ?');
      params.push(Number(req.body.isReportTrigger));
    }
    if (req.body?.isArchived !== undefined) {
      updates.push('is_archived = ?');
      params.push(req.body.isArchived ? 1 : 0);
    }

    if (updates.length > 0) {
      params.push(list.id);
      db.prepare(`UPDATE lists SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      eventBus.broadcastBoardUpdate(board.id, {
        type: 'list_updated',
        listId: list.id,
        actorId: req.user.id,
        actorName: req.user.displayName,
        summary: req.body?.isArchived ? `mengarsipkan list "${list.title}"` : `mengubah list "${list.title}"`,
      });
    }

    const updated = db.prepare('SELECT * FROM lists WHERE id = ?').get(list.id);
    res.json({
      list: {
        id: updated.id,
        boardId: updated.board_id,
        title: updated.title,
        isReportTrigger: Boolean(updated.is_report_trigger),
        position: updated.position,
        isArchived: Boolean(updated.is_archived),
        createdAt: updated.created_at,
      },
    });
  });

  router.patch('/lists/:id/move', (req, res) => {
    const list = db.prepare('SELECT * FROM lists WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!list) {
      return res.status(404).json({ error: 'List tidak ditemukan.' });
    }
    const board = db.prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0').get(list.board_id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    const rawIndex = Number(req.body?.targetIndex);
    if (!Number.isInteger(rawIndex) || rawIndex < 0) {
      return res.status(400).json({ error: 'targetIndex harus berupa bilangan bulat >= 0.' });
    }

    const updated = withTransaction(db, () => {
      const others = db
        .prepare(
          `SELECT id, position FROM lists
           WHERE board_id = ? AND is_archived = 0 AND id != ?
           ORDER BY position ASC, created_at ASC`
        )
        .all(board.id, list.id);

      const clampedIndex = Math.max(0, Math.min(rawIndex, others.length));
      const { position, needsRebalance } = computeInsertPosition(others, clampedIndex);

      if (needsRebalance) {
        const orderedIds = others.map((item) => item.id);
        orderedIds.splice(clampedIndex, 0, list.id);
        rebalanceOrderedIds(db, 'lists', orderedIds);
      } else {
        db.prepare('UPDATE lists SET position = ? WHERE id = ?').run(position, list.id);
      }

      return db.prepare('SELECT * FROM lists WHERE id = ?').get(list.id);
    });

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'list_moved',
      listId: list.id,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menggeser list "${list.title}"`,
    });

    res.json({
      list: {
        id: updated.id,
        boardId: updated.board_id,
        title: updated.title,
        isReportTrigger: Boolean(updated.is_report_trigger),
        position: updated.position,
        createdAt: updated.created_at,
      },
    });
  });

  return router;
}
