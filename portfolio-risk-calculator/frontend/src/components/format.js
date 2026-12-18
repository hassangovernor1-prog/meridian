// Display formatting only. No calculations.

const DASH = '—';

export const percent = (x, digits = 2) => (x == null ? DASH : `${(x * 100).toFixed(digits)}%`);
export const decimal = (x, digits = 2) => (x == null ? DASH : x.toFixed(digits));
export const scientific = (x, digits = 3) => (x == null ? DASH : x.toExponential(digits));

/** A fraction such as 0.333333 shown in a percent input as "33.3333". */
export const percentInput = (fraction) => String(Number((fraction * 100).toFixed(4)));
