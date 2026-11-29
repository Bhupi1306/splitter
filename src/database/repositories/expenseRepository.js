/**
 * expenseRepository.js
 *
 * Pure CRUD helpers for the `expenses` and `expense_splits` tables.
 * Every function accepts `db` (SQLiteDatabase) as its first argument.
 *
 * Amounts are stored in minor units (cents / paisa / etc.).
 * split_type values: 'equal' | 'exact' | 'percentage' | 'shares'
 */

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

/**
 * Insert a new expense (without its splits — use createExpenseWithSplits for
 * the atomic version).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} expense
 * @returns {Promise<void>}
 */
export async function createExpense(db, expense) {
  const {
    id,
    group_id,
    title,
    description = null,
    amount,
    currency_code = 'USD',
    paid_by,
    split_type = 'equal',
    date,
    notes = null,
    category = null,
    created_by,
    created_at,
    updated_at,
    deleted_at = null,
    synced_at = null,
  } = expense;

  await db.runAsync(
    `INSERT INTO expenses
       (id, group_id, title, description, amount, currency_code, paid_by,
        split_type, date, notes, category, created_by, created_at, updated_at,
        deleted_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, group_id, title, description, amount, currency_code, paid_by,
      split_type, date, notes, category, created_by, created_at, updated_at,
      deleted_at, synced_at,
    ]
  );
}

/**
 * Insert an expense and all its splits atomically inside a transaction.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} expense
 * @param {object[]} splits  — array of expense_split objects (without expense_id)
 * @returns {Promise<void>}
 */
export async function createExpenseWithSplits(db, expense, splits = []) {
  await db.withTransactionAsync(async () => {
    await createExpense(db, expense);
    for (const split of splits) {
      await createExpenseSplit(db, { ...split, expense_id: expense.id });
    }
  });
}

/**
 * Fetch all non-deleted expenses for a group, newest date first.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @returns {Promise<object[]>}
 */
export async function getExpensesByGroup(db, groupId) {
  return db.getAllAsync(
    `SELECT * FROM expenses
     WHERE group_id = ? AND deleted_at IS NULL
     ORDER BY date DESC, created_at DESC`,
    [groupId]
  );
}

/**
 * Fetch a single expense by id.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export async function getExpenseById(db, id) {
  return db.getFirstAsync('SELECT * FROM expenses WHERE id = ?', [id]);
}

/**
 * Fetch an expense together with its splits.
 * Returns { expense, splits }.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} expenseId
 * @returns {Promise<{expense: object|null, splits: object[]}>}
 */
export async function getExpenseWithSplits(db, expenseId) {
  const expense = await getExpenseById(db, expenseId);
  const splits = expense ? await getExpenseSplits(db, expenseId) : [];
  return { expense, splits };
}

/**
 * Update mutable fields of an expense.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @param {object} fields
 * @returns {Promise<void>}
 */
export async function updateExpense(db, id, fields) {
  const {
    title,
    description,
    amount,
    currency_code,
    paid_by,
    split_type,
    date,
    notes,
    category,
    updated_at,
    synced_at,
  } = fields;

  await db.runAsync(
    `UPDATE expenses
     SET title         = COALESCE(?, title),
         description   = COALESCE(?, description),
         amount        = COALESCE(?, amount),
         currency_code = COALESCE(?, currency_code),
         paid_by       = COALESCE(?, paid_by),
         split_type    = COALESCE(?, split_type),
         date          = COALESCE(?, date),
         notes         = COALESCE(?, notes),
         category      = COALESCE(?, category),
         updated_at    = ?,
         synced_at     = COALESCE(?, synced_at)
     WHERE id = ?`,
    [
      title ?? null,
      description ?? null,
      amount ?? null,
      currency_code ?? null,
      paid_by ?? null,
      split_type ?? null,
      date ?? null,
      notes ?? null,
      category ?? null,
      updated_at,
      synced_at ?? null,
      id,
    ]
  );
}

/**
 * Update an expense and replace all its splits atomically.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} expenseId
 * @param {object} fields
 * @param {object[]} newSplits
 * @returns {Promise<void>}
 */
export async function updateExpenseWithSplits(db, expenseId, fields, newSplits = []) {
  await db.withTransactionAsync(async () => {
    await updateExpense(db, expenseId, fields);
    await deleteExpenseSplits(db, expenseId);
    for (const split of newSplits) {
      await createExpenseSplit(db, { ...split, expense_id: expenseId });
    }
  });
}

/**
 * Soft-delete an expense.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @param {number} deletedAt
 * @returns {Promise<void>}
 */
export async function softDeleteExpense(db, id, deletedAt = Date.now()) {
  await db.runAsync(
    'UPDATE expenses SET deleted_at = ?, updated_at = ? WHERE id = ?',
    [deletedAt, deletedAt, id]
  );
}

/**
 * Hard-delete an expense and all its splits.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function hardDeleteExpense(db, id) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM expense_splits WHERE expense_id = ?', [id]);
    await db.runAsync('DELETE FROM expenses WHERE id = ?', [id]);
  });
}

/**
 * Get total expenses amount for a group (excluding soft-deleted).
 * Returns the raw sum in minor units.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @returns {Promise<number>}
 */
export async function getTotalExpensesForGroup(db, groupId) {
  const row = await db.getFirstAsync(
    'SELECT SUM(amount) AS total FROM expenses WHERE group_id = ? AND deleted_at IS NULL',
    [groupId]
  );
  return row?.total ?? 0;
}

// ---------------------------------------------------------------------------
// Expense Splits
// ---------------------------------------------------------------------------

/**
 * Insert a single expense split row.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} split
 * @returns {Promise<void>}
 */
export async function createExpenseSplit(db, split) {
  const {
    id,
    expense_id,
    member_id,
    amount,
    percentage = null,
    shares = null,
    synced_at = null,
  } = split;

  await db.runAsync(
    `INSERT INTO expense_splits
       (id, expense_id, member_id, amount, percentage, shares, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, expense_id, member_id, amount, percentage, shares, synced_at]
  );
}

