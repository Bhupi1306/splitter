/**
 * Pure integer-arithmetic financial & split calculations.
 * All monetary amounts are represented as integer minor units (e.g., paise or cents).
 * Floating-point arithmetic is avoided to guarantee exact allocation sums.
 */

export const SPLIT_TYPES = {
  EQUAL: 'equal',
  EXACT: 'exact',
  PERCENTAGE: 'percentage',
};

/**
 * Parses a decimal currency string (e.g. "125.50", "100", "0.99") into integer minor units.
 * Uses string splitting instead of float multiplication.
 * @param {string|number} rawInput
 * @returns {{ valid: boolean, amount: number, error?: string }}
 */
export function parseCurrencyToMinorUnits(rawInput) {
  const str = String(rawInput ?? '').trim().replace(/,/g, '');
  if (!str) {
    return { valid: false, amount: 0, error: 'Amount is required.' };
  }

  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return {
      valid: false,
      amount: 0,
      error: 'Enter a valid amount with up to 2 decimal places.',
    };
  }

  const [wholePart, fracPart = ''] = str.split('.');
  const whole = parseInt(wholePart, 10);
  const frac = parseInt(fracPart.padEnd(2, '0').slice(0, 2), 10);
  const amount = whole * 100 + frac;

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return {
      valid: false,
      amount: 0,
      error: 'Amount must be greater than 0.',
    };
  }

  return { valid: true, amount };
}

/**
 * Formats integer minor units to an editable decimal string (e.g. 12550 -> "125.50").
 * @param {number} amountInMinorUnits
 * @returns {string}
 */
export function minorUnitsToInput(amountInMinorUnits) {
  if (!Number.isInteger(amountInMinorUnits) || amountInMinorUnits < 0) {
    return '0.00';
  }
  const whole = Math.floor(amountInMinorUnits / 100);
  const frac = String(amountInMinorUnits % 100).padStart(2, '0');
  return `${whole}.${frac}`;
}

/**
 * Parses a percentage string (up to 2 decimals, e.g. "33.33") into integer basis points (100% = 10000).
 * @param {string|number} rawInput
 * @returns {{ valid: boolean, bps: number, error?: string }}
 */
export function parsePercentageToBps(rawInput) {
  const str = String(rawInput ?? '').trim();
  if (!str) {
    return { valid: false, bps: 0, error: 'Percentage is required.' };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return {
      valid: false,
      bps: 0,
      error: 'Enter a valid percentage (up to 2 decimals).',
    };
  }

  const [wholePart, fracPart = ''] = str.split('.');
  const whole = parseInt(wholePart, 10);
  const frac = parseInt(fracPart.padEnd(2, '0').slice(0, 2), 10);
  const bps = whole * 100 + frac;

  if (bps < 0 || bps > 10000) {
    return {
      valid: false,
      bps: 0,
      error: 'Percentage must be between 0 and 100.',
    };
  }

  return { valid: true, bps };
}

/**
 * Distributes integer remainder units deterministically using largest-remainder ordering.
 * @param {Array<{ memberId: string, base: number, remainder: number }>} rows
 * @param {number} totalAmount
 * @returns {Array<{ memberId: string, amount: number }>}
 */
function distributeRemainder(rows, totalAmount) {
  const baseSum = rows.reduce((sum, r) => sum + r.base, 0);
  const diff = totalAmount - baseSum;

  const indexed = rows.map((r, index) => ({ ...r, index }));
  indexed.sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return a.index - b.index;
  });

  const bonusSet = new Set(indexed.slice(0, diff).map((r) => r.index));

  return rows.map((r, index) => ({
    memberId: r.memberId,
    amount: r.base + (bonusSet.has(index) ? 1 : 0),
  }));
}

/**
 * 1. Equal split: divides totalAmount evenly among participantIds.
 * First `totalAmount % n` participants receive +1 minor unit.
 * @param {number} totalAmount
 * @param {string[]} participantIds
 */
