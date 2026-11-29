// Realistic mock data for initial UI development (no calculations or DB yet)

export const MOCK_BALANCE_SUMMARY = {
  totalBalance: 14250, // +$142.50
  youOwe: 4500,        // $45.00
  youAreOwed: 18750,   // $187.50
};

export const MOCK_GROUPS = [
  {
    id: 'grp-1',
    name: 'Goa Weekend Trip',
    memberCount: 5,
    balance: 12400,
    lastActivity: '2 hours ago',
    badge: 'GW',
  },
  {
    id: 'grp-2',
    name: 'Apartment 4B',
    memberCount: 3,
    balance: -4500,
    lastActivity: 'Yesterday',
    badge: '4B',
  },
  {
    id: 'grp-3',
    name: 'Friday Dinner Club',
    memberCount: 4,
    balance: 6350,
    lastActivity: '3 days ago',
    badge: 'FD',
  },
  {
    id: 'grp-4',
    name: 'Office Coffee & Snacks',
    memberCount: 6,
    balance: 0,
    lastActivity: 'Last week',
    badge: 'OC',
  },
];

export const MOCK_ACTIVITY = [
  {
    id: 'act-1',
    type: 'expense',
    title: 'Beachfront Villa Deposit',
    groupName: 'Goa Weekend Trip',
    paidBy: 'You',
    amount: 12400,
    direction: 'owed', // 'owed' | 'owe' | 'settled'
    dateLabel: 'Today, 2:15 PM',
  },
  {
    id: 'act-2',
    type: 'expense',
    title: 'Electricity & Wi-Fi Bill',
    groupName: 'Apartment 4B',
    paidBy: 'Aarav',
    amount: 4500,
    direction: 'owe',
    dateLabel: 'Yesterday',
  },
  {
    id: 'act-3',
    type: 'settlement',
    title: 'Maya settled up with you',
    groupName: 'Friday Dinner Club',
    paidBy: 'Maya',
    amount: 3200,
    direction: 'settled',
    dateLabel: '2 days ago',
  },
  {
    id: 'act-4',
    type: 'expense',
    title: 'Wood-fired Pizza & Drinks',
    groupName: 'Friday Dinner Club',
    paidBy: 'You',
    amount: 6350,
    direction: 'owed',
    dateLabel: '3 days ago',
  },
  {
    id: 'act-5',
    type: 'settlement',
    title: 'You settled up with Rohan',
    groupName: 'Office Coffee & Snacks',
    paidBy: 'You',
    amount: 1800,
    direction: 'settled',
    dateLabel: 'Last week',
  },
];