/**
 * Get all splits for a given expense.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} expenseId
 * @returns {Promise<object[]>}
 */
export async function getExpenseSplits(db, expenseId) {
  return db.getAllAsync(
    'SELECT * FROM expense_splits WHERE expense_id = ?',
    [expenseId]
  );
}

/**
 * Get all splits assigned to a specific member across a group's expenses.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} groupId
 * @param {string} memberId
 * @returns {Promise<object[]>}
 */
export async function getSplitsByMemberInGroup(db, groupId, memberId) {
  return db.getAllAsync(
    `SELECT es.*
     FROM expense_splits es
     JOIN expenses e ON e.id = es.expense_id
     WHERE e.group_id = ? AND es.member_id = ? AND e.deleted_at IS NULL`,
    [groupId, memberId]
  );
}

/**
 * Delete all splits for an expense (used before re-inserting updated splits).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} expenseId
 * @returns {Promise<void>}
 */
export async function deleteExpenseSplits(db, expenseId) {
  await db.runAsync(
    'DELETE FROM expense_splits WHERE expense_id = ?',
    [expenseId]
  );
}

/**
 * Update a single split's amount / percentage / shares.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} splitId
 * @param {object} fields
 * @returns {Promise<void>}
 */
export async function updateExpenseSplit(db, splitId, fields) {
  const { amount, percentage, shares, synced_at } = fields;

  await db.runAsync(
    `UPDATE expense_splits
     SET amount     = COALESCE(?, amount),
         percentage = COALESCE(?, percentage),
         shares     = COALESCE(?, shares),
         synced_at  = COALESCE(?, synced_at)
     WHERE id = ?`,
    [amount ?? null, percentage ?? null, shares ?? null, synced_at ?? null, splitId]
  );
}
