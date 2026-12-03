import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase } from '../server/db.js';
import { getDueDateStatus, getChecklistSummary } from '../src/utils/themes.js';
import { startTestServer, createClient } from './helpers.js';

test('Trello features persist, validate access, and broadcast every mutation', async () => {
  const srv = await startTestServer();
  try {
    const api = createClient(srv.app);
    const member = createClient(srv.app);
    await api('/api/auth/setup', { method: 'POST', body: { username: 'xangabe', displayName: 'Admin', password: 'password123' } });
    await api('/api/users', { method: 'POST', body: { username: 'member', displayName: 'Member', password: 'password123', role: 'member' } });
    await member('/api/auth/login', { method: 'POST', body: { username: 'member', password: 'password123' } });
    const board = (await api('/api/boards', { method: 'POST', body: { title: 'Launch', visibility: 'team' } })).data;
    assert.equal(board.labels.length, 6);
    const card = (await api(`/api/lists/${board.lists[0].id}/cards`, { method: 'POST', body: { title: 'Ship release' } })).data.card;
    const events = [];
    const subscriber = new EventEmitter();
    subscriber.setHeader = () => {};
    subscriber.write = (message) => { if (message.startsWith('event: board_update')) events.push(JSON.parse(message.split('data: ')[1])); };
    subscriber.end = () => subscriber.emit('close');
    srv.eventBus.subscribe(board.board.id, subscriber);
    async function mutate(path, method, body, status = 200, client = api) {
      const before = events.length;
      const res = await client(path, { method, body });
      assert.equal(res.status, status, JSON.stringify(res.data));
      assert.equal(events.length, before + 1, `Missing SSE: ${method} ${path}`);
      return res.data;
    }
    let result = await mutate(`/api/cards/${card.id}/stickers`, 'PUT', { stickers: [{ id: 'rocket', type: 'ship-it', x: 82, y: 8, rotation: -8 }] });
    assert.equal(result.card.stickers[0].type, 'ship-it');
    for (const stickers of [Array(4).fill({ type: 'bug' }), [{ type: 'invalid' }], [{ id: 'same', type: 'bug' }, { id: 'same', type: 'idea' }]]) {
      assert.equal((await api(`/api/cards/${card.id}/stickers`, { method: 'PUT', body: { stickers } })).status, 400);
    }
    assert.equal((await api(`/api/cards/${card.id}`)).data.card.stickers.length, 1);
    result = await mutate(`/api/cards/${card.id}/cover`, 'PATCH', { coverColor: 'grad-midnight', coverMode: 'full' });
    assert.equal(result.card.coverMode, 'full');
    await mutate(`/api/cards/${card.id}/labels`, 'PUT', { labelIds: [board.labels[0].id] });
    await mutate(`/api/labels/${board.labels[0].id}`, 'PATCH', { name: 'Ready', color: '#22c55e' });
    const label = (await mutate(`/api/boards/${board.board.id}/labels`, 'POST', { name: 'QA', color: '#3b82f6' }, 201)).label;
    await mutate(`/api/labels/${label.id}`, 'DELETE');
    await mutate(`/api/cards/${card.id}/due`, 'PATCH', { dueDate: '2030-01-01T10:00:00.000Z' });
    result = await mutate(`/api/cards/${card.id}/due`, 'PATCH', { dueCompleted: true });
    assert.equal(result.card.dueCompleted, true);
    assert.equal((await api(`/api/cards/${card.id}/due`, { method: 'PATCH', body: { dueDate: 'invalid' } })).status, 400);
    const checklist = (await mutate(`/api/cards/${card.id}/checklists`, 'POST', { title: 'Release steps' }, 201)).checklist;
    const item = (await mutate(`/api/checklists/${checklist.id}/items`, 'POST', { text: 'Run tests' }, 201)).item;
    result = await mutate(`/api/checklist-items/${item.id}`, 'PATCH', { isCompleted: true });
    assert.deepEqual(getChecklistSummary(result.card.checklists), { total: 1, completed: 1, pct: 100, allDone: true });
    await mutate(`/api/checklists/${checklist.id}`, 'PATCH', { title: 'Verified release' });
    const comment = (await mutate(`/api/cards/${card.id}/comments`, 'POST', { content: 'Ready for review' }, 201, member)).comment;
    assert.equal((await api(`/api/comments/${comment.id}`, { method: 'PATCH', body: { content: 'Not mine' } })).status, 403);
    assert.equal((await api(`/api/comments/${comment.id}`, { method: 'DELETE' })).status, 403);
    await mutate(`/api/comments/${comment.id}`, 'PATCH', { content: 'Reviewed!' }, 200, member);
    let detail = (await api(`/api/cards/${card.id}`)).data;
    assert.equal(detail.comments[0].content, 'Reviewed!');
    assert.equal(detail.card.commentCount, 1);
    assert.ok(detail.activities.some((a) => a.actionText.includes('menambahkan card')));
    await mutate(`/api/cards/${card.id}/move`, 'PATCH', { targetListId: board.lists[1].id, targetIndex: 0 });
    detail = (await api(`/api/cards/${card.id}`)).data;
    assert.ok(detail.activities.some((a) => a.actionText.includes('memindahkan')));

    const privateBoard = (await api('/api/boards', { method: 'POST', body: { title: 'Private', visibility: 'private' } })).data;
    const privateCard = (await api(`/api/lists/${privateBoard.lists[0].id}/cards`, { method: 'POST', body: { title: 'Secret' } })).data.card;
    for (const [suffix, method, body] of [['stickers', 'PUT', { stickers: [] }], ['due', 'PATCH', { dueCompleted: true }], ['cover', 'PATCH', { coverColor: '#fff' }], ['labels', 'PUT', { labelIds: [] }], ['checklists', 'POST', { title: 'No' }], ['comments', 'POST', { content: 'No' }]]) {
      assert.equal((await member(`/api/cards/${privateCard.id}/${suffix}`, { method, body })).status, 404);
    }
    assert.equal((await api(`/api/cards/${card.id}/labels`, { method: 'PUT', body: { labelIds: [privateBoard.labels[0].id] } })).status, 400);
    assert.equal((await api(`/api/cards/${privateCard.id}/stickers`, { method: 'PUT', body: { stickers: [{ id: 'rocket', type: 'bug' }] } })).status, 400);
    await mutate(`/api/comments/${comment.id}`, 'DELETE', undefined, 200, member);
    await mutate(`/api/checklist-items/${item.id}`, 'DELETE');
    await mutate(`/api/checklists/${checklist.id}`, 'DELETE');
    result = await mutate(`/api/cards/${card.id}/due`, 'PATCH', { dueDate: null });
    assert.equal(result.card.dueCompleted, false);
    await mutate(`/api/cards/${card.id}/stickers`, 'PUT', { stickers: [] });
    const boardDetail = (await api(`/api/boards/${board.board.id}`)).data;
    assert.equal(boardDetail.cards[0].labels[0].name, 'Ready');
    assert.equal(boardDetail.cards[0].commentCount, 0);
    subscriber.end();
  } finally { await srv.close(); }
});

