/**
 * settingsRepository.js
 *
 * Pure CRUD helpers for the `app_settings` key-value table.
 * Every function accepts `db` (SQLiteDatabase) as its first argument.
 */

/**
 * Fetch a single setting value by key.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} key
 * @returns {Promise<string|null>}
 */
export async function getSetting(db, key) {
  const row = await db.getFirstAsync(
    'SELECT value FROM app_settings WHERE key = ?',
    [key]
  );
  return row ? row.value : null;
}

/**
 * Insert or update a setting value.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} key
 * @param {string} value
 * @returns {Promise<void>}
 */
export async function setSetting(db, key, value) {
  await db.runAsync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    [key, String(value), Date.now()]
  );
}

/**
 * Fetch all persisted settings as a key-value map.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @returns {Promise<Record<string, string>>}
 */
export async function getAllSettings(db) {
  const rows = await db.getAllAsync('SELECT key, value FROM app_settings');
  const settings = {};
  for (const row of rows) {
    settings[row.key] = row.value;
  }
  return settings;
}
