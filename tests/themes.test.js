import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startTestServer, createClient } from './helpers.js';
import { createDatabase } from '../server/db.js';
import { WORKSPACE_THEMES } from '../shared/workspaceThemes.js';

test('all users can persist their own theme without changing another account or permissions', async t => {
  const srv = await startTestServer();
  t.after(() => srv.close());
  const admin = createClient(srv.app);
  const result = await admin('/api/auth/setup', { method: 'POST', body: { username: 'xangabe', displayName: 'Admin', password: 'password123' } });
  const adminId = result.data.user.id;
  const events = [];
  t.mock.method(srv.eventBus, 'broadcast', (...args) => events.push(args));
  assert.equal((await createClient(srv.app)('/api/auth/preferences', { method: 'PATCH', body: { uiTheme: 'midnight' } })).status, 401);
  for (const username of ['member', 'owner']) {
    await admin('/api/users', { method: 'POST', body: { username, displayName: username, password: 'password123' } });
    const client = createClient(srv.app);
    await client('/api/auth/login', { method: 'POST', body: { username, password: 'password123' } });
    for (const theme of WORKSPACE_THEMES) {
      const update = await client('/api/auth/preferences', { method: 'PATCH', body: { uiTheme: theme.id, userId: adminId, role: 'admin', canAccessCompanyMgmt: true } });
      assert.equal(update.status, 200);
      assert.equal(update.data.user.uiTheme, theme.id);
      assert.equal(update.data.user.role, 'member');
      if (username === 'member') assert.equal(update.data.user.canAccessCompanyMgmt, false);
      assert.equal((await admin('/api/auth/me')).data.user.uiTheme, 'atelier');
    }
    assert.equal((await client('/api/auth/preferences', { method: 'PATCH', body: { uiTheme: 'invalid' } })).status, 400);
    const secondDevice = createClient(srv.app);
    const login = await secondDevice('/api/auth/login', { method: 'POST', body: { username, password: 'password123' } });
    assert.equal(login.data.user.uiTheme, 'rose-noir');
    assert.equal((await client('/api/auth/me')).data.user.uiTheme, 'rose-noir');
  }
  assert.equal(events.filter(([, payload]) => payload.type === 'preferences_changed').length, 10);
});

test('theme migration safely upgrades legacy users and preserves choices on reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mks-themes-'));
  const path = join(dir, 'theme.db');
  let db;
  try {
    db = createDatabase(path);
    db.exec("INSERT INTO users(id,username,display_name,password_hash,role,avatar_color,created_at) VALUES('u','member','Member','hash','member','#fff','2026-12-03'); ALTER TABLE users DROP COLUMN ui_theme;");
    db.close(); db = createDatabase(path);
    assert.equal(db.prepare('SELECT ui_theme FROM users').get().ui_theme, 'atelier');
    db.exec("UPDATE users SET ui_theme='sage'");
    db.close(); db = createDatabase(path);
    assert.equal(db.prepare('SELECT ui_theme FROM users').get().ui_theme, 'sage');
    assert.equal(db.prepare('SELECT username FROM users').get().username, 'member');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db?.close(); rmSync(dir, { recursive: true, force: true }); }
});
