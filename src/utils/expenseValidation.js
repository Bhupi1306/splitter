import {
  SPLIT_TYPES,
  calculateEqualSplit,
  calculateExactSplit,
  calculatePercentageSplit,
  parseCurrencyToMinorUnits,
  parsePercentageToBps,
} from './splitCalculations';

export const EXPENSE_TITLE_MAX_LENGTH = 80;
export const EXPENSE_DESCRIPTION_MAX_LENGTH = 240;

/**
 * Validates and builds a normalized expense payload from form inputs.
 */
export function validateExpenseInput({
  title = '',
  amountInput = '',
  description = '',
  date = '',
  paidByMemberId = '',
  participantIds = [],
  splitType = SPLIT_TYPES.EQUAL,
  exactInputs = {},
  percentageInputs = {},
  groupMembers = [],
}) {
  const errors = {};
  const trimmedTitle = String(title).trim();
  const trimmedDescription = String(description).trim();
  const trimmedDate = String(date).trim();

  if (!trimmedTitle) {
    errors.title = 'Expense title is required.';
  } else if (trimmedTitle.length > EXPENSE_TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${EXPENSE_TITLE_MAX_LENGTH} characters or less.`;
  }

  if (trimmedDescription.length > EXPENSE_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be ${EXPENSE_DESCRIPTION_MAX_LENGTH} characters or less.`;
  }

  const amountCheck = parseCurrencyToMinorUnits(amountInput);
  if (!amountCheck.valid) {
    errors.amount = amountCheck.error;
  }

  if (!trimmedDate || !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
    errors.date = 'Enter a valid date (YYYY-MM-DD).';
  }

  const payerExists = groupMembers.some((m) => m.id === paidByMemberId);
  if (!payerExists) {
    errors.paidBy = 'Select who paid for this expense.';
  }

  const validParticipantIds = participantIds.filter((id) =>
    groupMembers.some((m) => m.id === id)
  );
  if (validParticipantIds.length === 0) {
    errors.participants = 'Select at least one participant.';
  }

  let splits = [];
  if (amountCheck.valid && validParticipantIds.length > 0) {
    let splitResult;

    if (splitType === SPLIT_TYPES.EQUAL) {
      splitResult = calculateEqualSplit(amountCheck.amount, validParticipantIds);
    } else if (splitType === SPLIT_TYPES.EXACT) {
      const allocations = [];
      let hasInvalidExact = false;

      for (const memberId of validParticipantIds) {
        const raw = String(exactInputs[memberId] ?? '0').trim() || '0';
        if (raw === '0' || raw === '0.00' || raw === '0.0') {
          allocations.push({ memberId, amount: 0 });
        } else {
          const parsed = parseCurrencyToMinorUnits(raw);
          if (!parsed.valid) {
            hasInvalidExact = true;
            errors.splits = parsed.error;
            break;
          }
          allocations.push({ memberId, amount: parsed.amount });
        }
      }

      if (!hasInvalidExact) {
        splitResult = calculateExactSplit(amountCheck.amount, allocations);
      }
    } else if (splitType === SPLIT_TYPES.PERCENTAGE) {
      const allocations = [];
      let hasInvalidPct = false;

      for (const memberId of validParticipantIds) {
        const raw = String(percentageInputs[memberId] ?? '0').trim() || '0';
        const parsed = parsePercentageToBps(raw);
        if (!parsed.valid) {
          hasInvalidPct = true;
          errors.splits = parsed.error;
          break;
        }
        allocations.push({ memberId, bps: parsed.bps });
      }

      if (!hasInvalidPct) {
        splitResult = calculatePercentageSplit(amountCheck.amount, allocations);
      }
    } else {
      errors.splits = 'Unsupported split type.';
    }

    if (splitResult) {
      if (!splitResult.valid) {
        errors.splits = splitResult.error;
      } else {
        splits = splitResult.splits;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: {
      title: trimmedTitle,
      description: trimmedDescription,
      amount: amountCheck.amount,
      date: trimmedDate,
      paidByMemberId,
      splitType,
      splits,
    },
  };
}
