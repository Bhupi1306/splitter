import { create } from 'zustand';
import { validateExpenseInput } from '@/utils/expenseValidation';
import {
  getGroupBadge,
  validateGroupInput,
  validateMemberName,
} from '@/utils/groupValidation';
import {
  SPLIT_TYPES,
  recalculateGroupBalances,
} from '@/utils/splitCalculations';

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

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    badge: group.badge,
    lastActivity: group.lastActivity,
    memberCount: group.members.length,
    balance,
    totalExpenses,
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

  createGroup: ({ name, description = '', initialMembers = [] }) => {
    const validation = validateGroupInput({ name, description });
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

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
      id: createId('grp'),
      name: validation.values.name,
      description: validation.values.description,
      badge: getGroupBadge(validation.values.name),
      lastActivity: 'Just now',
      members,
      expenses: [],
    };

    set((state) => ({
      groups: [newGroup, ...state.groups],
    }));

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

    return { ok: true, group: updatedGroup };
  },

  deleteGroup: (groupId) => {
    const exists = get().groups.some((g) => g.id === groupId);
    if (!exists) return false;

    set((state) => ({
      groups: state.groups.filter((g) => g.id !== groupId),
    }));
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

    return true;
  },

  resetGroups: () => set({ groups: INITIAL_GROUPS }),
}));

export default useGroupsStore;
