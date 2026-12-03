import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'mks_session';

const AVATAR_COLORS = [
  '#2563eb',
  '#0d9488',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#db2777',
  '#059669',
  '#4f46e5',
];

export function pickAvatarColor(seed = '') {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) {
    sum += seed.charCodeAt(i);
  }
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function createSession(db, userId, ttlHours = 168) {
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + ttlHours * 3600 * 1000);

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(tokenHash, userId, expires.toISOString(), now.toISOString());

  return { token, expiresAt: expires };
}

export function deleteSessionByToken(db, token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function parseCookies(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const value = part.slice(eqIndex + 1).trim();
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

export function formatPublicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    avatarColor: row.avatar_color,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    uiTheme: row.ui_theme || 'atelier',
    canAccessCompanyMgmt: row.username === 'owner' || (row.username === 'xangabe' && row.role === 'admin') || Boolean(row.can_access_company_mgmt),
  };
}

export function getUserFromRequest(db, req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.role, u.avatar_color, u.is_active, u.created_at, u.can_access_company_mgmt, u.ui_theme, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) return null;
  if (!row.is_active || new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return formatPublicUser(row);
}

export function setSessionCookie(res, token, expiresAt, isSecure = false) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Expires=${expiresAt.toUTCString()}`,
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function requireAuth(db) {
  return (req, res, next) => {
    const user = getUserFromRequest(db, req);
    if (!user) {
      return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    }
    req.user = user;
    next();
  };
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin' || req.user.username !== 'xangabe') {
    return res.status(403).json({ error: 'Hanya Admin yang dapat mengakses fitur ini.' });
  }
  next();
}

export function requireSameOrigin(allowedOrigins = []) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return next();
    }
    if (req.headers['sec-fetch-site'] === 'cross-site') {
      return res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
    }
    const origin = req.headers.origin;
    if (origin) {
      const host = req.headers.host;
      const expectedLocal = host ? [`http://${host}`, `https://${host}`] : [];
      const permitted = new Set([...expectedLocal, ...allowedOrigins]);
      if (!permitted.has(origin)) {
        return res.status(403).json({ error: 'Origin tidak diizinkan.' });
      }
    }
    next();
  };
}

export function canAccessBoard(db, board, user) {
  if (!board || board.is_archived) return false;
  if ((user.username === 'xangabe' && user.role === 'admin') || user.username === 'owner') return true;
  if (board.visibility === 'team') return true;
  if (board.created_by === user.id) return true;
  const member = db
    .prepare('SELECT 1 FROM board_members WHERE board_id = ? AND user_id = ?')
    .get(board.id, user.id);
  return Boolean(member);
}

export function canManageBoard(db, board, user) {
  if (!board || board.is_archived) return false;
  if (user.role === 'admin' || board.created_by === user.id) return true;
  const owner = db
    .prepare("SELECT 1 FROM board_members WHERE board_id = ? AND user_id = ? AND role = 'owner'")
    .get(board.id, user.id);
  return Boolean(owner);
}
