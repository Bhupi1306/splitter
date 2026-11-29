/**
 * syncRepository.js
 *
 * Pure CRUD helpers for the `sync_queue` table.
 * Every function accepts `db` (SQLiteDatabase) as its first argument.
 *
 * The sync queue is an ordered log of outbound changes that need to be pushed
 * to the remote backend (Supabase) when connectivity is available.
 *
 * operation values: 'INSERT' | 'UPDATE' | 'DELETE'
 */

// ---------------------------------------------------------------------------
// Enqueue operations
// ---------------------------------------------------------------------------

/**
 * Add an operation to the sync queue.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} entry
 * @param {string} entry.operation   'INSERT' | 'UPDATE' | 'DELETE'
 * @param {string} entry.table_name  Target table name
 * @param {string} entry.record_id   PK of the affected record
 * @param {object} entry.payload     Data snapshot to sync
 * @returns {Promise<void>}
 */
export async function enqueue(db, { operation, table_name, record_id, payload }) {
  await db.runAsync(
    `INSERT INTO sync_queue
       (operation, table_name, record_id, payload, retry_count, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`,
    [operation, table_name, record_id, JSON.stringify(payload), Date.now()]
  );
}

// ---------------------------------------------------------------------------
// Dequeue / fetch operations
// ---------------------------------------------------------------------------

/**
 * Get the next batch of pending sync items, ordered by creation time.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {number} limit  Max items to return (default 50)
 * @returns {Promise<object[]>}  Items with `payload` already parsed to object
 */
export async function getPendingItems(db, limit = 50) {
  const rows = await db.getAllAsync(
    `SELECT * FROM sync_queue
     ORDER BY created_at ASC
     LIMIT ?`,
    [limit]
  );
  return rows.map((row) => ({
    ...row,
    payload: JSON.parse(row.payload),
  }));
}

/**
 * Get all items pending for a specific table.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} tableName
 * @returns {Promise<object[]>}
 */
export async function getPendingItemsByTable(db, tableName) {
  const rows = await db.getAllAsync(
    'SELECT * FROM sync_queue WHERE table_name = ? ORDER BY created_at ASC',
    [tableName]
  );
  return rows.map((row) => ({ ...row, payload: JSON.parse(row.payload) }));
}

/**
 * Get a single sync queue item by its auto-increment id.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {number} id
 * @returns {Promise<object|null>}
 */
export async function getSyncItemById(db, id) {
  const row = await db.getFirstAsync(
    'SELECT * FROM sync_queue WHERE id = ?',
    [id]
  );
  if (!row) return null;
  return { ...row, payload: JSON.parse(row.payload) };
}

/**
 * Count total items currently in the queue.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @returns {Promise<number>}
 */
export async function getQueueLength(db) {
  const row = await db.getFirstAsync(
    'SELECT COUNT(*) AS count FROM sync_queue'
  );
  return row?.count ?? 0;
}

// ---------------------------------------------------------------------------
// Update / retry tracking
// ---------------------------------------------------------------------------

/**
 * Increment the retry counter and record the last attempt timestamp for an item.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {number} id  Auto-increment PK
 * @returns {Promise<void>}
 */
export async function incrementRetryCount(db, id) {
  await db.runAsync(
    `UPDATE sync_queue
     SET retry_count = retry_count + 1,
         last_attempt_at = ?
     WHERE id = ?`,
    [Date.now(), id]
  );
}

/**
 * Update the payload of an existing queue item (e.g. to merge a later change).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {number} id
 * @param {object} payload
 * @returns {Promise<void>}
 */
export async function updateSyncPayload(db, id, payload) {
  await db.runAsync(
    'UPDATE sync_queue SET payload = ? WHERE id = ?',
    [JSON.stringify(payload), id]
  );
}

// ---------------------------------------------------------------------------
// Dequeue / remove operations
// ---------------------------------------------------------------------------

/**
 * Remove a successfully synced item from the queue.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {number} id  Auto-increment PK
 * @returns {Promise<void>}
 */
export async function removeItem(db, id) {
  await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [id]);
}

/**
 * Remove all queue items that target a specific record.
 * Useful when a record is deleted and all prior pending changes become moot.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} tableName
 * @param {string} recordId
 * @returns {Promise<void>}
 */
export async function removeItemsByRecord(db, tableName, recordId) {
  await db.runAsync(
    'DELETE FROM sync_queue WHERE table_name = ? AND record_id = ?',
    [tableName, recordId]
  );
}

/**
 * Remove all items from the queue (full reset — use with caution).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @returns {Promise<void>}
 */
export async function clearQueue(db) {
  await db.runAsync('DELETE FROM sync_queue');
}

/**
 * Remove items that have exceeded a maximum retry threshold.
 * Returns the count of purged rows.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {number} maxRetries  Default 5
 * @returns {Promise<number>}
 */
export async function purgeFailedItems(db, maxRetries = 5) {
  const result = await db.runAsync(
    'DELETE FROM sync_queue WHERE retry_count >= ?',
    [maxRetries]
  );
  return result.changes ?? 0;
}
