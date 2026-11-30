import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../server/db.js';
import {
  POSITION_STEP,
  computeInsertPosition,
  rebalanceOrderedIds,
} from '../server/ordering.js';

test('computeInsertPosition handles empty, start, middle, end, and rebalance', () => {
  assert.deepEqual(computeInsertPosition([], 0), {
    position: POSITION_STEP,
    needsRebalance: false,
  });

  const items = [
    { id: 'a', position: 1000 },
    { id: 'b', position: 2000 },
    { id: 'c', position: 3000 },
  ];

  assert.deepEqual(computeInsertPosition(items, 0), {
    position: 500,
    needsRebalance: false,
  });

  assert.deepEqual(computeInsertPosition(items, 1), {
    position: 1500,
    needsRebalance: false,
  });

  assert.deepEqual(computeInsertPosition(items, 3), {
    position: 4000,
    needsRebalance: false,
  });

  const tightItems = [
    { id: 'a', position: 1 },
    { id: 'b', position: 2 },
  ];

  assert.equal(computeInsertPosition(tightItems, 0).needsRebalance, true);
  assert.equal(computeInsertPosition(tightItems, 1).needsRebalance, true);
});

test('rebalanceOrderedIds resets positions in increments of 1000', () => {
  const db = createDatabase(':memory:');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (id, username, display_name, password_hash, role, avatar_color, is_active, created_at)
     VALUES ('u1', 'admin', 'Admin', 'salt:hash', 'admin', '#2563eb', 1, ?)`
  ).run(now);
  db.prepare(
    `INSERT INTO boards (id, title, background, visibility, created_by, is_archived, created_at)
     VALUES ('b1', 'Test', 'ocean', 'team', 'u1', 0, ?)`
  ).run(now);
  db.prepare(
    `INSERT INTO lists (id, board_id, title, position, is_archived, created_at)
     VALUES ('l1', 'b1', 'One', 1, 0, ?), ('l2', 'b1', 'Two', 2, 0, ?), ('l3', 'b1', 'Three', 3, 0, ?)`
  ).run(now, now, now);

  rebalanceOrderedIds(db, 'lists', ['l3', 'l1', 'l2']);

  const rows = db
    .prepare('SELECT id, position FROM lists WHERE board_id = ? ORDER BY position ASC')
    .all('b1');
  assert.deepEqual(rows.map((r) => ({ id: r.id, position: r.position })), [
    { id: 'l3', position: 1000 },
    { id: 'l1', position: 2000 },
    { id: 'l2', position: 3000 },
  ]);

  db.close();
});
