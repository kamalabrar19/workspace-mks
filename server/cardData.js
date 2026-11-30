import { randomUUID } from 'node:crypto';
import { formatPublicUser, canAccessBoard } from './auth.js';

export const ALLOWED_STICKER_TYPES = new Set([
  'ship-it',
  'on-fire',
  'done',
  'reviewing',
  'bug',
  'love-it',
  'urgent',
  'idea',
  'good-job',
  'need-coffee',
]);

export function formatLabelRow(row) {
  return {
    id: row.id,
    boardId: row.board_id,
    name: row.name,
    color: row.color,
    position: Number(row.position || 0),
  };
}

export function formatActivityRow(row) {
  return {
    id: row.id,
    boardId: row.board_id,
    cardId: row.card_id,
    userId: row.user_id,
    actionText: row.action_text,
    createdAt: row.created_at,
    user: row.username
      ? {
          id: row.user_id,
          username: row.username,
          displayName: row.display_name,
          avatarColor: row.avatar_color,
        }
      : null,
  };
}

export function formatCommentRow(row) {
  return {
    id: row.id,
    cardId: row.card_id,
    userId: row.user_id,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    author: row.username
      ? {
          id: row.user_id,
          username: row.username,
          displayName: row.display_name,
          role: row.role,
          avatarColor: row.avatar_color,
        }
      : null,
  };
}

export function recordActivity(db, { boardId, cardId = null, userId, actionText }) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO board_activities (id, board_id, card_id, user_id, action_text, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, boardId, cardId, userId, String(actionText).trim(), createdAt);
  return id;
}

export function requireCardBoardAccess(db, cardId, user, { includeArchivedCard = false } = {}) {
  const card = includeArchivedCard
    ? db.prepare('SELECT * FROM cards WHERE id = ?').get(cardId)
    : db.prepare('SELECT * FROM cards WHERE id = ? AND is_archived = 0').get(cardId);
  if (!card) {
    return { errorStatus: 404, error: 'Card tidak ditemukan.' };
  }
  const board = db
    .prepare('SELECT * FROM boards WHERE id = ? AND is_archived = 0')
    .get(card.board_id);
  if (!canAccessBoard(db, board, user)) {
    return { errorStatus: 404, error: 'Board tidak ditemukan.' };
  }
  return { card, board };
}

