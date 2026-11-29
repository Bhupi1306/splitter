/**
 * Pure integer-arithmetic balance calculation and debt simplification engine.
 * All monetary values are integer minor units (e.g., paise for INR).
 * Floating-point arithmetic is never used.
 */

/**
 * Computes detailed member balances and group totals from expenses and settlements.
 * Supports both single-payer (`paidByMemberId`) and multi-payer (`payments`) expenses.
 *
 * @param {Array<{ id: string, name: string, isCurrentUser?: boolean }>} members
 * @param {Array<object>} expenses
 * @param {Array<object>} settlements
 * @returns {{
 *   memberBalances: Array<{ memberId: string, name: string, totalPaid: number, totalShare: number, settlementsPaid: number, settlementsReceived: number, netBalance: number, owes: number, owed: number }>,
 *   totalExpenses: number,
 *   totalOutstanding: number,
 *   reconcilesToZero: boolean,
 * }}
 */
export function calculateGroupLedger(members = [], expenses = [], settlements = []) {
  const ledgerMap = {};

  for (const member of members) {
    ledgerMap[member.id] = {
      memberId: member.id,
      name: member.name,
      totalPaid: 0,
      totalShare: 0,
      settlementsPaid: 0,
      settlementsReceived: 0,
      netBalance: 0,
      owes: 0,
      owed: 0,
    };
  }

  let totalExpenses = 0;

  for (const expense of expenses) {
    totalExpenses += expense.amount;

    // Support multiple payers (`payments: [{ memberId, amount }]`) or single payer (`paidByMemberId`)
    if (Array.isArray(expense.payments) && expense.payments.length > 0) {
      for (const payment of expense.payments) {
        if (ledgerMap[payment.memberId]) {
          ledgerMap[payment.memberId].totalPaid += payment.amount;
        }
      }
    } else if (expense.paidByMemberId && ledgerMap[expense.paidByMemberId]) {
      ledgerMap[expense.paidByMemberId].totalPaid += expense.amount;
    }

    for (const split of expense.splits || []) {
      if (ledgerMap[split.memberId]) {
        ledgerMap[split.memberId].totalShare += split.amount;
      }
    }
  }

  for (const settlement of settlements) {
    if (ledgerMap[settlement.fromMemberId]) {
      ledgerMap[settlement.fromMemberId].settlementsPaid += settlement.amount;
    }
    if (ledgerMap[settlement.toMemberId]) {
      ledgerMap[settlement.toMemberId].settlementsReceived += settlement.amount;
    }
  }

  let sumNet = 0;
  let totalOutstanding = 0;

  const memberBalances = members.map((member) => {
    const entry = ledgerMap[member.id];
    const netBalance =
      entry.totalPaid -
      entry.totalShare +
      entry.settlementsPaid -
      entry.settlementsReceived;
    const owes = netBalance < 0 ? Math.abs(netBalance) : 0;
    const owed = netBalance > 0 ? netBalance : 0;

    sumNet += netBalance;
    totalOutstanding += owed;

    return {
      ...entry,
      netBalance,
      owes,
      owed,
    };
  });

  return {
    memberBalances,
    totalExpenses,
    totalOutstanding,
    reconcilesToZero: sumNet === 0,
  };
}

/**
 * Simplifies group debts to minimize the number of settlement transactions.
 * Uses a greedy two-pointer match on sorted creditors and debtors.
 *
 * @param {Array<{ memberId: string, name?: string, netBalance: number }>} memberBalances
 * @returns {Array<{ fromMemberId: string, fromName: string, toMemberId: string, toName: string, amount: number }>}
 */
export function simplifyDebts(memberBalances = []) {
  const creditors = memberBalances
    .filter((m) => m.netBalance > 0)
    .map((m) => ({
      memberId: m.memberId,
      name: m.name || '',
      remaining: m.netBalance,
    }))
    .sort((a, b) => {
      if (b.remaining !== a.remaining) return b.remaining - a.remaining;
      return a.memberId.localeCompare(b.memberId);
    });

  const debtors = memberBalances
    .filter((m) => m.netBalance < 0)
    .map((m) => ({
      memberId: m.memberId,
      name: m.name || '',
      remaining: Math.abs(m.netBalance),
    }))
    .sort((a, b) => {
      if (b.remaining !== a.remaining) return b.remaining - a.remaining;
      return a.memberId.localeCompare(b.memberId);
    });

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.remaining, creditor.remaining);

    if (transfer > 0) {
      transactions.push({
        fromMemberId: debtor.memberId,
        fromName: debtor.name,
        toMemberId: creditor.memberId,
        toName: creditor.name,
        amount: transfer,
      });
    }

    debtor.remaining -= transfer;
    creditor.remaining -= transfer;

    if (debtor.remaining === 0) i += 1;
    if (creditor.remaining === 0) j += 1;
  }

  return transactions;
}
