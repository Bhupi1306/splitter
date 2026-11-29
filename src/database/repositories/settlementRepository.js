/**
 * settlementRepository.js
 *
 * Pure CRUD helpers for the `settlements` table.
 * Every function accepts `db` (SQLiteDatabase) as its first argument.
 *
 * Amounts are stored in minor units (cents).
 */

// ---------------------------------------------------------------------------
// Settlements
// ---------------------------------------------------------------------------

/**
 * Insert a new settlement record.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} settlement
 * @returns {Promise<void>}
 */
export async function createSettlement(db, settlement) {
  const {
    id,
    group_id,
    paid_by_member_id,
    paid_to_member_id,
    amount,
    currency_code = 'USD',
    date,
    notes = null,
    created_by,
    created_at,
    updated_at,
    deleted_at = null,
    synced_at = null,
  } = settlement;

  await db.runAsync(
    `INSERT INTO settlements
       (id, group_id, paid_by_member_id, paid_to_member_id, amount,
        currency_code, date, notes, created_by, created_at, updated_at,
        deleted_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, group_id, paid_by_member_id, paid_to_member_id, amount,
      currency_code, date, notes, created_by, created_at, updated_at,
      deleted_at, synced_at,
    ]
  );
}

/**
 * Fetch all non-deleted settlements for a group, newest date first.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @returns {Promise<object[]>}
 */
export async function getSettlementsByGroup(db, groupId) {
  return db.getAllAsync(
    `SELECT * FROM settlements
     WHERE group_id = ? AND deleted_at IS NULL
     ORDER BY date DESC, created_at DESC`,
    [groupId]
  );
}

/**
 * Fetch a single settlement by id.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export async function getSettlementById(db, id) {
  return db.getFirstAsync('SELECT * FROM settlements WHERE id = ?', [id]);
}

/**
 * Get all settlements involving a specific member (either side) in a group.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @param {string} memberId
 * @returns {Promise<object[]>}
 */
export async function getSettlementsByMember(db, groupId, memberId) {
  return db.getAllAsync(
    `SELECT * FROM settlements
     WHERE group_id = ?
       AND (paid_by_member_id = ? OR paid_to_member_id = ?)
       AND deleted_at IS NULL
     ORDER BY date DESC`,
    [groupId, memberId, memberId]
  );
}

/**
 * Get settlements between two specific members in a group.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @param {string} memberIdA
 * @param {string} memberIdB
 * @returns {Promise<object[]>}
 */
export async function getSettlementsBetweenMembers(db, groupId, memberIdA, memberIdB) {
  return db.getAllAsync(
    `SELECT * FROM settlements
     WHERE group_id = ?
       AND deleted_at IS NULL
       AND (
         (paid_by_member_id = ? AND paid_to_member_id = ?)
         OR
         (paid_by_member_id = ? AND paid_to_member_id = ?)
       )
     ORDER BY date DESC`,
    [groupId, memberIdA, memberIdB, memberIdB, memberIdA]
  );
}

/**
 * Update mutable fields of a settlement.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @param {object} fields
 * @returns {Promise<void>}
 */
export async function updateSettlement(db, id, fields) {
  const {
    amount,
    currency_code,
    date,
    notes,
    updated_at,
    synced_at,
  } = fields;

  await db.runAsync(
    `UPDATE settlements
     SET amount        = COALESCE(?, amount),
         currency_code = COALESCE(?, currency_code),
         date          = COALESCE(?, date),
         notes         = COALESCE(?, notes),
         updated_at    = ?,
         synced_at     = COALESCE(?, synced_at)
     WHERE id = ?`,
    [
      amount ?? null,
      currency_code ?? null,
      date ?? null,
      notes ?? null,
      updated_at,
      synced_at ?? null,
      id,
    ]
  );
}

/**
 * Soft-delete a settlement.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @param {number} deletedAt  Unix ms
 * @returns {Promise<void>}
 */
export async function softDeleteSettlement(db, id, deletedAt = Date.now()) {
  await db.runAsync(
    'UPDATE settlements SET deleted_at = ?, updated_at = ? WHERE id = ?',
    [deletedAt, deletedAt, id]
  );
}

/**
 * Hard-delete a settlement record.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function hardDeleteSettlement(db, id) {
  await db.runAsync('DELETE FROM settlements WHERE id = ?', [id]);
}

/**
 * Get the total amount settled in a group (excluding soft-deleted).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @returns {Promise<number>}
 */
export async function getTotalSettledForGroup(db, groupId) {
  const row = await db.getFirstAsync(
    'SELECT SUM(amount) AS total FROM settlements WHERE group_id = ? AND deleted_at IS NULL',
    [groupId]
  );
  return row?.total ?? 0;
}

/**
 * Compute the net settlement amount owed FROM memberIdA TO memberIdB.
 * Positive = A still owes B; negative = B owes A.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @param {string} memberIdA
 * @param {string} memberIdB
 * @returns {Promise<number>}
 */
export async function getNetSettlementBetweenMembers(db, groupId, memberIdA, memberIdB) {
  const paidByA = await db.getFirstAsync(
    `SELECT SUM(amount) AS total FROM settlements
     WHERE group_id = ? AND paid_by_member_id = ? AND paid_to_member_id = ?
       AND deleted_at IS NULL`,
    [groupId, memberIdA, memberIdB]
  );

  const paidByB = await db.getFirstAsync(
    `SELECT SUM(amount) AS total FROM settlements
     WHERE group_id = ? AND paid_by_member_id = ? AND paid_to_member_id = ?
       AND deleted_at IS NULL`,
    [groupId, memberIdB, memberIdA]
  );

  return (paidByA?.total ?? 0) - (paidByB?.total ?? 0);
}