export function hydrateCards(db, cardRows) {
  if (!cardRows || cardRows.length === 0) return [];
  const cardIds = cardRows.map((c) => c.id);
  const placeholders = cardIds.map(() => '?').join(', ');

  const assigneeRows = db
    .prepare(
      `SELECT ca.card_id, u.id, u.username, u.display_name, u.role, u.avatar_color, u.is_active, u.created_at
       FROM card_assignees ca
       JOIN users u ON u.id = ca.user_id
       WHERE ca.card_id IN (${placeholders}) AND u.is_active = 1
       ORDER BY u.display_name ASC`
    )
    .all(...cardIds);

  const assigneesByCard = new Map();
  for (const row of assigneeRows) {
    if (!assigneesByCard.has(row.card_id)) assigneesByCard.set(row.card_id, []);
    assigneesByCard.get(row.card_id).push(formatPublicUser(row));
  }

  const stickerRows = db
    .prepare(
      `SELECT id, card_id, type, x, y, rotation
       FROM card_stickers
       WHERE card_id IN (${placeholders})`
    )
    .all(...cardIds);

  const stickersByCard = new Map();
  for (const row of stickerRows) {
    if (!stickersByCard.has(row.card_id)) stickersByCard.set(row.card_id, []);
    stickersByCard.get(row.card_id).push({
      id: row.id,
      type: row.type,
      x: Number(row.x),
      y: Number(row.y),
      rotation: Number(row.rotation),
    });
  }

  const labelRows = db
    .prepare(
      `SELECT cl.card_id, bl.id, bl.board_id, bl.name, bl.color, bl.position
       FROM card_labels cl
       JOIN board_labels bl ON bl.id = cl.label_id
       WHERE cl.card_id IN (${placeholders})
       ORDER BY bl.position ASC, bl.name ASC`
    )
    .all(...cardIds);

  const labelsByCard = new Map();
  for (const row of labelRows) {
    if (!labelsByCard.has(row.card_id)) labelsByCard.set(row.card_id, []);
    labelsByCard.get(row.card_id).push(formatLabelRow(row));
  }

  const checklistRows = db
    .prepare(
      `SELECT id, card_id, title, position
       FROM card_checklists
       WHERE card_id IN (${placeholders})
       ORDER BY position ASC`
    )
    .all(...cardIds);

  const checklistIds = checklistRows.map((cl) => cl.id);
  const itemsByChecklist = new Map();
  if (checklistIds.length > 0) {
    const clPlaceholders = checklistIds.map(() => '?').join(', ');
    const itemRows = db
      .prepare(
        `SELECT id, checklist_id, text, is_completed, position
         FROM card_checklist_items
         WHERE checklist_id IN (${clPlaceholders})
         ORDER BY position ASC`
      )
      .all(...checklistIds);
    for (const item of itemRows) {
      if (!itemsByChecklist.has(item.checklist_id)) itemsByChecklist.set(item.checklist_id, []);
      itemsByChecklist.get(item.checklist_id).push({
        id: item.id,
        checklistId: item.checklist_id,
        text: item.text,
        isCompleted: Boolean(item.is_completed),
        position: Number(item.position),
      });
    }
  }

  const checklistsByCard = new Map();
  for (const cl of checklistRows) {
    if (!checklistsByCard.has(cl.card_id)) checklistsByCard.set(cl.card_id, []);
    checklistsByCard.get(cl.card_id).push({
      id: cl.id,
      cardId: cl.card_id,
      title: cl.title,
      position: Number(cl.position),
      items: itemsByChecklist.get(cl.id) || [],
    });
  }

  const commentCounts = db
    .prepare(
      `SELECT card_id, COUNT(*) AS count
       FROM card_comments
       WHERE card_id IN (${placeholders})
       GROUP BY card_id`
    )
    .all(...cardIds);
  const commentCountByCard = new Map();
  for (const row of commentCounts) {
    commentCountByCard.set(row.card_id, Number(row.count));
  }

  return cardRows.map((c) => ({
    id: c.id,
    listId: c.list_id,
    boardId: c.board_id,
    title: c.title,
    description: c.description,
    position: Number(c.position),
    isArchived: Boolean(c.is_archived),
    coverColor: c.cover_color || null,
    coverMode: c.cover_mode === 'full' ? 'full' : 'half',
    dueDate: c.due_date || null,
    dueCompleted: Boolean(c.due_completed),
    createdBy: c.created_by,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    assignees: assigneesByCard.get(c.id) || [],
    stickers: stickersByCard.get(c.id) || [],
    labels: labelsByCard.get(c.id) || [],
    checklists: checklistsByCard.get(c.id) || [],
    commentCount: commentCountByCard.get(c.id) || 0,
  }));
}

export function formatCardDetail(db, cardRow) {
  if (!cardRow) return null;
  return hydrateCards(db, [cardRow])[0] || null;
}

export function getCardActivityFeed(db, cardId, limit = 50) {
  return db
    .prepare(
      `SELECT ba.*, u.username, u.display_name, u.avatar_color
       FROM board_activities ba
       JOIN users u ON u.id = ba.user_id
       WHERE ba.card_id = ?
       ORDER BY ba.created_at DESC
       LIMIT ?`
    )
    .all(cardId, limit)
    .map(formatActivityRow);
}

export function getCardCommentsList(db, cardId) {
  return db
    .prepare(
      `SELECT cc.*, u.username, u.display_name, u.role, u.avatar_color
       FROM card_comments cc
       JOIN users u ON u.id = cc.user_id
       WHERE cc.card_id = ?
       ORDER BY cc.created_at ASC`
    )
    .all(cardId)
    .map(formatCommentRow);
}
