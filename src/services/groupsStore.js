import { create } from 'zustand';
import {
  getDbSafe,
  persistAddExpense,
  persistAddMember,
  persistCreateGroup,
  persistDeleteExpense,
  persistDeleteGroup,
  persistDeleteSettlement,
  persistGroupInvitation,
  persistJoinedGroup,
  persistRecordSettlement,
  persistRemoveMember,
  persistRevokeInvitation,
  persistUpdateExpense,
  persistUpdateGroup,
  persistUpdateMember,
} from '@/database/storageService';
import { getCurrentUid } from '@/firebase';
import {
  joinGroupViaFirestore,
  revokeInvitationInFirestore,
  syncGroupAndInvitationToFirestore,
  syncInvitationToFirestore,
} from '@/firebase/invitationService';
import { validateExpenseInput } from '@/utils/expenseValidation';
import { validateSettlementInput } from '@/utils/settlementValidation';
import {
  getGroupBadge,
  validateGroupInput,
  validateMemberName,
} from '@/utils/groupValidation';
import {
  checkInvitationStatus,
  extractTokenFromInput,
  generateInvitationLink,
  generateInvitationToken,
} from '@/utils/invitationUtils';
import {
  SPLIT_TYPES,
  recalculateGroupBalances,
} from '@/utils/splitCalculations';
import { calculateGroupLedger } from '@/utils/balanceEngine';

function runDbWrite(set, label, fn) {
  const db = getDbSafe();
  if (!db) return;
  Promise.resolve()
    .then(() => fn(db))
    .catch((err) => {
      console.warn(`[groupsStore] SQLite ${label} failed:`, err);
      set({ dbError: err?.message || `Failed to persist ${label}.` });
    });
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Initial temporary in-memory groups data with members and expense history.
 */
export const INITIAL_GROUPS = [
  {
    id: 'grp-1',
    name: 'Goa Weekend Trip',
    description: 'Beach villa, scooters & dinners',
    badge: 'GW',
    lastActivity: '2 hours ago',
    members: [
      { id: 'mem-1', name: 'You', balance: 12400, isCurrentUser: true },
      { id: 'mem-2', name: 'Aarav', balance: -6200 },
      { id: 'mem-3', name: 'Maya', balance: -6200 },
    ],
    expenses: [
      {
        id: 'exp-1',
        type: 'expense',
        title: 'Beachfront Villa Deposit',
        description: 'Advance booking for 2 nights',
        groupId: 'grp-1',
        groupName: 'Goa Weekend Trip',
        paidByMemberId: 'mem-1',
        paidBy: 'You',
        amount: 18600,
        splitType: SPLIT_TYPES.EQUAL,
        splits: [
          { memberId: 'mem-1', amount: 6200 },
          { memberId: 'mem-2', amount: 6200 },
          { memberId: 'mem-3', amount: 6200 },
        ],
        direction: 'owed',
        date: '2026-11-29',
        dateLabel: '2026-11-29',
      },
    ],
  },
  {
    id: 'grp-2',
    name: 'Apartment 4B',
    description: 'Monthly utilities and groceries',
    badge: '4B',
    lastActivity: 'Yesterday',
    members: [
      { id: 'mem-4', name: 'You', balance: -4500, isCurrentUser: true },
      { id: 'mem-5', name: 'Aarav', balance: 4500 },
      { id: 'mem-6', name: 'Rohan', balance: 0 },
    ],
    expenses: [
      {
        id: 'exp-2',
        type: 'expense',
        title: 'Electricity & Wi-Fi Bill',
        description: 'November utility bill',
        groupId: 'grp-2',
        groupName: 'Apartment 4B',
        paidByMemberId: 'mem-5',
        paidBy: 'Aarav',
        amount: 9000,
        splitType: SPLIT_TYPES.EQUAL,
        splits: [
          { memberId: 'mem-4', amount: 4500 },
          { memberId: 'mem-5', amount: 4500 },
        ],
        direction: 'owe',
        date: '2026-11-28',
        dateLabel: '2026-11-28',
      },
    ],
  },
  {
    id: 'grp-3',
    name: 'Friday Dinner Club',
    description: 'Weekly dinner outings',
    badge: 'FD',
    lastActivity: '3 days ago',
    members: [
      { id: 'mem-7', name: 'You', balance: 6350, isCurrentUser: true },
      { id: 'mem-8', name: 'Maya', balance: -3175 },
      { id: 'mem-9', name: 'Priya', balance: -3175 },
    ],
    expenses: [
      {
        id: 'exp-3',
        type: 'expense',
        title: 'Wood-fired Pizza & Drinks',
        description: '',
        groupId: 'grp-3',
        groupName: 'Friday Dinner Club',
        paidByMemberId: 'mem-7',
        paidBy: 'You',
        amount: 9525,
        splitType: SPLIT_TYPES.EQUAL,
        splits: [
          { memberId: 'mem-7', amount: 3175 },
          { memberId: 'mem-8', amount: 3175 },
          { memberId: 'mem-9', amount: 3175 },
        ],
        direction: 'owed',
        date: '2026-11-26',
        dateLabel: '2026-11-26',
      },
    ],
  },
  {
    id: 'grp-4',
    name: 'Office Coffee & Snacks',
    description: 'Team coffee runs',
    badge: 'OC',
    lastActivity: 'Last week',
    members: [
      { id: 'mem-10', name: 'You', balance: 0, isCurrentUser: true },
      { id: 'mem-11', name: 'Rohan', balance: 0 },
    ],
    expenses: [],
  },
];

/**
 * Helper to compute display summary fields for a group.
 */
export function getGroupSummary(group) {
  const currentUser = group.members.find((m) => m.isCurrentUser);
  const balance = currentUser ? currentUser.balance : 0;
  const totalExpenses = group.expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const ledger = calculateGroupLedger(group.members, group.expenses, group.settlements || []);
  const totalOutstanding = ledger.totalOutstanding;

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    badge: group.badge,
    lastActivity: group.lastActivity,
    memberCount: group.members.length,
    balance,
    totalExpenses,
    totalOutstanding,
  };
}

