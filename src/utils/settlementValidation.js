import { parseCurrencyToMinorUnits } from './splitCalculations';

export const SETTLEMENT_NOTES_MAX_LENGTH = 200;

/**
 * Validates settlement input, checks against current balances, and prevents duplicates.
 */
export function validateSettlementInput({
  fromMemberId = '',
  toMemberId = '',
  amountInput = '',
  date = '',
  notes = '',
  groupMembers = [],
  existingSettlements = [],
  memberBalances = [],
}) {
  const errors = {};
  const trimmedNotes = String(notes).trim();
  const trimmedDate = String(date).trim();

  const sender = groupMembers.find((m) => m.id === fromMemberId);
  const receiver = groupMembers.find((m) => m.id === toMemberId);

  if (!sender) {
    errors.fromMemberId = 'Select who is paying.';
  }
  if (!receiver) {
    errors.toMemberId = 'Select who is receiving.';
  }
  if (sender && receiver && sender.id === receiver.id) {
    errors.toMemberId = 'Sender and receiver must be different members.';
  }

  const amountCheck = parseCurrencyToMinorUnits(amountInput);
  if (!amountCheck.valid) {
    errors.amount = amountCheck.error;
  }

  if (!trimmedDate || !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
    errors.date = 'Enter a valid date (YYYY-MM-DD).';
  }

  if (trimmedNotes.length > SETTLEMENT_NOTES_MAX_LENGTH) {
    errors.notes = `Notes must be ${SETTLEMENT_NOTES_MAX_LENGTH} characters or less.`;
  }

  if (
    amountCheck.valid &&
    sender &&
    receiver &&
    sender.id !== receiver.id &&
    memberBalances.length > 0
  ) {
    const senderBalance =
      memberBalances.find((b) => b.memberId === sender.id)?.netBalance ?? 0;
    const receiverBalance =
      memberBalances.find((b) => b.memberId === receiver.id)?.netBalance ?? 0;

    if (senderBalance >= 0) {
      errors.fromMemberId = `${sender.name} does not owe any balance.`;
    } else if (receiverBalance <= 0) {
      errors.toMemberId = `${receiver.name} is not owed any balance.`;
    } else if (amountCheck.amount > Math.abs(senderBalance)) {
      errors.amount = 'Amount exceeds what the sender owes.';
    } else if (amountCheck.amount > receiverBalance) {
      errors.amount = 'Amount exceeds what the receiver is owed.';
    }
  }

  if (amountCheck.valid && sender && receiver && trimmedDate) {
    const isDuplicate = existingSettlements.some(
      (s) =>
        s.fromMemberId === sender.id &&
        s.toMemberId === receiver.id &&
        s.amount === amountCheck.amount &&
        s.date === trimmedDate
    );
    if (isDuplicate) {
      errors.duplicate = 'An identical settlement has already been recorded.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: {
      fromMemberId,
      toMemberId,
      amount: amountCheck.amount,
      date: trimmedDate,
      notes: trimmedNotes,
    },
  };
}
