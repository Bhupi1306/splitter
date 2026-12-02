/**
 * paymentRepository.js
 *
 * Pure CRUD helpers for the `expense_payments` table.
 * Every function accepts `db` (SQLiteDatabase) as its first argument.
 *
 * Amounts are stored in minor units (cents / paisa / etc.).
 */

// ---------------------------------------------------------------------------
// Settlements
// ---------------------------------------------------------------------------

/**
 * Insert a new payment record.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {object} payment
 * @returns {Promise<void>}
 */
export async function createExpensePayment(db, payment) {
  const {
    id,
    expense_id,
    member_id,
    amount,
    currency_code = 'USD',
    created_at,
    updated_at,
    synced_at,
  } = payment;

  await db.runAsync(
    `INSERT INTO expense_payments
       (id, expense_id, member_id, amount, currency_code, created_at, updated_at, synced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, expense_id, member_id, amount, currency_code,
      created_at, updated_at, synced_at,
    ]
  );
}

/**
 * Fetch all payments for a given expense.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} expenseId
 * @returns {Promise<object[]>}
 */
export async function getExpensePaymentsByExpense(db, expenseId) {
  return db.getAllAsync(
    `SELECT * FROM expense_payments WHERE expense_id = ? AND deleted_at IS NULL`,
    [expenseId]
  );
}

/**
 * Soft-delete all payments for an expense (used before re-inserting updated payments).
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} expenseId
 * @param {number} deletedAt  Unix ms
 * @returns {Promise<void>}
 */
export async function softDeleteExpensePayments(db, expenseId, deletedAt = Date.now()) {
  await db.runAsync(
    'UPDATE expense_payments SET deleted_at = ?, updated_at = ? WHERE expense_id = ?',
    [deletedAt, deletedAt, expenseId]
  );
}

/**
 * Hard-delete all payments for an expense.
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @param {string} expenseId
 * @returns {Promise<void>}
 */
export async function hardDeleteExpensePayments(db, expenseId) {
  await db.runAsync('DELETE FROM expense_payments WHERE expense_id = ?', [expenseId]);
}
