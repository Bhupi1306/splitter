import {
  getGroupSummary,
  useGroupsStore,
} from '@/services/groupsStore';
import {
  calculateGroupLedger,
  simplifyDebts,
} from '@/utils/balanceEngine';
import { SPLIT_TYPES } from '@/utils/splitCalculations';

describe('balanceEngine', () => {
  const members = [
    { id: 'm1', name: 'You', isCurrentUser: true },
    { id: 'm2', name: 'Aarav' },
    { id: 'm3', name: 'Maya' },
  ];

  test('calculates balances across multiple expenses and unequal splits', () => {
    const expenses = [
      {
        amount: 30000, // ₹300.00
        paidByMemberId: 'm1',
        splits: [
          { memberId: 'm1', amount: 10000 },
          { memberId: 'm2', amount: 10000 },
          { memberId: 'm3', amount: 10000 },
        ],
      },
      {
        amount: 15000, // ₹150.00
        paidByMemberId: 'm2',
        splits: [
          { memberId: 'm1', amount: 10000 },
          { memberId: 'm2', amount: 5000 },
        ],
      },
    ];

    const ledger = calculateGroupLedger(members, expenses, []);
    expect(ledger.totalExpenses).toBe(45000);
    expect(ledger.reconcilesToZero).toBe(true);

    // m1: paid 30000, share 20000 -> +10000
    // m2: paid 15000, share 15000 -> 0
    // m3: paid 0, share 10000 -> -10000
    const byId = Object.fromEntries(
      ledger.memberBalances.map((b) => [b.memberId, b])
    );
    expect(byId.m1.netBalance).toBe(10000);
    expect(byId.m1.owed).toBe(10000);
    expect(byId.m1.owes).toBe(0);

    expect(byId.m2.netBalance).toBe(0);
    expect(byId.m3.netBalance).toBe(-10000);
    expect(byId.m3.owes).toBe(10000);
    expect(ledger.totalOutstanding).toBe(10000);
  });

  test('supports multiple payers on a single expense', () => {
    const expenses = [
      {
        amount: 30000,
        payments: [
          { memberId: 'm1', amount: 20000 },
          { memberId: 'm2', amount: 10000 },
        ],
        splits: [
          { memberId: 'm1', amount: 10000 },
          { memberId: 'm2', amount: 10000 },
          { memberId: 'm3', amount: 10000 },
        ],
      },
    ];

    const ledger = calculateGroupLedger(members, expenses, []);
    expect(ledger.reconcilesToZero).toBe(true);

    const byId = Object.fromEntries(
      ledger.memberBalances.map((b) => [b.memberId, b])
    );
    expect(byId.m1.netBalance).toBe(10000);
    expect(byId.m2.netBalance).toBe(0);
    expect(byId.m3.netBalance).toBe(-10000);
  });

  test('simplifies debts to minimize transactions', () => {
    // 4 members: m1 +5000, m2 +3000, m3 -6000, m4 -2000 -> at most 3 transfers
    const simplified = simplifyDebts([
      { memberId: 'm1', name: 'You', netBalance: 5000 },
      { memberId: 'm2', name: 'Aarav', netBalance: 3000 },
      { memberId: 'm3', name: 'Maya', netBalance: -6000 },
      { memberId: 'm4', name: 'Rohan', netBalance: -2000 },
    ]);

    expect(simplified).toEqual([
      {
        fromMemberId: 'm3',
        fromName: 'Maya',
        toMemberId: 'm1',
        toName: 'You',
        amount: 5000,
      },
      {
        fromMemberId: 'm3',
        fromName: 'Maya',
        toMemberId: 'm2',
        toName: 'Aarav',
        amount: 1000,
      },
      {
        fromMemberId: 'm4',
        fromName: 'Rohan',
        toMemberId: 'm2',
        toName: 'Aarav',
        amount: 2000,
      },
    ]);
    expect(simplified.reduce((s, t) => s + t.amount, 0)).toBe(8000);
  });
});