test('migrations preserve existing data and remain idempotent on reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mks-migration-'));
  const path = join(dir, 'board.db');
  let db;
  try {
    db = createDatabase(path);
    db.exec("INSERT INTO users(id,username,display_name,password_hash,role,avatar_color,is_active,created_at) VALUES ('u', 'user', 'User', 'hash', 'admin', '#fff', 1, '2026-01-01'); INSERT INTO boards VALUES ('b', 'Original', 'ocean', 'team', 'u', 0, '2026-01-01'); INSERT INTO lists(id,board_id,title,position,is_archived,created_at) VALUES ('l', 'b', 'Todo', 1000, 0, '2026-01-01'); INSERT INTO cards (id,list_id,board_id,title,position,created_by,created_at,updated_at) VALUES ('c','l','b','Keep me',1000,'u','2026-01-01','2026-01-01');");
    for (const column of ['cover_color', 'cover_mode', 'due_date', 'due_completed']) db.exec(`ALTER TABLE cards DROP COLUMN ${column}`);
    db.close();
    db = createDatabase(path);
    assert.equal(db.prepare('SELECT title FROM cards').get().title, 'Keep me');
    assert.equal(db.prepare('SELECT due_completed FROM cards').get().due_completed, 0);
    const ids = db.prepare('SELECT id FROM board_labels ORDER BY id').all();
    assert.equal(ids.length, 6);
    db.close();
    db = createDatabase(path);
    assert.deepEqual(db.prepare('SELECT id FROM board_labels ORDER BY id').all(), ids);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db?.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('deadline badges cover completed, overdue, soon and scheduled states', () => {
  const now = Date.now();
  assert.equal(getDueDateStatus(new Date(now - 1000).toISOString(), true).state, 'completed');
  assert.equal(getDueDateStatus(new Date(now - 1000).toISOString(), false).state, 'overdue');
  assert.equal(getDueDateStatus(new Date(now + 3600000).toISOString(), false).state, 'soon');
  assert.equal(getDueDateStatus(new Date(now + 172800000).toISOString(), false).state, 'normal');
  assert.equal(getDueDateStatus('invalid', false), null);
});
