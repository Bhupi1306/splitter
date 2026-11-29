import { getCurrencyByCode } from '@/constants/currency';

/**
 * Formats an amount in minor units (cents) into a readable currency string.
 * @param {number} amountInCents
 * @param {string} currencyCode
 * @returns {string}
 */
export function formatCurrency(amountInCents, currencyCode = 'USD') {
  const currency = getCurrencyByCode(currencyCode);
  const absValue = Math.abs(amountInCents) / 100;
  const formatted = absValue.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = amountInCents < 0 ? '-' : '';
  return `${sign}${currency.symbol}${formatted}`;
}
