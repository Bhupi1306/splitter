/**
 * groupRepository.js
 *
 * Pure CRUD helpers for the `groups` and `group_members` tables.
 * Every function accepts `db` (SQLiteDatabase) as its first argument so that
 * callers can use whatever db instance they like (makes unit-testing easier).
 *
 * Monetary amounts are intentionally NOT handled here — that belongs to the
 * expense layer.  Timestamps are Unix epoch milliseconds.
 */

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

/**
 * Insert a new group record.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} group
 * @returns {Promise<void>}
 */
export async function createGroup(db, group) {
  const {
    id,
    name,
    description = null,
    currency_code = 'USD',
    created_by,
    invite_code = null,
    is_archived = 0,
    created_at,
    updated_at,
    deleted_at = null,
    synced_at = null,
  } = group;

  await db.runAsync(
    `INSERT INTO groups
       (id, name, description, currency_code, created_by, invite_code,
        is_archived, created_at, updated_at, deleted_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, name, description, currency_code, created_by, invite_code,
      is_archived, created_at, updated_at, deleted_at, synced_at,
    ]
  );
}

/**
 * Fetch all non-deleted groups, newest first.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @returns {Promise<object[]>}
 */
export async function getAllGroups(db) {
  return db.getAllAsync(
    'SELECT * FROM groups WHERE deleted_at IS NULL ORDER BY created_at DESC'
  );
}

/**
 * Fetch a single group by id.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export async function getGroupById(db, id) {
  return db.getFirstAsync('SELECT * FROM groups WHERE id = ?', [id]);
}

/**
 * Fetch a group by its invite code.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} inviteCode
 * @returns {Promise<object|null>}
 */
export async function getGroupByInviteCode(db, inviteCode) {
  return db.getFirstAsync(
    'SELECT * FROM groups WHERE invite_code = ? AND deleted_at IS NULL',
    [inviteCode]
  );
}

/**
 * Update mutable fields of a group.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @param {object} fields  — subset of group columns
 * @returns {Promise<void>}
 */
export async function updateGroup(db, id, fields) {
  const {
    name,
    description,
    currency_code,
    invite_code,
    is_archived,
    updated_at,
    synced_at,
  } = fields;

  await db.runAsync(
    `UPDATE groups
     SET name = COALESCE(?, name),
         description = COALESCE(?, description),
         currency_code = COALESCE(?, currency_code),
         invite_code = COALESCE(?, invite_code),
         is_archived = COALESCE(?, is_archived),
         updated_at = ?,
         synced_at = COALESCE(?, synced_at)
     WHERE id = ?`,
    [
      name ?? null,
      description ?? null,
      currency_code ?? null,
      invite_code ?? null,
      is_archived ?? null,
      updated_at,
      synced_at ?? null,
      id,
    ]
  );
}

/**
 * Soft-delete a group (sets deleted_at timestamp).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @param {number} deletedAt  Unix ms
 * @returns {Promise<void>}
 */
export async function softDeleteGroup(db, id, deletedAt = Date.now()) {
  await db.runAsync(
    'UPDATE groups SET deleted_at = ?, updated_at = ? WHERE id = ?',
    [deletedAt, deletedAt, id]
  );
}

/**
 * Hard-delete a group and its members (use only in tests or purge flows).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function hardDeleteGroup(db, id) {
  await db.runAsync('DELETE FROM group_members WHERE group_id = ?', [id]);
  await db.runAsync('DELETE FROM groups WHERE id = ?', [id]);
}

// ---------------------------------------------------------------------------
// Group Members
// ---------------------------------------------------------------------------

/**
 * Add a member to a group.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} member
 * @returns {Promise<void>}
 */
export async function addGroupMember(db, member) {
  const {
    id,
    group_id,
    user_id = null,
    name,
    email = null,
    role = 'member',
    joined_at,
    left_at = null,
    synced_at = null,
  } = member;

  await db.runAsync(
    `INSERT INTO group_members
       (id, group_id, user_id, name, email, role, joined_at, left_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, group_id, user_id, name, email, role, joined_at, left_at, synced_at]
  );
}

/**
 * Get all active (not left) members of a group.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @returns {Promise<object[]>}
 */
export async function getGroupMembers(db, groupId) {
  return db.getAllAsync(
    'SELECT * FROM group_members WHERE group_id = ? AND left_at IS NULL ORDER BY joined_at ASC',
    [groupId]
  );
}

/**
 * Get all members of a group, including those who have left.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @returns {Promise<object[]>}
 */
export async function getAllGroupMembers(db, groupId) {
  return db.getAllAsync(
    'SELECT * FROM group_members WHERE group_id = ? ORDER BY joined_at ASC',
    [groupId]
  );
}

/**
 * Fetch a single member by id.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} memberId
 * @returns {Promise<object|null>}
 */
export async function getGroupMemberById(db, memberId) {
  return db.getFirstAsync(
    'SELECT * FROM group_members WHERE id = ?',
    [memberId]
  );
}

/**
 * Update a member's details.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} memberId
 * @param {object} fields
 * @returns {Promise<void>}
 */
export async function updateGroupMember(db, memberId, fields) {
  const { name, email, role, synced_at } = fields;

  await db.runAsync(
    `UPDATE group_members
     SET name = COALESCE(?, name),
         email = COALESCE(?, email),
         role = COALESCE(?, role),
         synced_at = COALESCE(?, synced_at)
     WHERE id = ?`,
    [name ?? null, email ?? null, role ?? null, synced_at ?? null, memberId]
  );
}

/**
 * Mark a member as having left the group.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} memberId
 * @param {number} leftAt  Unix ms
 * @returns {Promise<void>}
 */
export async function removeGroupMember(db, memberId, leftAt = Date.now()) {
  await db.runAsync(
    'UPDATE group_members SET left_at = ? WHERE id = ?',
    [leftAt, memberId]
  );
}

/**
 * Hard-delete a member record.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} memberId
 * @returns {Promise<void>}
 */
export async function hardDeleteGroupMember(db, memberId) {
  await db.runAsync('DELETE FROM group_members WHERE id = ?', [memberId]);
}
