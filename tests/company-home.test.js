import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { createDatabase } from '../server/db.js';
import { createBoardEventBus } from '../server/events.js';
import { startTestServer, createClient } from './helpers.js';

async function fixture(t) {
  const srv = await startTestServer();
  t.after(() => srv.close());
  const admin = createClient(srv.app);
  await admin('/api/auth/setup', { method: 'POST', body: { username: 'xangabe', displayName: 'Admin', password: 'password123' } });
  const people = {};
  for (const username of ['owner', 'staff', 'member', 'otheradmin']) {
    const result = await admin('/api/users', { method: 'POST', body: { username, displayName: username, password: 'password123', role: username === 'otheradmin' ? 'admin' : 'member' } });
    const api = createClient(srv.app);
    await api('/api/auth/login', { method: 'POST', body: { username, password: 'password123' } });
    people[username] = { api, id: result.data.user.id };
  }
  return { ...srv, admin, ...people };
}
const client = { company_name: 'PT Contoh', project_name: 'Pelatihan', request_date: '2026-12-03', pic_email: 'pic@example.com', program_price: 15000000 };

test('company access is restricted for every CRUD endpoint, grants and revocations apply to existing sessions', async t => {
  const { admin, member, staff, owner, otheradmin, app } = await fixture(t);
  const anonymous = createClient(app);
  for (const resource of ['clients', 'associates']) {
    assert.equal((await anonymous(`/api/company/${resource}`)).status, 401);
    for (const denied of [member, staff, otheradmin]) {
      for (const [method, suffix] of [['GET', ''], ['GET', '/unknown'], ['POST', ''], ['PATCH', '/unknown'], ['DELETE', '/unknown']]) {
        assert.equal((await denied.api(`/api/company/${resource}${suffix}`, { method, ...(method === 'POST' || method === 'PATCH' ? { body: {} } : {}) })).status, 403);
      }
    }
    assert.equal((await owner.api(`/api/company/${resource}`)).status, 200);
  }
  assert.equal((await member.api(`/api/users/${member.id}`, { method: 'PATCH', body: { canAccessCompanyMgmt: true } })).status, 403);
  assert.equal((await otheradmin.api(`/api/users/${staff.id}`, { method: 'PATCH', body: { canAccessCompanyMgmt: true } })).status, 403);
  assert.equal((await admin(`/api/users/${staff.id}`, { method: 'PATCH', body: { canAccessCompanyMgmt: 'true' } })).status, 400);
  assert.equal((await admin(`/api/users/${staff.id}`, { method: 'PATCH', body: { canAccessCompanyMgmt: true } })).status, 200);
  assert.equal((await staff.api('/api/auth/me')).data.user.canAccessCompanyMgmt, true);
  assert.equal((await staff.api('/api/company/clients', { method: 'POST', body: client })).status, 201);
  await admin(`/api/users/${staff.id}`, { method: 'PATCH', body: { canAccessCompanyMgmt: false } });
  assert.equal((await staff.api('/api/company/clients')).status, 403);
  assert.equal((await owner.api('/api/boards', { method: 'POST', body: { title: 'Blocked' } })).status, 403);
  assert.equal((await owner.api('/api/reports', { method: 'PUT', body: { day: '2026-12-03', body: 'Blocked' } })).status, 403);
});