/**
 * Computes overall balance summary across all groups in integer minor units.
 */
export function getOverallBalanceSummary(groups) {
  let youOwe = 0;
  let youAreOwed = 0;

  for (const group of groups) {
    const currentUser = group.members.find((m) => m.isCurrentUser);
    const balance = currentUser ? currentUser.balance : 0;
    if (balance > 0) {
      youAreOwed += balance;
    } else if (balance < 0) {
      youOwe += Math.abs(balance);
    }
  }

  return {
    totalBalance: youAreOwed - youOwe,
    youOwe,
    youAreOwed,
  };
}

function buildExpenseRecord({ id, group, validated }) {
  const payer = group.members.find((m) => m.id === validated.paidByMemberId);
  const currentUser = group.members.find((m) => m.isCurrentUser);
  const isPaidByCurrentUser = currentUser && payer?.id === currentUser.id;
  const currentUserInSplit =
    currentUser &&
    validated.splits.some((s) => s.memberId === currentUser.id);

  let direction = 'settled';
  if (isPaidByCurrentUser) {
    direction = 'owed';
  } else if (currentUserInSplit) {
    direction = 'owe';
  }

  return {
    id,
    type: 'expense',
    title: validated.title,
    description: validated.description,
    groupId: group.id,
    groupName: group.name,
    paidByMemberId: validated.paidByMemberId,
    paidBy: payer ? payer.name : 'Unknown',
    amount: validated.amount,
    splitType: validated.splitType,
    splits: validated.splits,
    direction,
    date: validated.date,
    dateLabel: validated.date,
  };
}

