// Aligns several asset series onto their common trading dates
// (docs/DATA_SPECIFICATION.md section 4). This module only selects and
// arranges observed prices. It never fills, interpolates or calculates.

import { DataError, validateSeries } from './series.js';

export const PERIOD_YEARS = [1, 2, 3, 5];
export const DEFAULT_YEARS = 2;
export const MIN_PRICES = 3;
export const MIN_RELIABLE_RETURNS = 60;

// A requested start that falls on a weekend or holiday shouldn't trigger a
// "shorter history" warning, so allow this many days of slack.
const START_SLACK_DAYS = 7;

/** '2026-12-17' minus 2 years -> '2024-12-17'. Feb 29 rolls to Mar 1. */
export function subtractYears(isoDate, years) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y - years, m - 1, d)).toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  return (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;
}

/**
 * @param {object[]} seriesList  Normalized series, one per asset, in the order to use
 * @param {{years: number|null}} options  Lookback in calendar years, or null for all data
 * @returns {{tickers: string[], dates: string[], prices: number[][], report: object}}
 */
export function alignSeries(seriesList, { years = DEFAULT_YEARS } = {}) {
  if (!Array.isArray(seriesList) || seriesList.length === 0) {
    throw new DataError('Select at least one stock.');
  }
  seriesList.forEach(validateSeries);
  for (const s of seriesList) {
    if (s.dates.length === 0) throw new DataError(`${s.ticker} has no prices.`);
  }
  const tickers = seriesList.map((s) => s.ticker);
  if (new Set(tickers).size !== tickers.length) throw new DataError('Each stock can only appear once.');

  // End: the latest date every asset has. Start: end minus the lookback,
  // but no earlier than the newest asset's first date.
  const end = seriesList.map((s) => s.dates.at(-1)).sort()[0];
  const requestedStart = years === null ? null : subtractYears(end, years);
  const latestFirstDate = seriesList.map((s) => s.dates[0]).sort().at(-1);
  const startBound = requestedStart !== null && requestedStart > latestFirstDate ? requestedStart : latestFirstDate;

  const lookups = seriesList.map((s) => new Map(s.dates.map((date, k) => [date, s.adj_close[k]])));
  const windowDates = new Set();
  for (const s of seriesList) {
    for (const date of s.dates) if (date >= startBound && date <= end) windowDates.add(date);
  }
  const sorted = [...windowDates].sort();
  const dates = sorted.filter((date) => lookups.every((m) => m.has(date)));
  const droppedDates = sorted.length - dates.length;

  if (dates.length < MIN_PRICES) {
    throw new DataError(
      `Only ${dates.length} trading date(s) have a price for every selected stock. At least ${MIN_PRICES} are needed.`,
    );
  }

  const warnings = [];
  if (dates.length - 1 < MIN_RELIABLE_RETURNS) {
    warnings.push(`Only ${dates.length - 1} daily returns are available, so these estimates are unreliable.`);
  }
  if (requestedStart !== null && daysBetween(requestedStart, dates[0]) > START_SLACK_DAYS) {
    warnings.push(`Price history starts on ${dates[0]}, later than the requested start of ${requestedStart}.`);
  }
  if (droppedDates > 0) {
    warnings.push(`${droppedDates} date(s) were left out because at least one stock had no price on them.`);
  }

  return {
    tickers,
    dates,
    prices: lookups.map((m) => dates.map((date) => m.get(date))),
    report: {
      requestedYears: years,
      requestedStart,
      effectiveStart: dates[0],
      effectiveEnd: dates.at(-1),
      nPrices: dates.length,
      droppedDates,
      isFictional: seriesList.some((s) => s.is_fictional),
      sources: seriesList.map((s) => ({ ticker: s.ticker, source: s.source, retrievedAt: s.retrieved_at })),
      warnings,
    },
  };
}
