import * as SQLite from 'expo-sqlite';
import migrations from './migrations';

// ---------------------------------------------------------------------------
// Singleton DB instance
// ---------------------------------------------------------------------------
let _db = null;

/**
 * Returns the already-opened database instance.
 * Throws if `initDatabase()` has not been called yet.
 */
export function getDb() {
  if (!_db) {
    throw new Error(
      '[db] Database not initialised. Call initDatabase() first.'
    );
  }
  return _db;
}

// ---------------------------------------------------------------------------
// Migration helpers
// ---------------------------------------------------------------------------

/**
 * Ensure the migrations-tracking table exists and return the current version.
 * @param {SQLite.SQLiteDatabase} db
 * @returns {Promise<number>}
 */
async function getCurrentVersion(db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version INTEGER PRIMARY KEY,
      description TEXT,
      applied_at INTEGER NOT NULL
    );
  `);

  const row = await db.getFirstAsync(
    'SELECT MAX(version) AS version FROM _migrations'
  );
  return row?.version ?? 0;
}

/**
 * Run every migration whose version is greater than `currentVersion`.
 * Each migration SQL may contain multiple statements separated by semicolons;
 * we split and execute them one by one so SQLite doesn't choke.
 *
 * @param {SQLite.SQLiteDatabase} db
 * @param {number} currentVersion
 */
async function applyMigrations(db, currentVersion) {
  const pending = migrations
    .filter((m) => m.version > currentVersion)
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    console.log(
      `[db] Applying migration v${migration.version}: ${migration.description}`
    );

    // Split on semicolons, strip blanks, execute each statement individually
    const statements = migration.sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await db.execAsync(statement + ';');
    }

    await db.runAsync(
      'INSERT INTO _migrations (version, description, applied_at) VALUES (?, ?, ?)',
      [migration.version, migration.description ?? null, Date.now()]
    );

    console.log(`[db] Migration v${migration.version} applied.`);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Opens (or creates) the SQLite database, runs pending migrations, and stores
 * the instance in the module-level singleton.
 *
 * Call once at app start (e.g. inside your root layout's useEffect or a
 * top-level provider).
 *
 * @returns {Promise<SQLite.SQLiteDatabase>}
 */
export async function initDatabase() {
  if (_db) {
    return _db;
  }

  // `openDatabaseAsync` creates the file if it doesn't exist
  const db = await SQLite.openDatabaseAsync('splitter.db');

  // Enable WAL mode for better concurrent read performance
  await db.execAsync('PRAGMA journal_mode = WAL;');
  // Enforce foreign-key constraints
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const currentVersion = await getCurrentVersion(db);
  await applyMigrations(db, currentVersion);

  _db = db;
  console.log('[db] Database ready (version', currentVersion, '→', migrations.length, ').');
  return _db;
}

/**
 * Close the database and clear the singleton (useful in tests).
 */
export async function closeDatabase() {
  if (_db) {
    await _db.closeAsync();
    _db = null;
  }
}
