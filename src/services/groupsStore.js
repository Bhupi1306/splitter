import { create } from 'zustand';
import {
  getGroupBadge,
  validateGroupInput,
  validateMemberName,
} from '@/utils/groupValidation';

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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
        groupName: 'Goa Weekend Trip',
        paidBy: 'You',
        amount: 18600,
        direction: 'owed',
        dateLabel: 'Today, 2:15 PM',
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
        groupName: 'Apartment 4B',
        paidBy: 'Aarav',
        amount: 9000,
        direction: 'owe',
        dateLabel: 'Yesterday',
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
        groupName: 'Friday Dinner Club',
        paidBy: 'You',
        amount: 9525,
        direction: 'owed',
        dateLabel: '3 days ago',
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

  resetGroups: () => set({ groups: INITIAL_GROUPS }),
}));

export default useGroupsStore;