test('CRM and associates validate, persist, filter, and emit invalidations without private data', async t => {
  const { admin, owner, eventBus } = await fixture(t);
  const events = [];
  t.mock.method(eventBus, 'broadcastBoardUpdate', (...args) => events.push(args));
  const created = await owner.api('/api/company/clients', { method: 'POST', body: client });
  assert.equal(created.status, 201);
  const id = created.data.row.id;
  for (const patch of [{ deal_status: 'INVALID' }, { program_price: -1 }, { program_price: '1000' }, { request_date: '2026-02-30' }, { pic_email: 'invalid' }, { payment_account: 'Unknown' }, { payment_status: 'PAID' }]) {
    assert.equal((await admin(`/api/company/clients/${id}`, { method: 'PATCH', body: patch })).status, 400);
  }
  const update = await owner.api(`/api/company/clients/${id}`, { method: 'PATCH', body: { deal_status: 'GOAL', payment_account: 'Pribadi Monica', project_status: 'DONE', payment_status: 'PAID' } });
  assert.equal(update.status, 200);
  assert.equal(update.data.row.program_price, 15000000);
  assert.equal((await admin('/api/company/clients?status=GOAL&q=contoh')).data.rows.length, 1);
  assert.equal((await admin('/api/company/clients?status=LOST')).data.rows.length, 0);
  const associate = await owner.api('/api/company/associates', { method: 'POST', body: { name: 'Dr. Trainer', phone: '+628123', email: 'trainer@example.com', expertise: 'Komunikasi, Leadership' } });
  assert.equal(associate.status, 201);
  const aid = associate.data.row.id;
  assert.equal((await admin('/api/company/associates?expertise=leadership')).data.rows.length, 1);
  assert.equal((await admin('/api/company/associates?expertise=finance')).data.rows.length, 0);
  assert.equal((await admin(`/api/company/associates/${aid}`, { method: 'PATCH', body: { phone: '0812345' } })).status, 200);
  assert.equal((await admin(`/api/company/associates/${aid}`)).data.row.phone, '0812345');
  assert.equal((await admin(`/api/company/associates/${aid}`, { method: 'DELETE' })).status, 200);
  assert.equal((await admin(`/api/company/clients/${id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await admin(`/api/company/clients/${id}`)).status, 404);
  assert.equal(events.length, 6);
  assert.ok(events.every(([channel, payload]) => channel === 'workspace' && JSON.stringify(payload) === '{"type":"invalidate"}'));
});

test('renaming and reordering report columns preserve automatic reports and custom triggers', async t => {
  const { admin, db } = await fixture(t);
  // No remote model calls in this test: local summary is committed synchronously.
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline'); });
  const { board, lists } = (await admin('/api/boards', { method: 'POST', body: { title: 'Adjustable' } })).data;
  assert.deepEqual(lists.map(l => l.title), ['TO DO', 'ON PROGRESS', 'FOR REVIEW', 'COMPLETED']);
  assert.equal(lists[3].isReportTrigger, true);
  await admin(`/api/lists/${lists[3].id}`, { method: 'PATCH', body: { title: 'Tuntas' } });
  await admin(`/api/lists/${lists[3].id}/move`, { method: 'PATCH', body: { targetIndex: 0 } });
  const { card } = (await admin(`/api/lists/${lists[0].id}/cards`, { method: 'POST', body: { title: 'Deliverable' } })).data;
  await admin(`/api/cards/${card.id}/move`, { method: 'PATCH', body: { targetListId: lists[3].id, targetIndex: 0 } });
  assert.equal(db.prepare('SELECT count(*) AS n FROM card_report_entries').get().n, 1);
  await admin(`/api/lists/${lists[3].id}`, { method: 'PATCH', body: { isReportTrigger: false } });
  const { list } = (await admin(`/api/boards/${board.id}/lists`, { method: 'POST', body: { title: 'Custom final' } })).data;
  await admin(`/api/lists/${list.id}`, { method: 'PATCH', body: { isReportTrigger: true } });
  const { card: second } = (await admin(`/api/lists/${lists[0].id}/cards`, { method: 'POST', body: { title: 'Second' } })).data;
  await admin(`/api/cards/${second.id}/move`, { method: 'PATCH', body: { targetListId: lists[3].id, targetIndex: 0 } });
  assert.equal(db.prepare('SELECT count(*) AS n FROM card_report_entries').get().n, 1);
  await admin(`/api/cards/${second.id}/move`, { method: 'PATCH', body: { targetListId: list.id, targetIndex: 0 } });
  assert.equal(db.prepare('SELECT count(*) AS n FROM card_report_entries').get().n, 2);
});

test('Home groups personal tasks, flags overdue/stale work, calculates progress, and respects private boards', async t => {
  const { admin, member, db } = await fixture(t);
  const { lists } = (await member.api('/api/boards', { method: 'POST', body: { title: 'Team' } })).data;
  const ids = [];
  for (const [index, title] of [[0, 'Today'], [1, 'Stale'], [3, 'Complete']]) {
    const { card } = (await member.api(`/api/lists/${lists[index].id}/cards`, { method: 'POST', body: { title } })).data;
    ids.push(card.id);
  }
  const today = (await member.api('/api/home')).data.today;
  db.prepare('UPDATE cards SET due_date=? WHERE id=?').run(`${today}T05:00:00Z`, ids[0]);
  db.prepare('UPDATE cards SET updated_at=? WHERE id=?').run(new Date(Date.now() - 4 * 86400000).toISOString(), ids[1]);
  const { lists: privateLists } = (await admin('/api/boards', { method: 'POST', body: { title: 'Secret', visibility: 'private' } })).data;
  await admin(`/api/lists/${privateLists[0].id}/cards`, { method: 'POST', body: { title: 'Secret task' } });
  const result = await member.api('/api/home');
  assert.equal(result.status, 200);
  assert.ok(result.data.daily.some(c => c.id === ids[0]));
  assert.ok(result.data.followUp.some(c => c.id === ids[1]));
  assert.ok(result.data.followUp.some(c => c.id === ids[0]));
  assert.ok(!JSON.stringify(result.data).includes('Secret'));
  const progress = result.data.members.find(u => u.id === member.id);
  assert.equal(progress.completed, 1);
  assert.equal(progress.progress, Math.round(100 / progress.total));
});

test('migration preserves legacy boards, flags, company records and permissions across reopens', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mks-company-migration-'));
  const path = join(dir, 'test.db');
  let db;
  try {
    db = createDatabase(path);
    db.exec(`INSERT INTO users(id,username,display_name,password_hash,role,avatar_color,created_at) VALUES('u','staff','Staff','hash','member','#fff','2026-01-01');
      INSERT INTO boards(id,title,background,created_by,created_at) VALUES('b','Legacy','ocean','u','2026-01-01');
      INSERT INTO lists(id,board_id,title,position,created_at,stage) VALUES('l','b','Daily Report',1000,'2026-01-01','daily report');
      INSERT INTO company_associates(id,name,created_at,updated_at) VALUES('a','Existing partner','2026-01-01','2026-01-01');
      ALTER TABLE lists DROP COLUMN is_report_trigger;
      ALTER TABLE users DROP COLUMN can_access_company_mgmt;`);
    db.close(); db = createDatabase(path);
    assert.equal(db.prepare("SELECT is_report_trigger FROM lists WHERE id='l'").get().is_report_trigger, 1);
    assert.equal(db.prepare("SELECT can_access_company_mgmt FROM users WHERE id='u'").get().can_access_company_mgmt, 0);
    db.exec("UPDATE users SET can_access_company_mgmt=1; UPDATE lists SET is_report_trigger=0");
    db.close(); db = createDatabase(path);
    assert.equal(db.prepare('SELECT name FROM company_associates').get().name, 'Existing partner');
    assert.equal(db.prepare('SELECT title,is_report_trigger FROM lists').get().title, 'Daily Report');
    assert.equal(db.prepare('SELECT is_report_trigger FROM lists').get().is_report_trigger, 0);
    assert.equal(db.prepare('SELECT can_access_company_mgmt FROM users').get().can_access_company_mgmt, 1);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db?.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('workspace SSE receives generic board invalidations and closes expired subscriptions', () => {
  const bus = createBoardEventBus();
  const res = new EventEmitter();
  const chunks = [];
  let authorized = true;
  res.setHeader = () => {};
  res.write = chunk => chunks.push(chunk);
  res.end = () => res.emit('close');
  try {
    bus.subscribe('workspace', res, () => authorized);
    bus.broadcastBoardUpdate('private-board', { title: 'Confidential card' });
    assert.ok(chunks.some(c => c.includes('invalidate')));
    assert.ok(!chunks.some(c => c.includes('Confidential')));
    authorized = false;
    const count = chunks.length;
    bus.broadcastBoardUpdate('workspace', { type: 'invalidate' });
    assert.equal(chunks.length, count);
  } finally { bus.closeAll(); }
});