export const useGroupsStore = create((set, get) => ({
  groups: INITIAL_GROUPS,
  isHydrated: false,
  dbError: null,

  setDbError: (dbError) => set({ dbError }),

  createGroup: ({ name, description = '', initialMembers = [] }) => {
    const validation = validateGroupInput({ name, description });
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const ownerUid = getCurrentUid() || 'local-user';
    const groupId = createId('grp');
    const now = Date.now();
    const token = generateInvitationToken();
    const invitation = {
      token,
      groupId,
      createdBy: ownerUid,
      isRevoked: false,
      createdAt: now,
      revokedAt: null,
    };

    const members = [
      { id: createId('mem'), name: 'You', balance: 0, isCurrentUser: true },
    ];

    for (const rawMemberName of initialMembers) {
      const memberCheck = validateMemberName(rawMemberName, members);
      if (memberCheck.valid) {
        members.push({
          id: createId('mem'),
          name: memberCheck.value,
          balance: 0,
        });
      }
    }

    const newGroup = {
      id: groupId,
      name: validation.values.name,
      description: validation.values.description,
      badge: getGroupBadge(validation.values.name),
      ownerUid,
      lastActivity: 'Just now',
      members,
      expenses: [],
      settlements: [],
      invitationCodes: [invitation],
    };

    set((state) => ({
      groups: [newGroup, ...state.groups],
    }));

    runDbWrite(set, 'createGroup', (db) => persistCreateGroup(db, newGroup));

    syncGroupAndInvitationToFirestore({ group: newGroup, invitation }).then(
      (syncRes) => {
        if (syncRes.ok && syncRes.uid && syncRes.uid !== ownerUid) {
          set((state) => ({
            groups: state.groups.map((g) =>
              g.id === groupId
                ? {
                    ...g,
                    ownerUid: syncRes.uid,
                    invitationCodes: (g.invitationCodes || []).map((c) =>
                      c.token === token ? { ...c, createdBy: syncRes.uid } : c
                    ),
                  }
                : g
            ),
          }));
        }
      }
    );

    return { ok: true, group: newGroup };
  },

  updateGroup: (groupId, { name, description = '' }) => {
    const existing = get().groups.find((g) => g.id === groupId);
    if (!existing) {
      return { ok: false, errors: { name: 'Group not found.' } };
    }

    const validation = validateGroupInput({ name, description });
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const updatedGroup = {
      ...existing,
      name: validation.values.name,
      description: validation.values.description,
      badge: getGroupBadge(validation.values.name),
    };

    set((state) => ({
      groups: state.groups.map((g) => (g.id === groupId ? updatedGroup : g)),
    }));

    runDbWrite(set, 'updateGroup', (db) =>
      persistUpdateGroup(db, groupId, {
        name: updatedGroup.name,
        description: updatedGroup.description,
      })
    );

    return { ok: true, group: updatedGroup };
  },

  deleteGroup: (groupId) => {
    const exists = get().groups.some((g) => g.id === groupId);
    if (!exists) return false;

    set((state) => ({
      groups: state.groups.filter((g) => g.id !== groupId),
    }));

    runDbWrite(set, 'deleteGroup', (db) => persistDeleteGroup(db, groupId));
    return true;
  },

  addMember: (groupId, name) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, error: 'Group not found.' };
    }

    const validation = validateMemberName(name, group.members);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const newMember = {
      id: createId('mem'),
      name: validation.value,
      balance: 0,
    };

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? { ...g, members: [...g.members, newMember] }
          : g
      ),
    }));

    runDbWrite(set, 'addMember', (db) =>
      persistAddMember(db, groupId, newMember)
    );

    return { ok: true, member: newMember };
  },

  updateMember: (groupId, memberId, name) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, error: 'Group not found.' };
    }

    const member = group.members.find((m) => m.id === memberId);
    if (!member) {
      return { ok: false, error: 'Member not found.' };
    }

    const validation = validateMemberName(name, group.members, memberId);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              members: g.members.map((m) =>
                m.id === memberId ? { ...m, name: validation.value } : m
              ),
              expenses: g.expenses.map((exp) =>
                exp.paidByMemberId === memberId
                  ? { ...exp, paidBy: validation.value }
                  : exp
              ),
            }
          : g
      ),
    }));

    runDbWrite(set, 'updateMember', (db) =>
      persistUpdateMember(db, memberId, validation.value)
    );

    return { ok: true };
  },

  removeMember: (groupId, memberId) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, error: 'Group not found.' };
    }

    const member = group.members.find((m) => m.id === memberId);
    if (!member) {
      return { ok: false, error: 'Member not found.' };
    }

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              members: g.members.filter((m) => m.id !== memberId),
            }
          : g
      ),
    }));

    runDbWrite(set, 'removeMember', (db) =>
      persistRemoveMember(db, memberId)
    );

    return { ok: true };
  },

  addExpense: (groupId, expenseInput) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, errors: { title: 'Group not found.' } };
    }

    const validation = validateExpenseInput({
      ...expenseInput,
      date: expenseInput.date || getTodayDateString(),
      groupMembers: group.members,
    });

    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const newExpense = buildExpenseRecord({
      id: createId('exp'),
      group,
      validated: validation.value,
    });

    const nextExpenses = [newExpense, ...group.expenses];
    const nextMembers = recalculateGroupBalances(group.members, nextExpenses);

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              expenses: nextExpenses,
              members: nextMembers,
              lastActivity: 'Just now',
            }
          : g
      ),
    }));

    runDbWrite(set, 'addExpense', (db) => persistAddExpense(db, newExpense));

    return { ok: true, expense: newExpense };
  },

  updateExpense: (groupId, expenseId, expenseInput) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, errors: { title: 'Group not found.' } };
    }

    const existing = group.expenses.find((e) => e.id === expenseId);
    if (!existing) {
      return { ok: false, errors: { title: 'Expense not found.' } };
    }

    const validation = validateExpenseInput({
      ...expenseInput,
      date: expenseInput.date || existing.date || getTodayDateString(),
      groupMembers: group.members,
    });

    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const updatedExpense = buildExpenseRecord({
      id: expenseId,
      group,
      validated: validation.value,
    });

    const nextExpenses = group.expenses.map((e) =>
      e.id === expenseId ? updatedExpense : e
    );
    const nextMembers = recalculateGroupBalances(group.members, nextExpenses);

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              expenses: nextExpenses,
              members: nextMembers,
              lastActivity: 'Just now',
            }
          : g
      ),
    }));

    runDbWrite(set, 'updateExpense', (db) =>
      persistUpdateExpense(db, updatedExpense)
    );

    return { ok: true, expense: updatedExpense };
  },

  deleteExpense: (groupId, expenseId) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) return false;

    const exists = group.expenses.some((e) => e.id === expenseId);
    if (!exists) return false;

    const nextExpenses = group.expenses.filter((e) => e.id !== expenseId);
    const nextMembers = recalculateGroupBalances(group.members, nextExpenses);

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              expenses: nextExpenses,
              members: nextMembers,
            }
          : g
      ),
    }));

    runDbWrite(set, 'deleteExpense', (db) =>
      persistDeleteExpense(db, expenseId)
    );

    return true;
  },

  recordSettlement: (groupId, settlementInput) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, errors: { duplicate: 'Group not found.' } };
    }

    const existingSettlements = group.settlements || [];

    const validation = validateSettlementInput({
      ...settlementInput,
      date: settlementInput.date || getTodayDateString(),
      groupMembers: group.members,
      existingSettlements,
      memberBalances: calculateGroupLedger(
        group.members,
        group.expenses,
        existingSettlements
      ).memberBalances,
    });

    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const sender = group.members.find(
      (m) => m.id === validation.value.fromMemberId
    );
    const receiver = group.members.find(
      (m) => m.id === validation.value.toMemberId
    );

    const newSettlement = {
      id: createId('stl'),
      type: 'settlement',
      groupId: group.id,
      groupName: group.name,
      fromMemberId: sender.id,
      fromName: sender.name,
      toMemberId: receiver.id,
      toName: receiver.name,
      title: `${sender.name} paid ${receiver.name}`,
      paidBy: sender.name,
      amount: validation.value.amount,
      direction: 'settled',
      notes: validation.value.notes,
      date: validation.value.date,
      dateLabel: validation.value.date,
    };

    const nextSettlements = [newSettlement, ...existingSettlements];
    const nextMemberBalances = calculateGroupLedger(
      group.members,
      group.expenses,
      nextSettlements
    ).memberBalances;

    const nextMembers = group.members.map((member) => {
      const balanceInfo = nextMemberBalances.find(
        (b) => b.memberId === member.id
      );
      return {
        ...member,
        balance:
          balanceInfo !== undefined ? balanceInfo.netBalance : member.balance,
      };
    });

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              settlements: nextSettlements,
              members: nextMembers,
              lastActivity: 'Just now',
            }
          : g
      ),
    }));

    runDbWrite(set, 'recordSettlement', (db) =>
      persistRecordSettlement(db, newSettlement)
    );

    return { ok: true, settlement: newSettlement };
  },

  deleteSettlement: (groupId, settlementId) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) return false;

    const existingSettlements = group.settlements || [];
    const exists = existingSettlements.some((s) => s.id === settlementId);
    if (!exists) return false;

    const nextSettlements = existingSettlements.filter(
      (s) => s.id !== settlementId
    );

    const nextMemberBalances = calculateGroupLedger(
      group.members,
      group.expenses,
      nextSettlements
    ).memberBalances;

    const nextMembers = group.members.map((member) => {
      const balanceInfo = nextMemberBalances.find(
        (b) => b.memberId === member.id
      );
      return {
        ...member,
        balance:
          balanceInfo !== undefined ? balanceInfo.netBalance : member.balance,
      };
    });

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? { ...g, settlements: nextSettlements, members: nextMembers }
          : g
      ),
    }));

    runDbWrite(set, 'deleteSettlement', (db) =>
      persistDeleteSettlement(db, settlementId)
    );

    return true;
  },

  resetGroups: () => set({ groups: INITIAL_GROUPS }),
  hydrateGroups: (groups) => set({ groups, isHydrated: true, dbError: null }),

  getOrCreateInvitation: async (groupId, options = {}) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, error: 'Group not found.' };
    }

    const activeCode = (group.invitationCodes || []).find(
      (code) => checkInvitationStatus(code).active
    );

    if (activeCode) {
      // Ensure Firestore has it in case group was created offline
      syncInvitationToFirestore({
        group,
        invitation: activeCode,
        firestoreOverride: options.firestoreOverride || null,
        uidOverride: options.uidOverride || null,
      }).catch(() => {});

      return {
        ok: true,
        invitation: activeCode,
        link: generateInvitationLink(activeCode.token),
      };
    }

    const ownerUid = options.uidOverride || getCurrentUid() || group.ownerUid || 'local-user';
    const newInvitation = {
      token: generateInvitationToken(),
      groupId: group.id,
      createdBy: ownerUid,
      isRevoked: false,
      createdAt: Date.now(),
      revokedAt: null,
    };

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              ownerUid: g.ownerUid || ownerUid,
              invitationCodes: [newInvitation, ...(g.invitationCodes || [])],
            }
          : g
      ),
    }));

    runDbWrite(set, 'createInvitation', (db) =>
      persistGroupInvitation(db, newInvitation)
    );

    const syncRes = await syncInvitationToFirestore({
      group,
      invitation: newInvitation,
      firestoreOverride: options.firestoreOverride || null,
      uidOverride: options.uidOverride || null,
    });

    return {
      ok: true,
      invitation: newInvitation,
      link: generateInvitationLink(newInvitation.token),
      synced: syncRes.ok,
      syncWarning: syncRes.ok ? null : syncRes.error,
    };
  },

  revokeInvitation: async (groupId, token = null, options = {}) => {
    const group = get().groups.find((g) => g.id === groupId);
    if (!group) {
      return { ok: false, error: 'Group not found.' };
    }

    const currentUid = options.uidOverride || getCurrentUid();
    const isCreator =
      !group.ownerUid ||
      group.ownerUid === 'local-user' ||
      (currentUid && group.ownerUid === currentUid);

    if (!isCreator) {
      return {
        ok: false,
        error: 'Only the group creator can revoke invitation links.',
      };
    }

    const codes = group.invitationCodes || [];
    const targets = token
      ? codes.filter((c) => c.token === token && !c.isRevoked)
      : codes.filter((c) => !c.isRevoked);

    if (targets.length === 0) {
      return { ok: false, error: 'No active invitation link to revoke.' };
    }

    const now = Date.now();
    const targetTokens = new Set(targets.map((t) => t.token));

    set((state) => ({
      groups: state.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              invitationCodes: (g.invitationCodes || []).map((c) =>
                targetTokens.has(c.token)
                  ? { ...c, isRevoked: true, revokedAt: now }
                  : c
              ),
            }
          : g
      ),
    }));

    for (const target of targets) {
      runDbWrite(set, 'revokeInvitation', (db) =>
        persistRevokeInvitation(db, target.token)
      );
      const remoteRes = await revokeInvitationInFirestore({
        token: target.token,
        firestoreOverride: options.firestoreOverride || null,
        uidOverride: options.uidOverride || null,
      });
      if (!remoteRes.ok) {
        return {
          ok: true,
          synced: false,
          warning: remoteRes.error,
        };
      }
    }

    return { ok: true, synced: true };
  },

  joinGroup: async (rawTokenInput, displayName = 'Member', options = {}) => {
    const token = extractTokenFromInput(rawTokenInput);
    if (!token) {
      return {
        ok: false,
        error: 'Invalid or malformed invitation link.',
      };
    }

    const remoteRes = await joinGroupViaFirestore({
      token,
      displayName,
      firestoreOverride: options.firestoreOverride || null,
      uidOverride: options.uidOverride || null,
    });

    if (!remoteRes.ok) {
      return { ok: false, error: remoteRes.error };
    }

    const joinedGroup = {
      ...remoteRes.group,
      badge: getGroupBadge(remoteRes.group.name),
      lastActivity: 'Just now',
    };

    const existingLocal = get().groups.find((g) => g.id === joinedGroup.id);

    if (existingLocal) {
      // Merge new members without duplicating existing memberships or losing local expenses
      const mergedMembers = [...existingLocal.members];
      for (const remoteMember of joinedGroup.members) {
        const alreadyInLocal = mergedMembers.some(
          (m) =>
            (remoteMember.uid && m.uid === remoteMember.uid) ||
            m.id === remoteMember.id
        );
        if (!alreadyInLocal) {
          mergedMembers.push(remoteMember);
        }
      }

      set((state) => ({
        groups: state.groups.map((g) =>
          g.id === joinedGroup.id ? { ...g, members: mergedMembers } : g
        ),
      }));
    } else {
      set((state) => ({
        groups: [joinedGroup, ...state.groups],
      }));
    }

    runDbWrite(set, 'persistJoinedGroup', (db) =>
      persistJoinedGroup(db, joinedGroup)
    );

    return {
      ok: true,
      group: joinedGroup,
      alreadyMember: remoteRes.alreadyMember,
    };
  },
}));

export default useGroupsStore;
