// Display formatting only. No calculations.

export const DASH = '—';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usdCompact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

export const percent = (x, digits = 2) => (x == null ? DASH : `${(x * 100).toFixed(digits)}%`);
export const decimal = (x, digits = 2) => (x == null ? DASH : x.toFixed(digits));
export const scientific = (x, digits = 3) => (x == null ? DASH : x.toExponential(digits));

/** A fraction such as 0.333333 shown in a percent input as "33.3333". */
export const percentInput = (fraction) => String(Number((fraction * 100).toFixed(4)));

export const money = (x) => (x == null ? DASH : usd.format(Math.abs(x) < 0.005 ? 0 : x));
export const compactMoney = (x) => (x == null ? DASH : usdCompact.format(x));

/** +$1,234.00 / -$56.10, with a real minus sign. */
export function signedMoney(x) {
  if (x == null) return DASH;
  if (Math.abs(x) < 0.005) return usd.format(0);
  return `${x > 0 ? '+' : '−'}${usd.format(Math.abs(x))}`;
}

export function signedPercent(x, digits = 2) {
  if (x == null) return DASH;
  const value = (x * 100).toFixed(digits);
  if (Number(value) === 0) return `${(0).toFixed(digits)}%`;
  return `${x > 0 ? '+' : '−'}${Math.abs(Number(value)).toFixed(digits)}%`;
}

export const shares = (x) => (x == null ? DASH : Number(x.toFixed(6)).toLocaleString('en-US', { maximumFractionDigits: 6 }));

/** '2025-01-07' -> 'Jan 7, 2025'. */
export const isoDate = (iso) => (iso ? dateFormat.format(new Date(`${iso}T00:00:00Z`)) : DASH);

/** Tailwind text color for a gain, a loss, or neither. */
export const tone = (x) => (x == null || Math.abs(x) < 1e-9 ? 'text-ink' : x > 0 ? 'text-gain' : 'text-loss');