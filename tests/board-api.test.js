import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';

import { startTestServer, createClient } from './helpers.js';

test('boards, lists, cards, drag-drop moves, assignees, and private visibility', async () => {
  const srv = await startTestServer();
  try {
    const adminApi = createClient(srv.baseUrl);
    const memberApi = createClient(srv.baseUrl);

    await adminApi('/api/auth/setup', {
      method: 'POST',
      body: { username: 'xangabe', displayName: 'Admin MKS', password: 'password123' },
    });

    const memberRes = await adminApi('/api/users', {
      method: 'POST',
      body: {
        username: 'rina',
        displayName: 'Rina Kusuma',
        password: 'password123',
        role: 'member',
      },
    });
    const rinaId = memberRes.data.user.id;

    await memberApi('/api/auth/login', {
      method: 'POST',
      body: { username: 'rina', password: 'password123' },
    });

    // Create a team board with 3 default lists
    const boardRes = await adminApi('/api/boards', {
      method: 'POST',
      body: { title: 'Roadmap MKS', background: 'emerald', visibility: 'team' },
    });
    assert.equal(boardRes.status, 201);
    const boardId = boardRes.data.board.id;
    assert.equal(boardRes.data.lists.length, 4);
    const [todoList, progressList, doneList] = boardRes.data.lists;

    // Member can access team board and add cards
    const card1Res = await memberApi(`/api/lists/${todoList.id}/cards`, {
      method: 'POST',
      body: { title: 'Desain UI Kanban' },
    });
    const card2Res = await memberApi(`/api/lists/${todoList.id}/cards`, {
      method: 'POST',
      body: { title: 'Setup Database SQLite' },
    });
    assert.equal(card1Res.status, 201);
    assert.equal(card2Res.status, 201);

    // Move card2 to index 0 of In Progress
    const moveRes = await memberApi(`/api/cards/${card2Res.data.card.id}/move`, {
      method: 'PATCH',
      body: { targetListId: progressList.id, targetIndex: 0 },
    });
    assert.equal(moveRes.status, 200);
    assert.equal(moveRes.data.card.listId, progressList.id);

    // Assign Rina to card2
    const assignRes = await adminApi(`/api/cards/${card2Res.data.card.id}/assignees`, {
      method: 'PUT',
      body: { userIds: [rinaId] },
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.card.assignees.length, 1);
    assert.equal(assignRes.data.card.assignees[0].username, 'rina');

    // Reorder Done list to index 0
    const moveListRes = await adminApi(`/api/lists/${doneList.id}/move`, {
      method: 'PATCH',
      body: { targetIndex: 0 },
    });
    assert.equal(moveListRes.status, 200);

    const detail = await memberApi(`/api/boards/${boardId}`);
    assert.deepEqual(
      detail.data.lists.map((l) => l.title),
      ['FOR REVIEW', 'TO DO', 'ON PROGRESS', 'COMPLETED']
    );

    // Create a private board by admin -> member cannot see until added
    const privRes = await adminApi('/api/boards', {
      method: 'POST',
      body: { title: 'Keuangan Rahasia', visibility: 'private' },
    });
    const privBoardId = privRes.data.board.id;

    const deniedGet = await memberApi(`/api/boards/${privBoardId}`);
    assert.equal(deniedGet.status, 404);

    await adminApi(`/api/boards/${privBoardId}/members`, {
      method: 'POST',
      body: { userId: rinaId },
    });

    const allowedGet = await memberApi(`/api/boards/${privBoardId}`);
    assert.equal(allowedGet.status, 200);
    assert.equal(allowedGet.data.board.title, 'Keuangan Rahasia');
  } finally {
    await srv.close();
  }
});
