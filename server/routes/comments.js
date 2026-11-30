import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  formatCardDetail,
  getCardActivityFeed,
  getCardCommentsList,
  recordActivity,
  requireCardBoardAccess,
} from '../cardData.js';

function getCommentAccess(db, commentId, user) {
  const comment = db.prepare('SELECT * FROM card_comments WHERE id = ?').get(commentId);
  if (!comment) return { errorStatus: 404, error: 'Komentar tidak ditemukan.' };
  const access = requireCardBoardAccess(db, comment.card_id, user);
  if (access.error) return access;
  return { comment, ...access };
}

export function createCommentsRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/cards/:cardId/comments', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.cardId, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    res.json({
      comments: getCardCommentsList(db, access.card.id),
      activities: getCardActivityFeed(db, access.card.id),
    });
  });

  router.get('/cards/:cardId/activities', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.cardId, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    res.json({
      activities: getCardActivityFeed(db, access.card.id),
    });
  });

  router.post('/cards/:cardId/comments', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.cardId, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const content = String(req.body?.content || '').trim();
    if (content.length < 1 || content.length > 4000) {
      return res.status(400).json({ error: 'Isi komentar harus 1–4000 karakter.' });
    }

    const commentId = randomUUID();
    const now = new Date().toISOString();

    withTransaction(db, () => {
      db.prepare(
        `INSERT INTO card_comments (id, card_id, user_id, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL)`
      ).run(commentId, card.id, req.user.id, content, now);
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
      recordActivity(db, {
        boardId: board.id,
        cardId: card.id,
        userId: req.user.id,
        actionText: 'menulis catatan komentar',
      });
    });

    const comments = getCardCommentsList(db, card.id);
    const comment = comments.find((c) => c.id === commentId);
    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'comment_added',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `berkomentar di "${card.title}"`,
    });

    res.status(201).json({
      comment,
      card: updatedCard,
      comments,
      activities: getCardActivityFeed(db, card.id),
    });
  });

  router.patch('/comments/:id', (req, res) => {
    const access = getCommentAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { comment, card, board } = access;

    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Anda hanya dapat mengedit komentar milik Anda sendiri.' });
    }

    const content = String(req.body?.content || '').trim();
    if (content.length < 1 || content.length > 4000) {
      return res.status(400).json({ error: 'Isi komentar harus 1–4000 karakter.' });
    }

    const now = new Date().toISOString();
    withTransaction(db, () => {
      db.prepare('UPDATE card_comments SET content = ?, updated_at = ? WHERE id = ?').run(
        content,
        now,
        comment.id
      );
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
    });

    const comments = getCardCommentsList(db, card.id);
    const updatedComment = comments.find((c) => c.id === comment.id);
    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'comment_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `mengedit komentar di "${card.title}"`,
    });

    res.json({
      comment: updatedComment,
      card: updatedCard,
      comments,
      activities: getCardActivityFeed(db, card.id),
    });
  });

  router.delete('/comments/:id', (req, res) => {
    const access = getCommentAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { comment, card, board } = access;

    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Anda hanya dapat menghapus komentar milik Anda sendiri.' });
    }

    const now = new Date().toISOString();
    withTransaction(db, () => {
      db.prepare('DELETE FROM card_comments WHERE id = ?').run(comment.id);
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
    });

    const comments = getCardCommentsList(db, card.id);
    const updatedCard = formatCardDetail(
      db,
      db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)
    );

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'comment_deleted',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menghapus komentar di "${card.title}"`,
    });

    res.json({
      ok: true,
      card: updatedCard,
      comments,
      activities: getCardActivityFeed(db, card.id),
    });
  });

  return router;
}
