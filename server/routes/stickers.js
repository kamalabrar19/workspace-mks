import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  ALLOWED_STICKER_TYPES,
  formatCardDetail,
  recordActivity,
  requireCardBoardAccess,
} from '../cardData.js';

export function createStickersRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.put('/cards/:id/stickers', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const rawStickers = req.body?.stickers;
    if (!Array.isArray(rawStickers)) {
      return res.status(400).json({ error: 'stickers harus berupa array.' });
    }
    if (rawStickers.length > 3) {
      return res.status(400).json({ error: 'Maksimal 3 stiker per card.' });
    }

    const normalizedStickers = [];
    for (let i = 0; i < rawStickers.length; i += 1) {
      const s = rawStickers[i] || {};
      const type = String(s.type || '').trim();
      if (!ALLOWED_STICKER_TYPES.has(type)) {
        return res.status(400).json({ error: `Tipe stiker tidak valid: ${type}` });
      }
      const id = String(s.id || '').trim() || randomUUID();
      if (id.length > 100 || normalizedStickers.some((item) => item.id === id)) {
        return res.status(400).json({ error: 'ID stiker harus unik dan maksimal 100 karakter.' });
      }
      const existing = db.prepare('SELECT card_id FROM card_stickers WHERE id = ?').get(id);
      if (existing && existing.card_id !== card.id) {
        return res.status(400).json({ error: 'ID stiker sudah digunakan.' });
      }
      const x = Number.isFinite(Number(s.x)) ? Number(s.x) : 78 - i * 16;
      const y = Number.isFinite(Number(s.y)) ? Number(s.y) : 8 + (i % 2) * 10;
      const rotation = Number.isFinite(Number(s.rotation))
        ? Number(s.rotation)
        : (i % 2 === 0 ? -8 : 10);
      normalizedStickers.push({ id, type, x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)), rotation: Math.max(-45, Math.min(45, rotation)) });
    }

    const now = new Date().toISOString();
    withTransaction(db, () => {
      db.prepare('DELETE FROM card_stickers WHERE card_id = ?').run(card.id);
      const stmt = db.prepare(
        'INSERT INTO card_stickers (id, card_id, type, x, y, rotation) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const s of normalizedStickers) {
        stmt.run(s.id, card.id, s.type, s.x, s.y, s.rotation);
      }
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
      recordActivity(db, {
        boardId: board.id,
        cardId: card.id,
        userId: req.user.id,
        actionText:
          normalizedStickers.length > 0
            ? `memasang ${normalizedStickers.length} stiker pada card`
            : 'menghapus stiker dari card',
      });
    });

    const updated = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'stickers_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `memperbarui stiker pada "${card.title}"`,
    });
    res.json({ card: formatCardDetail(db, updated), stickers: normalizedStickers });
  });

  return router;
}
