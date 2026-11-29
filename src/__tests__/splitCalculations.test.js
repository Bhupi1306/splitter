import {
  getGroupSummary,
  useGroupsStore,
} from '@/services/groupsStore';
import {
  SPLIT_TYPES,
  calculateEqualSplit,
  calculateExactSplit,
  calculatePercentageSplit,
  minorUnitsToInput,
  parseCurrencyToMinorUnits,
  parsePercentageToBps,
  recalculateGroupBalances,
} from '@/utils/splitCalculations';

describe('parseCurrencyToMinorUnits & minorUnitsToInput', () => {
  test('parses decimal strings into integer minor units without floats', () => {
    expect(parseCurrencyToMinorUnits('100')).toEqual({
      valid: true,
      amount: 10000,
    });
    expect(parseCurrencyToMinorUnits('125.5')).toEqual({
      valid: true,
      amount: 12550,
    });
    expect(parseCurrencyToMinorUnits('19.99')).toEqual({
      valid: true,
      amount: 1999,
    });
    expect(parseCurrencyToMinorUnits('0')).toMatchObject({ valid: false });
    expect(parseCurrencyToMinorUnits('12.345')).toMatchObject({ valid: false });
    expect(parseCurrencyToMinorUnits('abc')).toMatchObject({ valid: false });
  });

  test('formats minor units back to decimal string', () => {
    expect(minorUnitsToInput(1999)).toBe('19.99');
    expect(minorUnitsToInput(105)).toBe('1.05');
    expect(minorUnitsToInput(0)).toBe('0.00');
  });
});

describe('splitting methods', () => {
  test('1. Equal split handles remainders deterministically', () => {
    const res = calculateEqualSplit(1000, ['m1', 'm2', 'm3']);
    expect(res.valid).toBe(true);
    expect(res.splits).toEqual([
      { memberId: 'm1', amount: 334 },
      { memberId: 'm2', amount: 333 },
      { memberId: 'm3', amount: 333 },
    ]);
    expect(res.splits.reduce((s, x) => s + x.amount, 0)).toBe(1000);
  });

  test('2. Exact split validates allocation sum equals total', () => {
    const validRes = calculateExactSplit(5000, [
      { memberId: 'm1', amount: 3000 },
      { memberId: 'm2', amount: 2000 },
    ]);
    expect(validRes.valid).toBe(true);
    expect(validRes.splits.reduce((s, x) => s + x.amount, 0)).toBe(5000);

    const invalidRes = calculateExactSplit(5000, [
      { memberId: 'm1', amount: 3000 },
      { memberId: 'm2', amount: 1500 },
    ]);
    expect(invalidRes.valid).toBe(false);
  });

  test('3. Percentage split uses integer basis points and distributes remainders', () => {
    const p1 = parsePercentageToBps('33.33');
    const p2 = parsePercentageToBps('33.33');
    const p3 = parsePercentageToBps('33.34');
    expect(p1.bps + p2.bps + p3.bps).toBe(10000);

    const res = calculatePercentageSplit(1000, [
      { memberId: 'm1', bps: p1.bps },
      { memberId: 'm2', bps: p2.bps },
      { memberId: 'm3', bps: p3.bps },
    ]);
    expect(res.valid).toBe(true);
    const total = res.splits.reduce((s, x) => s + x.amount, 0);
    expect(total).toBe(1000);

    const badPct = calculatePercentageSplit(1000, [
      { memberId: 'm1', bps: 5000 },
      { memberId: 'm2', bps: 4000 },
    ]);
    expect(badPct.valid).toBe(false);
  });
});

describe('recalculateGroupBalances & store expense CRUD', () => {
  beforeEach(() => {
    useGroupsStore.getState().resetGroups();
  });

  test('recalculateGroupBalances sums to zero across members', () => {
    const members = [
      { id: 'm1', name: 'You' },
      { id: 'm2', name: 'Aarav' },
    ];
    const expenses = [
      {
        amount: 1000,
        paidByMemberId: 'm1',
        splits: [
          { memberId: 'm1', amount: 500 },
          { memberId: 'm2', amount: 500 },
        ],
      },
    ];
    const updated = recalculateGroupBalances(members, expenses);
    expect(updated[0].balance).toBe(500);
    expect(updated[1].balance).toBe(-500);
    expect(updated.reduce((s, m) => s + m.balance, 0)).toBe(0);
  });

  test('adds, edits, and deletes an expense while updating totals and balances', () => {
    const createRes = useGroupsStore.getState().createGroup({
      name: 'Test Expense Group',
      initialMembers: ['Aarav'],
    });
    const groupId = createRes.group.id;
    const [you, aarav] = createRes.group.members;

    // Add equal expense of 200.00 (20000) paid by You
    const addRes = useGroupsStore.getState().addExpense(groupId, {
      title: 'Groceries',
      amountInput: '200.00',
      description: 'Weekly supplies',
      date: '2026-11-29',
      paidByMemberId: you.id,
      participantIds: [you.id, aarav.id],
      splitType: SPLIT_TYPES.EQUAL,
    });
    expect(addRes.ok).toBe(true);

    let group = useGroupsStore.getState().groups.find((g) => g.id === groupId);
    expect(getGroupSummary(group).totalExpenses).toBe(20000);
    expect(group.members.find((m) => m.id === you.id).balance).toBe(10000);
    expect(group.members.find((m) => m.id === aarav.id).balance).toBe(-10000);

    // Edit to exact split: 300.00 (30000), You: 100.00, Aarav: 200.00
    const editRes = useGroupsStore
      .getState()
      .updateExpense(groupId, addRes.expense.id, {
        title: 'Groceries & Snacks',
        amountInput: '300.00',
        date: '2026-11-29',
        paidByMemberId: you.id,
        participantIds: [you.id, aarav.id],
        splitType: SPLIT_TYPES.EXACT,
        exactInputs: { [you.id]: '100.00', [aarav.id]: '200.00' },
      });
    expect(editRes.ok).toBe(true);

    group = useGroupsStore.getState().groups.find((g) => g.id === groupId);
    expect(getGroupSummary(group).totalExpenses).toBe(30000);
    expect(group.members.find((m) => m.id === you.id).balance).toBe(20000);
    expect(group.members.find((m) => m.id === aarav.id).balance).toBe(-20000);

    // Delete expense
    const deleted = useGroupsStore
      .getState()
      .deleteExpense(groupId, addRes.expense.id);
    expect(deleted).toBe(true);

    group = useGroupsStore.getState().groups.find((g) => g.id === groupId);
    expect(getGroupSummary(group).totalExpenses).toBe(0);
    expect(group.members.find((m) => m.id === you.id).balance).toBe(0);
    expect(group.members.find((m) => m.id === aarav.id).balance).toBe(0);
  });
});
