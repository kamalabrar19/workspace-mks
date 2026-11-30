import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../db.js';
import { canAccessBoard, requireAuth } from '../auth.js';
import { POSITION_STEP } from '../ordering.js';
import {
  formatCardDetail,
  recordActivity,
  requireCardBoardAccess,
} from '../cardData.js';

function getChecklistAccess(db, checklistId, user) {
  const checklist = db.prepare('SELECT * FROM card_checklists WHERE id = ?').get(checklistId);
  if (!checklist) return { errorStatus: 404, error: 'Checklist tidak ditemukan.' };
  const access = requireCardBoardAccess(db, checklist.card_id, user);
  if (access.error) return access;
  return { checklist, ...access };
}

function getItemAccess(db, itemId, user) {
  const item = db.prepare('SELECT * FROM card_checklist_items WHERE id = ?').get(itemId);
  if (!item) return { errorStatus: 404, error: 'Item checklist tidak ditemukan.' };
  const access = getChecklistAccess(db, item.checklist_id, user);
  if (access.error) return access;
  return { item, ...access };
}

export function createChecklistsRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.post('/cards/:cardId/checklists', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.cardId, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const title = String(req.body?.title || 'Checklist').trim();
    if (title.length < 1 || title.length > 100) {
      return res.status(400).json({ error: 'Judul checklist harus 1–100 karakter.' });
    }

    const checklistId = randomUUID();
    const now = new Date().toISOString();

    withTransaction(db, () => {
      const maxRow = db
        .prepare('SELECT COALESCE(MAX(position), 0) AS maxPos FROM card_checklists WHERE card_id = ?')
        .get(card.id);
      const position = Number(maxRow.maxPos) + POSITION_STEP;
      db.prepare(
        'INSERT INTO card_checklists (id, card_id, title, position) VALUES (?, ?, ?, ?)'
      ).run(checklistId, card.id, title, position);
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
      recordActivity(db, {
        boardId: board.id,
        cardId: card.id,
        userId: req.user.id,
        actionText: `menambahkan checklist "${title}"`,
      });
    });

    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );
    const checklist = updatedCard.checklists.find((cl) => cl.id === checklistId);

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'checklist_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menambah checklist di "${card.title}"`,
    });
    res.status(201).json({ checklist, card: updatedCard });
  });

  router.patch('/checklists/:id', (req, res) => {
    const access = getChecklistAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { checklist, card, board } = access;

    const title = String(req.body?.title || '').trim();
    if (title.length < 1 || title.length > 100) {
      return res.status(400).json({ error: 'Judul checklist harus 1–100 karakter.' });
    }

    db.prepare('UPDATE card_checklists SET title = ? WHERE id = ?').run(title, checklist.id);
    db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      card.id
    );

    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );
    const updatedChecklist = updatedCard.checklists.find((cl) => cl.id === checklist.id);

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'checklist_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `mengubah checklist di "${card.title}"`,
    });
    res.json({ checklist: updatedChecklist, card: updatedCard });
  });

  router.delete('/checklists/:id', (req, res) => {
    const access = getChecklistAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { checklist, card, board } = access;

    const now = new Date().toISOString();
    withTransaction(db, () => {
      db.prepare('DELETE FROM card_checklists WHERE id = ?').run(checklist.id);
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
      recordActivity(db, {
        boardId: board.id,
        cardId: card.id,
        userId: req.user.id,
        actionText: `menghapus checklist "${checklist.title}"`,
      });
    });

    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'checklist_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menghapus checklist di "${card.title}"`,
    });
    res.json({ ok: true, card: updatedCard });
  });

  router.post('/checklists/:id/items', (req, res) => {
    const access = getChecklistAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { checklist, card, board } = access;

    const text = String(req.body?.text || '').trim();
    if (text.length < 1 || text.length > 300) {
      return res.status(400).json({ error: 'Teks item checklist harus 1–300 karakter.' });
    }

    const itemId = randomUUID();
    const now = new Date().toISOString();
    withTransaction(db, () => {
      const maxRow = db
        .prepare(
          'SELECT COALESCE(MAX(position), 0) AS maxPos FROM card_checklist_items WHERE checklist_id = ?'
        )
        .get(checklist.id);
      const position = Number(maxRow.maxPos) + POSITION_STEP;
      db.prepare(
        'INSERT INTO card_checklist_items (id, checklist_id, text, is_completed, position) VALUES (?, ?, ?, 0, ?)'
      ).run(itemId, checklist.id, text, position);
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
    });

    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );
    const updatedChecklist = updatedCard.checklists.find((cl) => cl.id === checklist.id);
    const item = updatedChecklist?.items.find((it) => it.id === itemId);

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'checklist_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menambah item checklist di "${card.title}"`,
    });
    res.status(201).json({ item, card: updatedCard });
  });

  function updateItemHandler(req, res) {
    const access = getItemAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { item, checklist, card, board } = access;

    const updates = [];
    const params = [];

    if (req.body?.text !== undefined) {
      const text = String(req.body.text).trim();
      if (text.length < 1 || text.length > 300) {
        return res.status(400).json({ error: 'Teks item checklist harus 1–300 karakter.' });
      }
      updates.push('text = ?');
      params.push(text);
    }

    if (req.body?.isCompleted !== undefined) {
      updates.push('is_completed = ?');
      params.push(req.body.isCompleted ? 1 : 0);
    }

    if (updates.length > 0) {
      withTransaction(db, () => {
        params.push(item.id);
        db.prepare(`UPDATE card_checklist_items SET ${updates.join(', ')} WHERE id = ?`).run(
          ...params
        );
        db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(
          new Date().toISOString(),
          card.id
        );
        if (req.body?.isCompleted !== undefined) {
          recordActivity(db, {
            boardId: board.id,
            cardId: card.id,
            userId: req.user.id,
            actionText: req.body.isCompleted
              ? `menyelesaikan "${item.text}" pada checklist "${checklist.title}"`
              : `membuka kembali "${item.text}" pada checklist "${checklist.title}"`,
          });
        }
      });
    }

    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );
    const updatedChecklist = updatedCard.checklists.find((cl) => cl.id === checklist.id);
    const updatedItem = updatedChecklist?.items.find((it) => it.id === item.id);

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'checklist_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `mengupdate checklist di "${card.title}"`,
    });
    res.json({ item: updatedItem, card: updatedCard });
  }

  function deleteItemHandler(req, res) {
    const access = getItemAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { item, card, board } = access;

    withTransaction(db, () => {
      db.prepare('DELETE FROM card_checklist_items WHERE id = ?').run(item.id);
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        card.id
      );
    });

    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'checklist_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menghapus item checklist di "${card.title}"`,
    });
    res.json({ ok: true, card: updatedCard });
  }

  router.patch('/checklist-items/:id', updateItemHandler);
  router.patch('/items/:id', updateItemHandler);
  router.delete('/checklist-items/:id', deleteItemHandler);
  router.delete('/items/:id', deleteItemHandler);

  return router;
}
