/**
 * Export utility for Splitter group data.
 * Generates CSV strings for group expenses, settlements, and member data.
 * Uses integer minor units throughout (no floating-point).
 *
 * Constraints:
 * - Does not modify stored amounts; only formats for export.
 * - Handles multi-payer expenses and unequal splits.
 * - Graceful empty-state handling.
 * - No cloud dependencies; output is local CSV string.
 */

import { formatCurrency } from '@/utils/formatCurrency';
import { calculateGroupLedger } from '@/utils/balanceEngine';

/**
 * CSV header rows for the export.
 */
const GROUP_HEADER = [
  'Splitter Group Export',
  '',
  `Group: ${new Date().toLocaleDateString()}`,
  '',
].join(',');

/**
 * Escape a CSV field (handle commas, quotes, newlines).
 */
function escapeField(value) {
  if (value === null || value === undefined || value === '') return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Format a member row for CSV.
 */
function formatMemberRow(member) {
  const balance = member.balance !== undefined ? formatCurrency(member.balance) : '';
  return [
    escapeField(member.id),
    escapeField(member.name),
    escapeField(member.isCurrentUser ? 'Current User' : (member.role || '')),
    escapeField(balance),
  ].join(',');
}

/**
 * Format an expense row for CSV.
 * Supports single-payer (paidByMemberId) and multi-payer (payments) formats.
 */
function formatExpenseRow(expense, memberNameById) {
  const payerName = memberNameById[expense.paidByMemberId] || 'Unknown';
  const splitType = expense.splitType || 'equal';

  // Build splits description
  let splitsDesc;
  if (expense.splits && expense.splits.length > 0) {
    splitsDesc = expense.splits
      .map(
        (s) => `${memberNameById[s.memberId] || 'Unknown'}: ${formatCurrency(
          s.amount
        )}`
      )
      .join('; ');
  } else {
    splitsDesc = '';
  }

  // Build payments description (multi-payer)
  let paymentsDesc;
  if (expense.payments && expense.payments.length > 0) {
    paymentsDesc = expense.payments
      .map(
        (p) =>
          `${memberNameById[p.memberId] || 'Unknown'}: ${formatCurrency(
            p.amount
          )}`
      )
      .join('; ');
  } else {
    paymentsDesc = `${formatCurrency(expense.amount)} paid by ${payerName}`;
  }

  const title = escapeField(expense.title || '');
  const amount = formatCurrency(expense.amount);
  const date = expense.date ? escapeField(expense.date) : '';

  return [
    title,
    amount,
    payerName,
    splitType,
    splitsDesc,
    paymentsDesc,
    date,
  ].join(',');
}

/**
 * Format a settlement row for CSV.
 */
function formatSettlementRow(settlement, memberNameById) {
  const fromName = memberNameById[settlement.fromMemberId] || 'Unknown';
  const toName = memberNameById[settlement.toMemberId] || 'Unknown';
  const amount = formatCurrency(settlement.amount);
  const date = settlement.date ? escapeField(settlement.date) : '';

  return [
    escapeField(fromName),
    escapeField(toName),
    amount,
    escapeField(settlement.notes || ''),
    date,
  ].join(',');
}

/**
 * Get all member names indexed by ID from a group.
 */
function getMemberNameMap(group) {
  const map = {};
  if (group.members) {
    for (const m of group.members) {
      map[m.id] = m.name;
    }
  }
  return map;
}

/**
 * Export a single group's complete data as CSV text.
 *
 * @param {object} group - Group object from useGroupsStore state
 * @returns {string} CSV-formatted text containing group, members, expenses, and settlements
 */
export function exportGroupToCSV(group) {
  // Guard: if no group or no data, return informative string
  if (!group) {
    return 'Splitter Group Export\nNo group selected.';
  }

  const memberNameMap = getMemberNameMap(group);
  const lines = [];

  // ── Group header ──────────────────────────────────────────────
  lines.push(GROUP_HEADER);

  // ── Members section ───────────────────────────────────────────
  lines.push('');
  lines.push('MEMBERS');
  lines.push('ID,Name,Role,Balance');
  if (group.members && group.members.length > 0) {
    for (const member of group.members) {
      lines.push(formatMemberRow(member));
    }
  } else {
    lines.push('No members');
  }

  // ── Expenses section ──────────────────────────────────────────
  lines.push('');
  lines.push('EXPENSES');
  lines.push('Title,Amount,Payer,Split Type,Splits,Payer Summary,Date');
  if (group.expenses && group.expenses.length > 0) {
    for (const expense of group.expenses) {
      // Skip soft-deleted expenses
      if (expense.deleted_at) continue;
      lines.push(formatExpenseRow(expense, memberNameMap));
    }
  } else {
    lines.push('No expenses');
  }

  // ── Settlements section ───────────────────────────────────────
  lines.push('');
  lines.push('SETTLEMENTS');
  lines.push('From,To,Amount,Notes,Date');
  if (group.settlements && group.settlements.length > 0) {
    for (const settlement of group.settlements) {
      // Skip soft-deleted settlements
      if (settlement.deleted_at) continue;
      lines.push(formatSettlementRow(settlement, memberNameMap));
    }
  } else {
    lines.push('No settlements');
  }

  // ── Footer ────────────────────────────────────────────────────
  lines.push('');
  lines.push(
    `Total Expenses: ${formatCurrency(
      group.expenses?.reduce((sum, e) => sum + e.amount, 0) || 0
    )}`
  );
  const currentUserBalance = group.members
    ? group.members
        .filter((m) => m.isCurrentUser)
        .reduce((sum, m) => sum + m.balance, 0)
    : 0;
  lines.push(`Net Balance: ${formatCurrency(currentUserBalance)}`);

  return lines.join('\n');
}

/**
 * Download the CSV string as a file using the native sharing interface.
 *
 * @param {string} csvText - The CSV text to share/download
 * @param {object} options - Optional configuration
 * @param {string} options.groupName - Name of the group (for filename)
 * @returns {Promise<boolean>} - True if sharing was initiated
 */
export async function shareGroupCSV(csvText, options = {}) {
  const { groupName = 'Splitter-Export' } = options;

  // Sanitize filename
  const safeGroupName = groupName
    .replace(/[^a-zA-Z0-9]/g, '_')
    .replace(/_+/g, '_');
  const filename = `${safeGroupName}-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

// Try expo-sharing first (if available and configured)
  try {
    // We use Linking.openURL as a simple download/share mechanism
    // The CSV will be passed as the body of a mailto or note
    const encodedText = encodeURIComponent(csvText);
    const url = `data:text/csv;charset=utf-8,${encodedText}`;

    // Use Linking to open the URL (this will trigger download on most platforms)
    const { default: linking } = await import('expo-linking');
    const canOpen = await linking.canOpenURL(url);

    if (canOpen) {
      await linking.openURL(url);
      return true;
    }
  } catch (shareErr) {
    console.warn('[exportUtils] Sharing via Linking failed:', shareErr);
  }

// Fallback: alert with CSV content (works on all platforms)
  if (typeof window !== 'undefined') {
    // In Expo Go, we can't easily trigger a download without Linking,
    // so we provide the content for the user to copy/share manually.
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const blobUrl = URL.createObjectURL(blob);

    // Try to share using expo-sharing if available
    try {
      const { share } = await import('expo-sharing');
      await share(blob, {
        title: `${options.groupName || 'Splitter'} Export`,
        mimeType: 'text/csv',
      });
      URL.revokeObjectURL(blobUrl);
      return true;
    } catch (e) {
      // expo-sharing not available or failed
      console.warn('[exportUtils] expo-sharing not available:', e);
    }

    // Fallback: show the CSV in an alert so the user can copy it
    // In a real app, this would be replaced with a proper share UI
    window.alert('CSV Export Ready:\n' + csvText.substring(0, 500) + '...');
    URL.revokeObjectURL(blobUrl);
    return false;
  }

  return false;
}

/**
 * Main export function called from UI components.
 * Exports current group state from the groupsStore and shares it.
 *
 * @param {function} getState - useGroupsStore.getState() function
 * @param {function} setState - useGroupsStore.setState (optional, for resetting after export)
 * @param {object} options - Additional options
 * @returns {Promise<boolean>} True if export/share was initiated
 */
export async function exportCurrentGroup(getState, options = {}) {
  const state = getState ? getState() : null;
  const group = state ? state.groups.find((g) => !g.deleted_at) : null;

  if (!group) {
    console.warn('[exportUtils] No active group to export.');
    return false;
  }

  const csvText = exportGroupToCSV(group);
  return shareGroupCSV(csvText, {
    groupName: group.name,
  });
}