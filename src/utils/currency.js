export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)', locale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', label: 'US Dollar ($)', locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', label: 'Euro (€)', locale: 'en-IE' },
  GBP: { code: 'GBP', symbol: '£', label: 'British Pound (£)', locale: 'en-GB' },
};

export function getCurrencyMeta(code) {
  return CURRENCIES[code] || CURRENCIES.INR;
}

export function toMinorUnits(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return Number.NaN;
    return Math.round(value * 100);
  }
  if (typeof value !== 'string') return Number.NaN;
  const cleaned = value.trim().replace(/,/g, '');
  if (!cleaned || !/^-?\d+(\.\d{0,2})?$/.test(cleaned)) return Number.NaN;
  const negative = cleaned.startsWith('-');
  const abs = negative ? cleaned.slice(1) : cleaned;
  const [whole, frac = ''] = abs.split('.');
  const minor = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  return negative ? -minor : minor;
}

export function minorToInputString(minor) {
  if (!Number.isFinite(minor)) return '';
  const abs = Math.abs(Math.round(minor));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0')}`;
}

export function formatMoney(minor, currencyCode = 'INR') {
  const { locale, symbol } = getCurrencyMeta(currencyCode);
  const safeMinor = Number.isFinite(minor) ? Math.round(minor) : 0;
  const absMinor = Math.abs(safeMinor);
  const showDecimals = absMinor % 100 !== 0;
  const value = absMinor / 100;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(value);
  return `${safeMinor < 0 ? '-' : ''}${symbol}${formatted}`;
}

export function formatSignedMoney(minor, currencyCode = 'INR') {
  const safeMinor = Number.isFinite(minor) ? Math.round(minor) : 0;
  if (safeMinor === 0) return formatMoney(0, currencyCode);
  return `${safeMinor > 0 ? '+' : '-'}${formatMoney(Math.abs(safeMinor), currencyCode)}`;
}