export function calculateEqualSplit(totalAmount, participantIds) {
  if (!Number.isInteger(totalAmount) || totalAmount <= 0) {
    return { valid: false, splits: [], error: 'Total amount must be positive.' };
  }
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return { valid: false, splits: [], error: 'Select at least one participant.' };
  }

  const count = participantIds.length;
  const base = Math.floor(totalAmount / count);
  const remainder = totalAmount % count;

  const splits = participantIds.map((memberId, index) => ({
    memberId,
    amount: base + (index < remainder ? 1 : 0),
  }));

  return { valid: true, splits };
}

/**
 * 2. Exact amount split: validates that integer allocations sum to totalAmount.
 * @param {number} totalAmount
 * @param {Array<{ memberId: string, amount: number }>} allocations
 */
export function calculateExactSplit(totalAmount, allocations) {
  if (!Number.isInteger(totalAmount) || totalAmount <= 0) {
    return { valid: false, splits: [], error: 'Total amount must be positive.' };
  }
  if (!Array.isArray(allocations) || allocations.length === 0) {
    return { valid: false, splits: [], error: 'Select at least one participant.' };
  }

  for (const item of allocations) {
    if (!Number.isInteger(item.amount) || item.amount < 0) {
      return {
        valid: false,
        splits: [],
        error: 'Each exact amount must be a non-negative integer.',
      };
    }
  }

  const sum = allocations.reduce((acc, item) => acc + item.amount, 0);
  if (sum !== totalAmount) {
    return {
      valid: false,
      splits: [],
      error: `Split amounts must equal the total expense (${minorUnitsToInput(sum)} / ${minorUnitsToInput(totalAmount)}).`,
    };
  }

  return {
    valid: true,
    splits: allocations.map((item) => ({
      memberId: item.memberId,
      amount: item.amount,
    })),
  };
}

/**
 * 3. Percentage split: uses integer basis points (100% = 10000 bps) and largest-remainder rounding.
 * @param {number} totalAmount
 * @param {Array<{ memberId: string, bps: number }>} allocations
 */
export function calculatePercentageSplit(totalAmount, allocations) {
  if (!Number.isInteger(totalAmount) || totalAmount <= 0) {
    return { valid: false, splits: [], error: 'Total amount must be positive.' };
  }
  if (!Array.isArray(allocations) || allocations.length === 0) {
    return { valid: false, splits: [], error: 'Select at least one participant.' };
  }

  for (const item of allocations) {
    if (!Number.isInteger(item.bps) || item.bps < 0) {
      return {
        valid: false,
        splits: [],
        error: 'Each percentage must be non-negative.',
      };
    }
  }

  const totalBps = allocations.reduce((acc, item) => acc + item.bps, 0);
  if (totalBps !== 10000) {
    return {
      valid: false,
      splits: [],
      error: `Percentages must add up to 100% (currently ${(totalBps / 100).toFixed(2)}%).`,
    };
  }

  const rows = allocations.map((item) => {
    const numerator = totalAmount * item.bps;
    return {
      memberId: item.memberId,
      base: Math.floor(numerator / 10000),
      remainder: numerator % 10000,
      bps: item.bps,
    };
  });

  const distributed = distributeRemainder(rows, totalAmount).map((split, i) => ({
    ...split,
    bps: allocations[i].bps,
  }));

  return { valid: true, splits: distributed };
}

/**
 * Recalculates net balances for every member in a group from its expenses.
 * Positive balance = owed to member; negative = member owes.
 * @param {Array<{ id: string, name: string, balance?: number, isCurrentUser?: boolean }>} members
 * @param {Array<{ amount: number, paidByMemberId: string, splits: Array<{ memberId: string, amount: number }> }>} expenses
 */
export function recalculateGroupBalances(members, expenses) {
  const balanceMap = {};
  for (const member of members) {
    balanceMap[member.id] = 0;
  }

  for (const expense of expenses) {
    if (balanceMap[expense.paidByMemberId] !== undefined) {
      balanceMap[expense.paidByMemberId] += expense.amount;
    }
    for (const split of expense.splits || []) {
      if (balanceMap[split.memberId] !== undefined) {
        balanceMap[split.memberId] -= split.amount;
      }
    }
  }

  return members.map((member) => ({
    ...member,
    balance: balanceMap[member.id] ?? 0,
  }));
}
