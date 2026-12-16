import fs from 'fs';
import path from 'path';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';

let SQL: Awaited<ReturnType<typeof initSqlJs>> | null = null;
let dbInstance: Database | null = null;
let currentDbFile: string | null = null;

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  home_city TEXT NOT NULL DEFAULT '',
  travel_interests TEXT NOT NULL DEFAULT '[]',
  preferred_travel_style TEXT NOT NULL DEFAULT 'Slow & Immersive',
  previous_trips TEXT NOT NULL DEFAULT '[]',
  is_verified INTEGER NOT NULL DEFAULT 0,
  wing_pass_status TEXT NOT NULL DEFAULT 'none',
  show_home_city INTEGER NOT NULL DEFAULT 1,
  show_previous_trips INTEGER NOT NULL DEFAULT 1,
  email_notifications INTEGER NOT NULL DEFAULT 1,
  emergency_contact_name TEXT NOT NULL DEFAULT '',
  emergency_contact_phone TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flocks (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  organizer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  cover_image_url TEXT NOT NULL,
  travel_category TEXT NOT NULL,
  destination TEXT NOT NULL,
  destination_lat REAL,
  destination_lng REAL,
  starting_location TEXT NOT NULL,
  departure_date TEXT NOT NULL,
  return_date TEXT NOT NULL,
  estimated_budget INTEGER NOT NULL DEFAULT 0,
  budget_breakdown TEXT NOT NULL DEFAULT '[]',
  transport_preference TEXT NOT NULL DEFAULT '',
  accommodation_preference TEXT NOT NULL DEFAULT '',
  itinerary TEXT NOT NULL DEFAULT '[]',
  min_members INTEGER NOT NULL DEFAULT 2,
  max_members INTEGER NOT NULL DEFAULT 12,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  join_mode TEXT NOT NULL DEFAULT 'instant' CHECK (join_mode IN ('instant', 'approval')),
  gender_preference TEXT NOT NULL DEFAULT 'any' CHECK (gender_preference IN ('any', 'women_only', 'men_only')),
  travel_style TEXT NOT NULL DEFAULT 'Slow & Immersive',
  member_requirements TEXT NOT NULL DEFAULT '',
  community_guidelines TEXT NOT NULL DEFAULT '',
  emergency_info TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'full', 'closed', 'in_progress', 'completed', 'cancelled')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  trending_score INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_members (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  status TEXT NOT NULL DEFAULT 'joined' CHECK (status IN ('joined', 'left', 'removed')),
  joined_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(flock_id, user_id)
);

CREATE TABLE IF NOT EXISTS flock_join_requests (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_invitations (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  inviter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  invitee_email TEXT,
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_posts (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_type TEXT NOT NULL DEFAULT 'update' CHECK (post_type IN ('update', 'photo', 'question', 'tip', 'announcement')),
  content TEXT NOT NULL,
  image_url TEXT,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES flock_posts(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_reactions (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES flock_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(post_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS flock_messages (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  image_url TEXT,
  reply_to_id TEXT REFERENCES flock_messages(id) ON DELETE SET NULL,
  is_announcement INTEGER NOT NULL DEFAULT 0,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_message_reads (
  message_id TEXT NOT NULL REFERENCES flock_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS flock_events (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('pre_trip', 'planning', 'meetup', 'departure', 'reunion')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL,
  location TEXT NOT NULL,
  meeting_link TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_event_attendees (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES flock_events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rsvp_status TEXT NOT NULL CHECK (rsvp_status IN ('going', 'maybe', 'not_going')),
  updated_at TEXT NOT NULL,
  UNIQUE(event_id, user_id)
);

CREATE TABLE IF NOT EXISTS flock_expenses (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('transport', 'stay', 'food', 'activities', 'gear', 'other')),
  amount REAL NOT NULL CHECK (amount > 0),
  paid_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expense_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_expense_splits (
  id TEXT PRIMARY KEY,
  expense_id TEXT NOT NULL REFERENCES flock_expenses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  share_amount REAL NOT NULL CHECK (share_amount >= 0),
  is_settled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE(expense_id, user_id)
);

CREATE TABLE IF NOT EXISTS flock_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  flock_id TEXT REFERENCES flocks(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_url TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('flock', 'post', 'message', 'user')),
  target_id TEXT NOT NULL,
  flock_id TEXT REFERENCES flocks(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_reviews (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  reviewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  highlights TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(flock_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS flock_media (
  id TEXT PRIMARY KEY,
  flock_id TEXT REFERENCES flocks(id) ON DELETE CASCADE,
  uploader_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  context TEXT NOT NULL DEFAULT 'post',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flock_location_shares (
  id TEXT PRIMARY KEY,
  flock_id TEXT NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(flock_id, user_id)
);

CREATE TABLE IF NOT EXISTS flock_blocks (
  id TEXT PRIMARY KEY,
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE(blocker_id, blocked_user_id)
);

CREATE INDEX IF NOT EXISTS idx_flocks_status ON flocks(status);
CREATE INDEX IF NOT EXISTS idx_flocks_destination ON flocks(destination);
CREATE INDEX IF NOT EXISTS idx_flocks_departure ON flocks(departure_date);
CREATE INDEX IF NOT EXISTS idx_flock_members_flock ON flock_members(flock_id, status);
CREATE INDEX IF NOT EXISTS idx_flock_members_user ON flock_members(user_id, status);
CREATE INDEX IF NOT EXISTS idx_flock_requests_flock ON flock_join_requests(flock_id, status);
CREATE INDEX IF NOT EXISTS idx_flock_invites_token ON flock_invitations(token);
CREATE INDEX IF NOT EXISTS idx_flock_posts_flock ON flock_posts(flock_id, created_at);
CREATE INDEX IF NOT EXISTS idx_flock_messages_flock ON flock_messages(flock_id, created_at);
CREATE INDEX IF NOT EXISTS idx_flock_events_flock ON flock_events(flock_id, event_date);
CREATE INDEX IF NOT EXISTS idx_flock_expenses_flock ON flock_expenses(flock_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_flock_notifications_user ON flock_notifications(user_id, is_read, created_at);
`;

export async function initDb(dbFilePath?: string): Promise<Database> {
  if (!SQL) {
    SQL = await initSqlJs();
  }
  const targetFile = dbFilePath ?? process.env.FLOCKS_DB_PATH ?? path.resolve(process.cwd(), 'data', 'flocks.db');
  currentDbFile = targetFile;

  if (targetFile !== ':memory:' && fs.existsSync(targetFile)) {
    const fileBuf = fs.readFileSync(targetFile);
    dbInstance = new SQL.Database(fileBuf);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run(SCHEMA_SQL);
  persistDb();
  return dbInstance;
}

export function getDb(): Database {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return dbInstance;
}

export function persistDb(): void {
  if (!dbInstance || !currentDbFile || currentDbFile === ':memory:') return;
  const dir = path.dirname(currentDbFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const data = dbInstance.export();
  fs.writeFileSync(currentDbFile, Buffer.from(data));
}

export function queryAll<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(sql: string, params: SqlValue[] = [], persist = true): void {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  if (persist) persistDb();
}

export function runTransaction(fn: () => void): void {
  const db = getDb();
  db.run('BEGIN TRANSACTION');
  try {
    fn();
    db.run('COMMIT');
    persistDb();
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
}
