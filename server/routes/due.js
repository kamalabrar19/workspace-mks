import { Router } from 'express';
import { withTransaction } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  formatCardDetail,
  recordActivity,
  requireCardBoardAccess,
} from '../cardData.js';

export function createDueRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.patch('/cards/:id/due', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const updates = [];
    const params = [];
    const notes = [];

    if (req.body?.dueDate !== undefined) {
      if (req.body.dueDate === null || req.body.dueDate === '') {
        updates.push('due_date = ?');
        params.push(null);
        if (req.body.dueCompleted === undefined && req.body.completed === undefined) {
          updates.push('due_completed = ?');
          params.push(0);
        }
        notes.push('menghapus tenggat waktu');
      } else {
        const parsed = new Date(String(req.body.dueDate));
        if (Number.isNaN(parsed.getTime())) {
          return res.status(400).json({ error: 'Format dueDate tidak valid.' });
        }
        updates.push('due_date = ?');
        params.push(parsed.toISOString());
        notes.push('mengatur tenggat waktu');
      }
    }

    const completedVal =
      req.body?.dueCompleted !== undefined ? req.body.dueCompleted : req.body?.completed;
    if (completedVal !== undefined) {
      const done = Boolean(completedVal);
      updates.push('due_completed = ?');
      params.push(done ? 1 : 0);
      notes.push(done ? 'menandai tenggat selesai' : 'membatalkan status selesai tenggat');
    }

    if (updates.length > 0) {
      const now = new Date().toISOString();
      withTransaction(db, () => {
        updates.push('updated_at = ?');
        params.push(now, card.id);
        db.prepare(`UPDATE cards SET ${updates.join(', ')} WHERE id = ?`).run(...params);
        for (const actionText of notes) {
          recordActivity(db, {
            boardId: board.id,
            cardId: card.id,
            userId: req.user.id,
            actionText,
          });
        }
      });

      eventBus.broadcastBoardUpdate(board.id, {
        type: 'due_updated',
        cardId: card.id,
        cardTitle: card.title,
        actorId: req.user.id,
        actorName: req.user.displayName,
        summary: `${notes[0] || 'mengubah tenggat'} pada "${card.title}"`,
      });
    }

    const updated = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    res.json({ card: formatCardDetail(db, updated) });
  });

  return router;
}
