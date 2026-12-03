import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const DEFAULT_BOARD_LABELS = [
  { name: 'Hijau', color: '#22c55e' },
  { name: 'Kuning', color: '#eab308' },
  { name: 'Oranye', color: '#f97316' },
  { name: 'Merah', color: '#ef4444' },
  { name: 'Ungu', color: '#a855f7' },
  { name: 'Biru', color: '#3b82f6' },
];

function ensureColumn(db, tableName, columnName, columnDef) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const exists = cols.some((col) => col.name === columnName);
  if (!exists) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef};`);
  }
}

export function ensureDefaultBoardLabels(db, boardId) {
  const existing = db
    .prepare('SELECT COUNT(*) AS count FROM board_labels WHERE board_id = ?')
    .get(boardId);
  if (Number(existing?.count || 0) > 0) return;

  const insert = db.prepare(
    'INSERT INTO board_labels (id, board_id, name, color, position) VALUES (?, ?, ?, ?, ?)'
  );
  DEFAULT_BOARD_LABELS.forEach((lbl, idx) => {
    insert.run(randomUUID(), boardId, lbl.name, lbl.color, idx);
  });
}

function runIdempotentMigrations(db) {
  // Upgrade cards table safely without losing existing data
  ensureColumn(db, 'cards', 'cover_color', 'TEXT');
  ensureColumn(db, 'cards', 'cover_mode', "TEXT NOT NULL DEFAULT 'half'");
  ensureColumn(db, 'cards', 'due_date', 'TEXT');
  ensureColumn(db, 'cards', 'due_completed', 'INTEGER NOT NULL DEFAULT 0');

  // New tables for Trello-style features
  db.exec(`
    CREATE TABLE IF NOT EXISTS card_stickers (
      id TEXT PRIMARY KEY,
      card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      x REAL NOT NULL DEFAULT 82,
      y REAL NOT NULL DEFAULT 8,
      rotation REAL NOT NULL DEFAULT -6
    );

    CREATE TABLE IF NOT EXISTS board_labels (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS card_labels (
      card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
      label_id TEXT NOT NULL REFERENCES board_labels(id) ON DELETE CASCADE,
      PRIMARY KEY (card_id, label_id)
    );

    CREATE TABLE IF NOT EXISTS card_checklists (
      id TEXT PRIMARY KEY,
      card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      position INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS card_checklist_items (
      id TEXT PRIMARY KEY,
      checklist_id TEXT NOT NULL REFERENCES card_checklists(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS card_comments (
      id TEXT PRIMARY KEY,
      card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS board_activities (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
      card_id TEXT REFERENCES cards(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action_text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  ensureColumn(db, 'board_labels', 'position', 'INTEGER NOT NULL DEFAULT 0');

  // Repair board_activities FK cascade if created earlier without ON DELETE CASCADE on card_id
  const actSchema = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'board_activities'")
    .get();
  if (actSchema?.sql && !/card_id[^,)]*ON DELETE CASCADE/i.test(actSchema.sql)) {
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      withTransaction(db, () => {
        db.exec(`
          CREATE TABLE board_activities_v2 (
            id TEXT PRIMARY KEY,
            board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
            card_id TEXT REFERENCES cards(id) ON DELETE CASCADE,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            action_text TEXT NOT NULL,
            created_at TEXT NOT NULL
          );
          INSERT INTO board_activities_v2 (id, board_id, card_id, user_id, action_text, created_at)
          SELECT id, board_id, card_id, user_id, action_text, created_at FROM board_activities;
          DROP TABLE board_activities;
          ALTER TABLE board_activities_v2 RENAME TO board_activities;
        `);
      });
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_card_stickers_card ON card_stickers(card_id);
    CREATE INDEX IF NOT EXISTS idx_board_labels_board ON board_labels(board_id, position);
    CREATE INDEX IF NOT EXISTS idx_card_labels_card ON card_labels(card_id);
    CREATE INDEX IF NOT EXISTS idx_card_checklists_card ON card_checklists(card_id, position);
    CREATE INDEX IF NOT EXISTS idx_card_checklist_items_cl ON card_checklist_items(checklist_id, position);
    CREATE INDEX IF NOT EXISTS idx_card_comments_card ON card_comments(card_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_board_activities_board ON board_activities(board_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_board_activities_card ON board_activities(card_id, created_at);
  `);

  // Ensure existing boards receive the 6 default labels if they have none
  const existingBoards = db.prepare('SELECT id FROM boards WHERE is_archived = 0').all();
  for (const row of existingBoards) {
    ensureDefaultBoardLabels(db, row.id);
  }
}

export function createDatabase(dbPath = './data/mks-board.db') {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
      avatar_color TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS boards (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      background TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'team' CHECK (visibility IN ('team', 'private')),
      created_by TEXT NOT NULL REFERENCES users(id),
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS board_members (
      board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
      PRIMARY KEY (board_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS board_stars (
      board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (board_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS lists (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      position INTEGER NOT NULL,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
      board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS card_assignees (
      card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_at TEXT NOT NULL,
      PRIMARY KEY (card_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_lists_board_pos ON lists(board_id, position);
    CREATE INDEX IF NOT EXISTS idx_cards_list_pos ON cards(list_id, position);
    CREATE INDEX IF NOT EXISTS idx_cards_board ON cards(board_id);
  `);

  runIdempotentMigrations(db);
  withTransaction(db, () => {
    db.exec(`CREATE TABLE IF NOT EXISTS card_report_entries(id TEXT PRIMARY KEY,card_id TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES users(id),day TEXT NOT NULL,title TEXT NOT NULL,summary TEXT NOT NULL,source TEXT NOT NULL,UNIQUE(card_id,user_id,day));
      CREATE INDEX IF NOT EXISTS idx_report_entry_day ON card_report_entries(user_id,day)`);
    if (db.prepare('PRAGMA table_info(lists)').all().some(c=>c.name==='stage')) return;
    db.exec("ALTER TABLE lists ADD COLUMN stage TEXT; UPDATE lists SET stage=lower(trim(title)) WHERE lower(trim(title)) IN ('to do','in progress','done','daily report')");
    const templates=db.prepare("SELECT board_id FROM lists WHERE is_archived=0 GROUP BY board_id HAVING count(DISTINCT CASE WHEN stage IN ('to do','in progress','done') THEN stage END)=3 AND sum(CASE WHEN stage='daily report' THEN 1 ELSE 0 END)=0").all();
    for(const {board_id} of templates)db.prepare("INSERT INTO lists(id, board_id,title,position,created_at,stage) SELECT ?,?,'Daily Report',max(position)+1000,?,'daily report' FROM lists WHERE board_id=?").run(randomUUID(),board_id,new Date().toISOString(),board_id);
  });

  withTransaction(db, () => {
    ensureColumn(db, 'users', 'ui_theme', "TEXT NOT NULL DEFAULT 'atelier'");
    ensureColumn(db, 'users', 'can_access_company_mgmt', 'INTEGER NOT NULL DEFAULT 0');
    const hasTrigger = db.prepare('PRAGMA table_info(lists)').all().some(c => c.name === 'is_report_trigger');
    ensureColumn(db, 'lists', 'is_report_trigger', 'INTEGER NOT NULL DEFAULT 0');
    if (!hasTrigger) db.exec("UPDATE lists SET is_report_trigger=1 WHERE stage='daily report'");
    db.exec(`
      CREATE TABLE IF NOT EXISTS company_clients (
        id TEXT PRIMARY KEY, company_name TEXT NOT NULL, project_name TEXT NOT NULL,
        request_date TEXT NOT NULL, pic_name TEXT NOT NULL DEFAULT '', pic_phone TEXT NOT NULL DEFAULT '',
        pic_email TEXT NOT NULL DEFAULT '', proposal_submit_date TEXT NOT NULL DEFAULT '',
        program_title TEXT NOT NULL DEFAULT '', program_price REAL NOT NULL DEFAULT 0 CHECK(program_price>=0),
        deal_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(deal_status IN ('PENDING','GOAL','LOST')),
        project_status TEXT NOT NULL DEFAULT 'NOT YET' CHECK(project_status IN ('NOT YET','DONE')),
        payment_status TEXT NOT NULL DEFAULT 'WAITING PAYMENT' CHECK(payment_status IN ('WAITING PAYMENT','PAID')),
        payment_account TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS company_associates (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '', expertise TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
    `);
  });
  return db;
}

export function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors when connection already closed
    }
    throw err;
  }
}
