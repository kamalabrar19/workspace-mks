import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { ensureDefaultBoardLabels, withTransaction } from '../db.js';
import { canAccessBoard, requireAuth } from '../auth.js';
import {
  formatCardDetail,
  formatLabelRow,
  recordActivity,
  requireCardBoardAccess,
} from '../cardData.js';

export function createLabelsRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/boards/:boardId/labels', (req, res) => {
    const board = db
      .prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0')
      .get(req.params.boardId);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }
    ensureDefaultBoardLabels(db, board.id);
    const labels = db
      .prepare('SELECT * FROM board_labels WHERE board_id = ? ORDER BY position ASC, name ASC')
      .all(board.id)
      .map(formatLabelRow);
    res.json({ labels });
  });

  router.post('/boards/:boardId/labels', (req, res) => {
    const board = db
      .prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0')
      .get(req.params.boardId);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    const name = String(req.body?.name || '').trim();
    const color = String(req.body?.color || '').trim();
    if (name.length > 40) {
      return res.status(400).json({ error: 'Nama label maksimal 40 karakter.' });
    }
    if (!color || color.length > 30) {
      return res.status(400).json({ error: 'Warna label wajib diisi.' });
    }

    const id = randomUUID();
    const label = withTransaction(db, () => {
      const maxRow = db
        .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM board_labels WHERE board_id = ?')
        .get(board.id);
      const position = Number(maxRow.maxPos) + 1;
      db.prepare(
        'INSERT INTO board_labels (id, board_id, name, color, position) VALUES (?, ?, ?, ?, ?)'
      ).run(id, board.id, name, color, position);
      return db.prepare('SELECT * FROM board_labels WHERE id = ?').get(id);
    });

    const formatted = formatLabelRow(label);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'labels_updated',
      labelId: id,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menambah label "${name || color}"`,
    });
    res.status(201).json({ label: formatted });
  });

  function updateLabelHandler(req, res) {
    const label = db.prepare('SELECT * FROM board_labels WHERE id = ?').get(req.params.labelId);
    if (!label) {
      return res.status(404).json({ error: 'Label tidak ditemukan.' });
    }
    const board = db
      .prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0')
      .get(label.board_id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    const nextName =
      req.body?.name !== undefined ? String(req.body.name).trim() : label.name;
    const nextColor =
      req.body?.color !== undefined ? String(req.body.color).trim() : label.color;
    if (nextName.length > 40) {
      return res.status(400).json({ error: 'Nama label maksimal 40 karakter.' });
    }
    if (!nextColor || nextColor.length > 30) {
      return res.status(400).json({ error: 'Warna label tidak valid.' });
    }

    db.prepare('UPDATE board_labels SET name = ?, color = ? WHERE id = ?').run(
      nextName,
      nextColor,
      label.id
    );
    const updated = db.prepare('SELECT * FROM board_labels WHERE id = ?').get(label.id);

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'labels_updated',
      labelId: label.id,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `memperbarui label "${nextName}"`,
    });
    res.json({ label: formatLabelRow(updated) });
  }

  router.patch('/labels/:labelId', updateLabelHandler);
  router.put('/labels/:labelId', updateLabelHandler);

  router.delete('/labels/:labelId', (req, res) => {
    const label = db.prepare('SELECT * FROM board_labels WHERE id = ?').get(req.params.labelId);
    if (!label) {
      return res.status(404).json({ error: 'Label tidak ditemukan.' });
    }
    const board = db
      .prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0')
      .get(label.board_id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    db.prepare('DELETE FROM board_labels WHERE id = ?').run(label.id);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'labels_updated',
      labelId: label.id,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menghapus label "${label.name}"`,
    });
    res.json({ ok: true });
  });

  router.put('/cards/:cardId/labels', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.cardId, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const rawIds = req.body?.labelIds;
    if (!Array.isArray(rawIds)) {
      return res.status(400).json({ error: 'labelIds harus berupa array.' });
    }
    const uniqueIds = [...new Set(rawIds.map((id) => String(id).trim()).filter(Boolean))];

    if (uniqueIds.length > 0) {
      const placeholders = uniqueIds.map(() => '?').join(', ');
      const validCount = db
        .prepare(
          `SELECT COUNT(*) AS count FROM board_labels WHERE board_id = ? AND id IN (${placeholders})`
        )
        .get(board.id, ...uniqueIds);
      if (Number(validCount.count) !== uniqueIds.length) {
        return res.status(400).json({ error: 'Sebagian label tidak ditemukan pada board ini.' });
      }
    }

    const now = new Date().toISOString();
    withTransaction(db, () => {
      db.prepare('DELETE FROM card_labels WHERE card_id = ?').run(card.id);
      const insert = db.prepare('INSERT INTO card_labels (card_id, label_id) VALUES (?, ?)');
      for (const labelId of uniqueIds) {
        insert.run(card.id, labelId);
      }
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
      recordActivity(db, {
        boardId: board.id,
        cardId: card.id,
        userId: req.user.id,
        actionText: 'memperbarui label card',
      });
    });

    const updated = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'card_labels_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `mengubah label pada "${card.title}"`,
    });
    res.json({ card: formatCardDetail(db, updated) });
  });

  return router;
}
