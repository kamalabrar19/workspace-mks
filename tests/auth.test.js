import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';
import { hashPassword, verifyPassword } from '../server/auth.js';

import { startTestServer, createClient } from './helpers.js';

test('hashPassword and verifyPassword validate matching passwords only', () => {
  const hash = hashPassword('rahasia-mks-123');
  assert.equal(verifyPassword('rahasia-mks-123', hash), true);
  assert.equal(verifyPassword('salah-password', hash), false);
});

test('first-run admin setup, duplicate setup rejection, login, and role protection', async () => {
  const srv = await startTestServer();
  try {
    const adminApi = createClient(srv.baseUrl);
    const memberApi = createClient(srv.baseUrl);

    const status1 = await adminApi('/api/auth/status');
    assert.equal(status1.status, 200);
    assert.equal(status1.data.needsSetup, true);

    const setupRes = await adminApi('/api/auth/setup', {
      method: 'POST',
      body: { username: 'xangabe', displayName: 'Kamal MKS', password: 'password123' },
    });
    assert.equal(setupRes.status, 201);
    assert.equal(setupRes.data.user.role, 'admin');

    // Second setup attempt must be rejected
    const dupSetup = await memberApi('/api/auth/setup', {
      method: 'POST',
      body: { username: 'hacker', displayName: 'Hacker', password: 'password123' },
    });
    assert.equal(dupSetup.status, 409);

    // Admin creates a member user
    const createMember = await adminApi('/api/users', {
      method: 'POST',
      body: {
        username: 'andi',
        displayName: 'Andi Wijaya',
        password: 'memberpass123',
        role: 'member',
      },
    });
    assert.equal(createMember.status, 201);
    assert.equal(createMember.data.user.role, 'member');

    // Member logs in
    const memberLogin = await memberApi('/api/auth/login', {
      method: 'POST',
      body: { username: 'andi', password: 'memberpass123' },
    });
    assert.equal(memberLogin.status, 200);
    assert.equal(memberLogin.data.user.username, 'andi');

    // Member cannot create another user (403)
    const forbiddenCreate = await memberApi('/api/users', {
      method: 'POST',
      body: {
        username: 'budi',
        displayName: 'Budi',
        password: 'memberpass123',
        role: 'member',
      },
    });
    assert.equal(forbiddenCreate.status, 403);

    // Admin deactivates member -> member session gets rejected
    const deactivate = await adminApi(`/api/users/${createMember.data.user.id}`, {
      method: 'PATCH',
      body: { isActive: false },
    });
    assert.equal(deactivate.status, 200);

    const meAfterDeactivate = await memberApi('/api/auth/me');
    assert.equal(meAfterDeactivate.status, 401);
  } finally {
    await srv.close();
  }
});
