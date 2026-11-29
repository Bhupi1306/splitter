import { getCurrencyByCode } from '@/constants/currency';

/**
 * Formats an amount in minor units (paise/cents) into a readable currency string.
 * @param {number} amountInMinorUnits
 * @param {string} currencyCode
 * @returns {string}
 */
export function formatCurrency(amountInMinorUnits, currencyCode = 'INR') {
  const currency = getCurrencyByCode(currencyCode);
  const absValue = Math.abs(amountInMinorUnits) / 100;
  const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
  const formatted = absValue.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = amountInMinorUnits < 0 ? '-' : '';
  return `${sign}${currency.symbol}${formatted}`;
}