describe('settlement management in useGroupsStore', () => {
  beforeEach(() => {
    useGroupsStore.getState().resetGroups();
  });

  test('handles partial settlements, full settlements, and deleted settlements', () => {
    const createRes = useGroupsStore.getState().createGroup({
      name: 'Settle Test',
      initialMembers: ['Aarav'],
    });
    const groupId = createRes.group.id;
    const [you, aarav] = createRes.group.members;

    // Expense of ₹200.00 paid by You -> Aarav owes You ₹100.00 (10000)
    useGroupsStore.getState().addExpense(groupId, {
      title: 'Lunch',
      amountInput: '200.00',
      date: '2026-11-29',
      paidByMemberId: you.id,
      participantIds: [you.id, aarav.id],
      splitType: SPLIT_TYPES.EQUAL,
    });

    // Partial settlement: Aarav pays You ₹40.00 (4000)
    const partial = useGroupsStore.getState().recordSettlement(groupId, {
      fromMemberId: aarav.id,
      toMemberId: you.id,
      amountInput: '40.00',
      date: '2026-11-29',
      notes: 'UPI part 1',
    });
    expect(partial.ok).toBe(true);

    let group = useGroupsStore.getState().groups.find((g) => g.id === groupId);
    expect(getGroupSummary(group).totalOutstanding).toBe(6000);
    expect(group.members.find((m) => m.id === you.id).balance).toBe(6000);
    expect(group.members.find((m) => m.id === aarav.id).balance).toBe(-6000);

    // Full remaining settlement: Aarav pays You ₹60.00 (6000)
    const full = useGroupsStore.getState().recordSettlement(groupId, {
      fromMemberId: aarav.id,
      toMemberId: you.id,
      amountInput: '60.00',
      date: '2026-11-29',
      notes: 'UPI part 2',
    });
    expect(full.ok).toBe(true);

    group = useGroupsStore.getState().groups.find((g) => g.id === groupId);
    expect(getGroupSummary(group).totalOutstanding).toBe(0);
    expect(group.members.find((m) => m.id === you.id).balance).toBe(0);
    expect(group.members.find((m) => m.id === aarav.id).balance).toBe(0);

    // Delete the second settlement -> balance returns to 6000
    const deleted = useGroupsStore
      .getState()
      .deleteSettlement(groupId, full.settlement.id);
    expect(deleted).toBe(true);

    group = useGroupsStore.getState().groups.find((g) => g.id === groupId);
    expect(getGroupSummary(group).totalOutstanding).toBe(6000);
    expect(group.members.find((m) => m.id === you.id).balance).toBe(6000);
    expect(group.members.find((m) => m.id === aarav.id).balance).toBe(-6000);
  });

  test('prevents invalid, overpaid, and duplicate settlements', () => {
    const createRes = useGroupsStore.getState().createGroup({
      name: 'Validation Test',
      initialMembers: ['Maya'],
    });
    const groupId = createRes.group.id;
    const [you, maya] = createRes.group.members;

    useGroupsStore.getState().addExpense(groupId, {
      title: 'Cab',
      amountInput: '100.00',
      date: '2026-11-29',
      paidByMemberId: you.id,
      participantIds: [you.id, maya.id],
      splitType: SPLIT_TYPES.EQUAL,
    });

    // Same sender & receiver
    const sameMember = useGroupsStore.getState().recordSettlement(groupId, {
      fromMemberId: maya.id,
      toMemberId: maya.id,
      amountInput: '10.00',
      date: '2026-11-29',
    });
    expect(sameMember.ok).toBe(false);

    // Overpayment (> 50.00)
    const overpay = useGroupsStore.getState().recordSettlement(groupId, {
      fromMemberId: maya.id,
      toMemberId: you.id,
      amountInput: '60.00',
      date: '2026-11-29',
    });
    expect(overpay.ok).toBe(false);

    // Valid partial payment
    const first = useGroupsStore.getState().recordSettlement(groupId, {
      fromMemberId: maya.id,
      toMemberId: you.id,
      amountInput: '20.00',
      date: '2026-11-29',
      notes: 'Cash',
    });
    expect(first.ok).toBe(true);

    // Exact duplicate payment
    const duplicate = useGroupsStore.getState().recordSettlement(groupId, {
      fromMemberId: maya.id,
      toMemberId: you.id,
      amountInput: '20.00',
      date: '2026-11-29',
      notes: 'Cash',
    });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.errors.duplicate).toBeTruthy();
  });
});
