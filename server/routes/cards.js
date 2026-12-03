import { finishSummary } from '../cardSummary.js';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../db.js';
import { canAccessBoard, requireAuth } from '../auth.js';
import {
  POSITION_STEP,
  computeInsertPosition,
  rebalanceOrderedIds,
} from '../ordering.js';
import {
  formatCardDetail,
  getCardActivityFeed,
  getCardCommentsList,
  recordActivity,
  requireCardBoardAccess,
} from '../cardData.js';

function normalizeCoverColor(value) {
  if (value === null || value === '') return null;
  const trimmed = String(value).trim();
  if (trimmed.length > 80) return null;
  return trimmed;
}

function normalizeDueDate(value) {
  if (value === null || value === '') return null;
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  return parsed.toISOString();
}

export function createCardsRouter(db, eventBus) {
  const router = Router();
  router.use(requireAuth(db));

  router.post('/lists/:listId/cards', (req, res) => {
    const list = db
      .prepare('SELECT * FROM lists WHERE id = ? AND is_archived = 0')
      .get(req.params.listId);
    if (!list) {
      return res.status(404).json({ error: 'List tidak ditemukan.' });
    }
    const board = db
      .prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0')
      .get(list.board_id);
    if (!canAccessBoard(db, board, req.user)) {
      return res.status(404).json({ error: 'Board tidak ditemukan.' });
    }

    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    if (title.length < 1 || title.length > 200) {
      return res.status(400).json({ error: 'Judul card harus 1–200 karakter.' });
    }

    const coverColor = req.body?.coverColor !== undefined ? normalizeCoverColor(req.body.coverColor) : null;
    const coverMode = req.body?.coverMode === 'full' ? 'full' : 'half';
    let dueDate = null;
    if (req.body?.dueDate !== undefined) {
      const normalized = normalizeDueDate(req.body.dueDate);
      if (normalized === undefined) {
        return res.status(400).json({ error: 'Format tanggal tenggat tidak valid.' });
      }
      dueDate = normalized;
    }

    const cardId = randomUUID();
    const now = new Date().toISOString();

    const card = withTransaction(db, () => {
      const maxRow = db
        .prepare(
          'SELECT COALESCE(MAX(position), 0) AS maxPos FROM cards WHERE list_id = ? AND is_archived = 0'
        )
        .get(list.id);
      const position = Number(maxRow.maxPos) + POSITION_STEP;

      db.prepare(
        `INSERT INTO cards (id, list_id, board_id, title, description, position, is_archived, cover_color, cover_mode, due_date, due_completed, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 0, ?, ?, ?)`
      ).run(cardId, list.id, board.id, title, description, position, coverColor, coverMode, dueDate, req.user.id, now, now);

      recordActivity(db, {
        boardId: board.id,
        cardId,
        userId: req.user.id,
        actionText: `menambahkan card ini ke list "${list.title}"`,
      });

      return db.prepare('SELECT * FROM cards WHERE id = ?').get(cardId);
    });

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'card_created',
      cardId,
      cardTitle: title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `membuat card "${title}"`,
    });
    res.status(201).json({ card: formatCardDetail(db, card) });
  });

  router.get('/cards/:id', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card } = access;
    res.json({
      card: formatCardDetail(db, card),
      comments: getCardCommentsList(db, card.id),
      activities: getCardActivityFeed(db, card.id),
    });
  });

  router.patch('/cards/:id', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user, {
      includeArchivedCard: true,
    });
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const updates = [];
    const params = [];
    const activityNotes = [];

    if (req.body?.title !== undefined) {
      const title = String(req.body.title).trim();
      if (title.length < 1 || title.length > 200) {
        return res.status(400).json({ error: 'Judul card harus 1–200 karakter.' });
      }
      if (title !== card.title) {
        updates.push('title = ?');
        params.push(title);
        activityNotes.push(`mengubah judul card menjadi "${title}"`);
      }
    }

    if (req.body?.description !== undefined) {
      const nextDesc = String(req.body.description);
      if (nextDesc !== card.description) {
        updates.push('description = ?');
        params.push(nextDesc);
        activityNotes.push('memperbarui deskripsi card');
      }
    }

    if (req.body?.isArchived !== undefined) {
      const archived = req.body.isArchived ? 1 : 0;
      updates.push('is_archived = ?');
      params.push(archived);
      activityNotes.push(archived ? 'mengarsipkan card ini' : 'memulihkan card ini');
    }

    if (req.body?.coverColor !== undefined) {
      const coverColor = normalizeCoverColor(req.body.coverColor);
      updates.push('cover_color = ?');
      params.push(coverColor);
      activityNotes.push(coverColor ? 'mengubah cover card' : 'menghapus cover card');
    }

    if (req.body?.coverMode !== undefined) {
      const coverMode = req.body.coverMode === 'full' ? 'full' : 'half';
      updates.push('cover_mode = ?');
      params.push(coverMode);
    }

    if (req.body?.dueDate !== undefined) {
      const dueDate = normalizeDueDate(req.body.dueDate);
      if (dueDate === undefined) {
        return res.status(400).json({ error: 'Format tanggal tenggat tidak valid.' });
      }
      updates.push('due_date = ?');
      params.push(dueDate);
      activityNotes.push(dueDate ? 'mengatur tenggat waktu card' : 'menghapus tenggat waktu card');
    }

    if (req.body?.dueCompleted !== undefined) {
      const completed = req.body.dueCompleted ? 1 : 0;
      updates.push('due_completed = ?');
      params.push(completed);
      activityNotes.push(
        completed ? 'menandai tenggat waktu selesai' : 'membuka kembali status tenggat waktu'
      );
    }

    if (updates.length > 0) {
      withTransaction(db, () => {
        updates.push('updated_at = ?');
        params.push(new Date().toISOString(), card.id);
        db.prepare(`UPDATE cards SET ${updates.join(', ')} WHERE id = ?`).run(...params);
        for (const actionText of activityNotes) {
          recordActivity(db, {
            boardId: board.id,
            cardId: card.id,
            userId: req.user.id,
            actionText,
          });
        }
      });

      const updatedTitle = req.body?.title ? String(req.body.title).trim() : card.title;
      eventBus.broadcastBoardUpdate(board.id, {
        type: 'card_updated',
        cardId: card.id,
        cardTitle: updatedTitle,
        actorId: req.user.id,
        actorName: req.user.displayName,
        summary: activityNotes[0] || `memperbarui "${updatedTitle}"`,
      });
    }

    const updated = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    res.json({ card: formatCardDetail(db, updated) });
  });

  router.patch('/cards/:id/cover', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const coverColor =
      req.body?.coverColor !== undefined ? normalizeCoverColor(req.body.coverColor) : card.cover_color;
    const coverMode =
      req.body?.coverMode !== undefined
        ? req.body.coverMode === 'full'
          ? 'full'
          : 'half'
        : card.cover_mode || 'half';

    const now = new Date().toISOString();
    withTransaction(db, () => {
      db.prepare('UPDATE cards SET cover_color = ?, cover_mode = ?, updated_at = ? WHERE id = ?').run(
        coverColor,
        coverMode,
        now,
        card.id
      );
      recordActivity(db, {
        boardId: board.id,
        cardId: card.id,
        userId: req.user.id,
        actionText: coverColor ? 'mengubah warna cover card' : 'menghapus cover card',
      });
    });

    const updated = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'card_cover_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `mengubah cover "${card.title}"`,
    });
    res.json({ card: formatCardDetail(db, updated) });
  });

  router.patch('/cards/:id/move', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const targetListId = String(req.body?.targetListId || card.list_id);
    const targetList = db
      .prepare('SELECT * FROM lists WHERE id = ? AND board_id = ? AND is_archived = 0')
      .get(targetListId, board.id);
    if (!targetList) {
      return res.status(404).json({ error: 'List tujuan tidak ditemukan di board ini.' });
    }

    const oldList = db.prepare('SELECT title FROM lists WHERE id = ?').get(card.list_id);

    const rawIndex = Number(req.body?.targetIndex);
    if (!Number.isInteger(rawIndex) || rawIndex < 0) {
      return res.status(400).json({ error: 'targetIndex harus berupa bilangan bulat >= 0.' });
    }

    const now = new Date().toISOString();
    let job;
    const updated = withTransaction(db, () => {
      const others = db
        .prepare(
          `SELECT id, position FROM cards
           WHERE list_id = ? AND is_archived = 0 AND id != ?
           ORDER BY position ASC, created_at ASC`
        )
        .all(targetList.id, card.id);

      const clampedIndex = Math.max(0, Math.min(rawIndex, others.length));
      const { position, needsRebalance } = computeInsertPosition(others, clampedIndex);

      if (needsRebalance) {
        db.prepare('UPDATE cards SET list_id = ?, updated_at = ? WHERE id = ?').run(
          targetList.id,
          now,
          card.id
        );
        const orderedIds = others.map((item) => item.id);
        orderedIds.splice(clampedIndex, 0, card.id);
        rebalanceOrderedIds(db, 'cards', orderedIds);
      } else {
        db.prepare(
          'UPDATE cards SET list_id = ?, position = ?, updated_at = ? WHERE id = ?'
        ).run(targetList.id, position, now, card.id);
      }

      if (targetList.stage==='daily report' && targetList.id!==card.list_id) {
        const id=randomUUID();
        const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date());
        const checks=formatCardDetail(db,card).checklists.flatMap(cl=>cl.items.map(i=>({text:i.text,done:i.isCompleted}))).slice(0,80);
        const data={title:card.title,description:card.description.slice(0,5000),checklist:checks};
        const fallback=[card.title,data.description.slice(0,350),checks.length?checks.filter(i=>i.done).length+'/'+checks.length+' item checklist selesai.':''].filter(Boolean).join(' — ');
        const inserted=db.prepare("INSERT INTO card_report_entries VALUES(?,?,?,?,?,?,'Ringkasan lokal') ON CONFLICT(card_id,user_id,day) DO NOTHING").run(id,card.id,req.user.id,day,card.title,fallback);
        if(inserted.changes)job={id,data};
      }
      if (targetList.id !== card.list_id) {
        recordActivity(db, {
          boardId: board.id,
          cardId: card.id,
          userId: req.user.id,
          actionText: `memindahkan card ini dari "${oldList?.title || '-'}" ke "${targetList.title}"`,
        });
      }

      return db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    });

    if(job)void finishSummary(db,job.id,job.data);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'card_moved',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary:
        targetList.id !== card.list_id
          ? `memindahkan "${card.title}" ke ${targetList.title}`
          : `mengubah posisi "${card.title}"`,
    });
    res.json({ card: formatCardDetail(db, updated) });
  });

  router.put('/cards/:id/assignees', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user);
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    const rawIds = Array.isArray(req.body?.userIds) ? req.body.userIds : null;
    if (!rawIds) {
      return res.status(400).json({ error: 'userIds harus berupa array.' });
    }

    const uniqueUserIds = [...new Set(rawIds.map((id) => String(id).trim()).filter(Boolean))];
    const now = new Date().toISOString();

    for (const userId of uniqueUserIds) {
      const user = db.prepare('SELECT id FROM users WHERE id = ? AND is_active = 1').get(userId);
      if (!user) {
        return res.status(400).json({ error: `Anggota tim tidak valid atau nonaktif: ${userId}` });
      }
      if (board.visibility === 'private') {
        const canSee =
          board.created_by === userId ||
          db
            .prepare('SELECT 1 FROM board_members WHERE board_id = ? AND user_id = ?')
            .get(board.id, userId);
        if (!canSee) {
          return res.status(400).json({
            error: 'Anggota yang ditugaskan ke board privat harus menjadi anggota board tersebut.',
          });
        }
      }
    }

    withTransaction(db, () => {
      db.prepare('DELETE FROM card_assignees WHERE card_id = ?').run(card.id);
      const insert = db.prepare(
        'INSERT INTO card_assignees (card_id, user_id, assigned_at) VALUES (?, ?, ?)'
      );
      for (const userId of uniqueUserIds) {
        insert.run(card.id, userId, now);
      }
      db.prepare('UPDATE cards SET updated_at = ? WHERE id = ?').run(now, card.id);
      recordActivity(db, {
        boardId: board.id,
        cardId: card.id,
        userId: req.user.id,
        actionText: 'memperbarui anggota yang ditugaskan',
      });
    });

    const updated = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    eventBus.broadcastBoardUpdate(board.id, {
      type: 'card_updated',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `mengubah anggota pada "${card.title}"`,
    });
    res.json({ card: formatCardDetail(db, updated) });
  });

  router.delete('/cards/:id', (req, res) => {
    const access = requireCardBoardAccess(db, req.params.id, req.user, {
      includeArchivedCard: true,
    });
    if (access.error) {
      return res.status(access.errorStatus).json({ error: access.error });
    }
    const { card, board } = access;

    withTransaction(db, () => {
      db.prepare('DELETE FROM board_activities WHERE card_id = ?').run(card.id);
      db.prepare('DELETE FROM cards WHERE id = ?').run(card.id);
    });

    eventBus.broadcastBoardUpdate(board.id, {
      type: 'card_deleted',
      cardId: card.id,
      cardTitle: card.title,
      actorId: req.user.id,
      actorName: req.user.displayName,
      summary: `menghapus card "${card.title}"`,
    });
    res.json({ ok: true });
  });

  return router;
}
