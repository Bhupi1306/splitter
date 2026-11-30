/**
 * Database migrations.
 * Each entry is applied in ascending `version` order.
 * Once applied, a version is never re-run.
 */

const migrations = [
  {
    version: 1,
    description: 'Initial schema',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT,
        name TEXT NOT NULL,
        avatar_url TEXT,
        currency_code TEXT DEFAULT 'USD',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        currency_code TEXT DEFAULT 'USD',
        created_by TEXT NOT NULL,
        invite_code TEXT UNIQUE,
        is_archived INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER,
        synced_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS group_members (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES groups(id),
        user_id TEXT,
        name TEXT NOT NULL,
        email TEXT,
        role TEXT DEFAULT 'member',
        joined_at INTEGER NOT NULL,
        left_at INTEGER,
        synced_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES groups(id),
        title TEXT NOT NULL,
        description TEXT,
        amount INTEGER NOT NULL,
        currency_code TEXT DEFAULT 'USD',
        paid_by TEXT NOT NULL,
        split_type TEXT NOT NULL DEFAULT 'equal',
        date INTEGER NOT NULL,
        notes TEXT,
        category TEXT,
        created_by TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER,
        synced_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS expense_splits (
        id TEXT PRIMARY KEY,
        expense_id TEXT NOT NULL REFERENCES expenses(id),
        member_id TEXT NOT NULL,
        amount INTEGER NOT NULL,
        percentage REAL,
        shares INTEGER,
        synced_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS settlements (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES groups(id),
        paid_by_member_id TEXT NOT NULL,
        paid_to_member_id TEXT NOT NULL,
        amount INTEGER NOT NULL,
        currency_code TEXT DEFAULT 'USD',
        date INTEGER NOT NULL,
        notes TEXT,
        created_by TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER,
        synced_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS expense_payments (
        id TEXT PRIMARY KEY,
        expense_id TEXT NOT NULL REFERENCES expenses(id),
        member_id TEXT NOT NULL,
        amount INTEGER NOT NULL,
        currency_code TEXT DEFAULT 'USD',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_expense_payments_expense ON expense_payments(expense_id);

      CREATE INDEX IF NOT EXISTS idx_expenses_group    ON expenses(group_id);
      CREATE INDEX IF NOT EXISTS idx_splits_expense    ON expense_splits(expense_id);
      CREATE INDEX IF NOT EXISTS idx_members_group     ON group_members(group_id);
      CREATE INDEX IF NOT EXISTS idx_settlements_group ON settlements(group_id);
      CREATE TABLE IF NOT EXISTS sync_queue (
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        synced_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_sync_queue_table  ON sync_queue(table_name, record_id);
    `,
  },
  {
    version: 2,
    description: 'Add app_settings table for local preferences',
    sql: `
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `,
  },
  {
    version: 3,
    description: 'Add expense_payments table for multi-payer support',
    sql: `
      CREATE TABLE IF NOT EXISTS expense_payments (
        id TEXT PRIMARY KEY,
        expense_id TEXT NOT NULL REFERENCES expenses(id),
        member_id TEXT NOT NULL,
        amount INTEGER NOT NULL,
        currency_code TEXT DEFAULT 'USD',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_expense_payments_expense ON expense_payments(expense_id);
    `,
  },
  {
    version: 4,
    description: 'Add group_invitations table for shareable group links',
    sql: `
      CREATE TABLE IF NOT EXISTS group_invitations (
        token TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES groups(id),
        created_by TEXT NOT NULL,
        is_revoked INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        revoked_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_group_invitations_group ON group_invitations(group_id);
    `,
  },
];

export default migrations;
