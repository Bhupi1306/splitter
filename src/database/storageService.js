import { calculateGroupLedger } from '@/utils/balanceEngine';
import { getGroupBadge } from '@/utils/groupValidation';
import { getDb, initDatabase } from './db';
import {
  createExpenseWithSplits,
  getExpenseSplits,
  getExpensesByGroup,
  softDeleteExpense,
  updateExpenseWithSplits,
} from './repositories/expenseRepository';
import {
  addGroupMember,
  createGroup as dbCreateGroup,
  getAllGroups,
  getGroupMembers,
  removeGroupMember,
  softDeleteGroup,
  updateGroup as dbUpdateGroup,
  updateGroupMember,
} from './repositories/groupRepository';
import { getAllSettings, setSetting } from './repositories/settingsRepository';
import {
  createSettlement as dbCreateSettlement,
  getSettlementsByGroup,
  softDeleteSettlement,
} from './repositories/settlementRepository';
import {
  createExpensePayment,
  getExpensePaymentsByExpense,
  softDeleteExpensePayments,
} from './repositories/paymentRepository';

const LOCAL_USER_ID = 'local-user';

function dateStringToEpochMs(dateStr) {
  const parsed = Date.parse(`${dateStr}T00:00:00.000Z`);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

function epochMsToDateString(epochMs) {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/**
 * Returns the active SQLite database if initialized, or null if unavailable.
 */
export function getDbSafe() {
  try {
    return getDb();
  } catch {
    return null;
  }
}

/**
 * Loads all persisted groups, members, expenses (with splits), settlements, and payments.
 * @param {import('expo-sqlite').SQLiteDatabase|null} dbOverride
 */
export async function loadPersistedAppData(dbOverride = null) {
  const db = dbOverride || (await initDatabase());

  const settings = await getAllSettings(db);
  const groupRows = await getAllGroups(db);
  const groups = [];

  for (const groupRow of groupRows) {
    const memberRows = await getGroupMembers(db, groupRow.id);
    const members = memberRows.map((m) => ({
      id: m.id,
      name: m.name,
      balance: 0,
      isCurrentUser: m.role === 'owner' || m.user_id === LOCAL_USER_ID,
    }));

    const memberNameById = Object.fromEntries(
      members.map((m) => [m.id, m.name])
    );
    const currentUser = members.find((m) => m.isCurrentUser);

    const expenseRows = await getExpensesByGroup(db, groupRow.id);
    const expenses = [];

    for (const expRow of expenseRows) {
      const splitRows = await getExpenseSplits(db, expRow.id);
      const splits = splitRows.map((s) => {
        const entry = {
          memberId: s.member_id,
          amount: s.amount,
        };
        if (s.percentage !== null && s.percentage !== undefined) {
          entry.bps = Math.round(s.percentage * 100);
        }
        return entry;
      });

      const dateStr = epochMsToDateString(expRow.date);
      const isPaidByCurrentUser =
        currentUser && expRow.paid_by === currentUser.id;
      const currentUserInSplit =
        currentUser && splits.some((s) => s.memberId === currentUser.id);

      let direction = 'settled';
      if (isPaidByCurrentUser) direction = 'owed';
      else if (currentUserInSplit) direction = 'owe';

      expenses.push({
        id: expRow.id,
        type: 'expense',
        title: expRow.title,
        description: expRow.description || '',
        groupId: groupRow.id,
        groupName: groupRow.name,
        paidByMemberId: expRow.paid_by,
        paidBy: memberNameById[expRow.paid_by] || 'Unknown',
        amount: expRow.amount,
        splitType: expRow.split_type,
        splits,
        direction,
        date: dateStr,
        dateLabel: dateStr,
      });
    }

    const paymentRows = await getExpensePaymentsByExpense(db, groupRow.id);
    const paymentsMap = {};
    for (const pRow of paymentRows) {
      const mid = pRow.member_id;
      if (!paymentsMap[mid]) paymentsMap[mid] = [];
      paymentsMap[mid].push({
        memberId: mid,
        amount: pRow.amount,
        currencyCode: pRow.currency_code || 'USD',
      });
    }

    const settlementRows = await getSettlementsByGroup(db, groupRow.id);
    const settlements = settlementRows.map((sRow) => {
      const dateStr = epochMsToDateString(sRow.date);
      const fromName = memberNameById[sRow.paid_by_member_id] || 'Unknown';
      const toName = memberNameById[sRow.paid_to_member_id] || 'Unknown';
      return {
        id: sRow.id,
        type: 'settlement',
        groupId: groupRow.id,
        groupName: groupRow.name,
        fromMemberId: sRow.paid_by_member_id,
        fromName,
        toMemberId: sRow.paid_to_member_id,
        toName,
        title: `${fromName} paid ${toName}`,
        paidBy: fromName,
        amount: sRow.amount,
        currency_code: sRow.currency_code || 'USD',
        direction: 'settled',
        notes: sRow.notes || '',
        date: dateStr,
        dateLabel: dateStr,
      };
    });

    const ledger = calculateGroupLedger(members, expenses, settlements);
    const syncedMembers = members.map((m) => {
      const entry = ledger.memberBalances.find((b) => b.memberId === m.id);
      return { ...m, balance: entry ? entry.netBalance : 0 };
    });

    // Attach payments to each member for UI display
    const membersWithPayments = members.map((m) => {
      const memberPayments = paymentsMap[m.id] || [];
      return {
        ...m,
        payments: memberPayments,
      };
    });

    const invitationRows = await db.getAllAsync(
      'SELECT * FROM group_invitations WHERE group_id = ? ORDER BY created_at DESC',
      [groupRow.id]
    );
    const invitationCodes = invitationRows.map((inv) => ({
      token: inv.token,
      groupId: inv.group_id,
      createdBy: inv.created_by,
      isRevoked: inv.is_revoked === 1,
      createdAt: inv.created_at,
      revokedAt: inv.revoked_at ?? null,
    }));

    groups.push({
      id: groupRow.id,
      name: groupRow.name,
      description: groupRow.description || '',
      badge: getGroupBadge(groupRow.name),
      ownerUid: groupRow.created_by,
      lastActivity: epochMsToDateString(groupRow.updated_at),
      members: syncedMembers,
      expenses,
      settlements,
      invitationCodes,
      paymentsMap,  // for ledger/balance usage
    });
  }

  return { groups, settings };
}

// ---- Payment CRUD (new) ----

export async function persistAddPayment(db, payment) {
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO expense_payments
       (id, expense_id, member_id, amount, currency_code, created_at, updated_at, synced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      payment.id,
      payment.expenseId,
      payment.memberId,
      payment.amount,
      payment.currencyCode,
      now,
      now,
      null,
    ]
  );
}

export async function persistUpdatePayment(db, payment) {
  await db.runAsync(
    `UPDATE expense_payments
       SET amount = COALESCE(?, amount),
           currency_code = COALESCE(?, currency_code),
           updated_at = ?
     WHERE id = ?`,
    [payment.amount, payment.currencyCode, Date.now(), payment.id]
  );
}

export async function persistDeletePayment(db, paymentId) {
  await softDeleteExpensePayments(db, paymentId, Date.now());
}

// ---- Existing expense CRUD (augmented) ----

export async function persistAddExpense(db, expense, currencyCode = 'INR') {
  const now = Date.now();
  const dbExpense = {
    id: expense.id,
    group_id: expense.groupId,
    title: expense.title,
    description: expense.description || null,
    amount: expense.amount,
    currency_code: currencyCode,
    paid_by: expense.paidByMemberId,
    split_type: expense.splitType,
    date: dateStringToEpochMs(expense.date),
    created_by: LOCAL_USER_ID,
    created_at: now,
    updated_at: now,
  };

  await createExpenseWithSplits(db, dbExpense, mapSplitsToDbRows(expense));

  // Also add payments if present
  if (expense.payments && expense.payments.length > 0) {
    for (const pay of expense.payments) {
      await persistAddPayment(db, {
        id: `${expense.id}-pay-${pay.memberId}-${Date.now()}`,
        expenseId: expense.id,
        memberId: pay.memberId,
        amount: pay.amount,
        currencyCode: pay.currencyCode || 'USD',
      });
    }
  }
}

export async function persistUpdateExpense(db, expense, currencyCode = 'INR') {
  const now = Date.now();
  const fields = {
    title: expense.title,
    description: expense.description ?? '',
    amount: expense.amount,
    currency_code: currencyCode,
    paid_by: expense.paidByMemberId,
    split_type: expense.splitType,
    date: dateStringToEpochMs(expense.date),
    updated_at: now,
  };

  await updateExpenseWithSplits(
    db,
    expense.id,
    fields,
    mapSplitsToDbRows(expense)
  );

  // Replace existing payments for this expense
  await persistDeletePayment(db, expense.id);
  if (expense.payments && expense.payments.length > 0) {
    for (const pay of expense.payments) {
      await persistAddPayment(db, {
        id: `${expense.id}-pay-${pay.memberId}-${Date.now()}`,
        expenseId: expense.id,
        memberId: pay.memberId,
        amount: pay.amount,
        currencyCode: pay.currencyCode || 'USD',
      });
    }
  }
}

export async function persistDeleteExpense(db, expenseId) {
  await softDeleteExpense(db, expenseId, Date.now());
  await persistDeletePayment(db, expenseId); // cascade delete payments
}

// Keep existing helpers working
function mapSplitsToDbRows(expense) {
  return (expense.splits || []).map((split, index) => ({
    id: `${expense.id}-spl-${index}-${split.memberId}`,
    member_id: split.memberId,
    amount: split.amount,
    percentage: split.bps !== undefined ? split.bps / 100 : null,
    shares: null,
  }));
}

// ---- Existing member/group CRUD (unchanged) ----

export async function persistCreateGroup(db, group, currencyCode = 'INR') {
  const now = Date.now();
  const ownerId = group.ownerUid || LOCAL_USER_ID;
  await db.withTransactionAsync(async () => {
    await dbCreateGroup(db, {
      id: group.id,
      name: group.name,
      description: group.description || null,
      currency_code: currencyCode,
      created_by: ownerId,
      invite_code: group.invitationCodes?.[0]?.token || null,
      created_at: now,
      updated_at: now,
    });

    for (let i = 0; i < group.members.length; i += 1) {
      const member = group.members[i];
      await addGroupMember(db, {
        id: member.id,
        group_id: group.id,
        user_id: member.uid || (member.isCurrentUser ? ownerId : null),
        name: member.name,
        role: member.isCurrentUser ? 'owner' : 'member',
        joined_at: now + i,
      });
    }

    for (const inv of group.invitationCodes || []) {
      await persistGroupInvitation(db, inv);
    }
  });
}

export async function persistGroupInvitation(db, invitation) {
  await db.runAsync(
    `INSERT OR REPLACE INTO group_invitations
       (token, group_id, created_by, is_revoked, created_at, revoked_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      invitation.token,
      invitation.groupId,
      invitation.createdBy || LOCAL_USER_ID,
      invitation.isRevoked ? 1 : 0,
      invitation.createdAt || Date.now(),
      invitation.revokedAt || null,
    ]
  );
}

export async function persistRevokeInvitation(db, token) {
  await db.runAsync(
    'UPDATE group_invitations SET is_revoked = 1, revoked_at = ? WHERE token = ?',
    [Date.now(), token]
  );
}

export async function persistJoinedGroup(db, group, currencyCode = 'INR') {
  const now = Date.now();
  const existing = await db.getFirstAsync(
    'SELECT id FROM groups WHERE id = ?',
    [group.id]
  );
  if (existing) {
    return;
  }

  await db.withTransactionAsync(async () => {
    await dbCreateGroup(db, {
      id: group.id,
      name: group.name,
      description: group.description || null,
      currency_code: currencyCode,
      created_by: group.ownerUid || LOCAL_USER_ID,
      created_at: now,
      updated_at: now,
    });

    for (let i = 0; i < (group.members || []).length; i += 1) {
      const member = group.members[i];
      await addGroupMember(db, {
        id: member.id,
        group_id: group.id,
        user_id: member.uid || (member.isCurrentUser ? LOCAL_USER_ID : null),
        name: member.name,
        role: member.isCurrentUser ? 'owner' : 'member',
        joined_at: now + i,
      });
    }
  });
}

export async function persistUpdateGroup(db, groupId, { name, description }) {
  await dbUpdateGroup(db, groupId, {
    name,
    description: description ?? '',
    updated_at: Date.now(),
  });
}

export async function persistDeleteGroup(db, groupId) {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE expenses SET deleted_at = ?, updated_at = ? WHERE group_id = ? AND deleted_at IS NULL',
      [now, now, groupId]
    );
    await db.runAsync(
      'UPDATE settlements SET deleted_at = ?, updated_at = ? WHERE group_id = ? AND deleted_at IS NULL',
      [now, now, groupId]
    );
    await db.runAsync(
      'UPDATE expense_payments SET deleted_at = ?, updated_at = ? WHERE expense_id = ? AND deleted_at IS NULL',
      [now, now, groupId]
    );
    await softDeleteGroup(db, groupId, now);
  });
}

export async function persistAddMember(db, groupId, member) {
  await addGroupMember(db, {
    id: member.id,
    group_id: groupId,
    user_id: member.isCurrentUser ? LOCAL_USER_ID : null,
    name: member.name,
    role: member.isCurrentUser ? 'owner' : 'member',
    joined_at: Date.now(),
  });
}

export async function persistUpdateMember(db, memberId, name) {
  await updateGroupMember(db, memberId, { name });
}

export async function persistRemoveMember(db, memberId) {
  await removeGroupMember(db, memberId, Date.now());
}

// ---- Settings ----

export async function persistSetting(db, key, value) {
  await setSetting(db, key, value);
}
