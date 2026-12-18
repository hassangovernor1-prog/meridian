// Normalized asset series (docs/DATA_SPECIFICATION.md section 3) and the
// checks every series must pass before it is used.

export const TICKER_PATTERN = /^[A-Z0-9.-]{1,10}$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A problem with input data. Its message is safe to show to the user. */
export class DataError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DataError';
  }
}

/** Throws a DataError naming the ticker and date if the series breaks a rule. */
export function validateSeries(series) {
  const { ticker, dates, adj_close: prices } = series ?? {};
  if (typeof ticker !== 'string' || !TICKER_PATTERN.test(ticker)) {
    throw new DataError(`"${String(ticker).slice(0, 20)}" is not a valid ticker.`);
  }
  if (series.currency && series.currency !== 'USD') {
    throw new DataError(`${ticker} is priced in ${series.currency}. Only USD is supported.`);
  }
  if (!Array.isArray(dates) || !Array.isArray(prices) || dates.length !== prices.length) {
    throw new DataError(`${ticker}: dates and prices must be lists of the same length.`);
  }
  for (let k = 0; k < dates.length; k++) {
    const date = dates[k];
    if (typeof date !== 'string' || !DATE_PATTERN.test(date)) {
      throw new DataError(`${ticker}: "${String(date).slice(0, 20)}" is not a YYYY-MM-DD date.`);
    }
    if (k > 0 && date <= dates[k - 1]) {
      throw new DataError(`${ticker}: date ${date} is out of order or repeated.`);
    }
    const price = prices[k];
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
      throw new DataError(`${ticker}: the price on ${date} is not a number greater than 0.`);
    }
  }
}
