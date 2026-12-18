// Where price series come from: the bundled fictional sample file, or the
// server's /api/history endpoint. Neither path does any calculation.

import sampleCsv from '../../../data/sample/fictional_prices.csv?raw';

import { parsePriceCsv } from './csv.js';
import { DataError } from './series.js';

export const SUPPORTED_TICKERS = ['AAPL', 'NVDA', 'MSFT'];

/** Fictional sample series for the given tickers, in that order. */
export function loadSampleSeries(tickers) {
  const all = parsePriceCsv(sampleCsv, { source: 'sample' });
  return tickers.map((ticker) => {
    const found = all.find((s) => s.ticker === ticker);
    if (!found) throw new DataError(`The sample file has no ${ticker} column.`);
    return found;
  });
}

/** Live series from the server, which holds the provider API key. */
export async function fetchLiveSeries(tickers, years) {
  const params = new URLSearchParams({ tickers: tickers.join(','), years: String(years) });
  let response;
  try {
    response = await fetch(`/api/history?${params}`);
  } catch {
    throw new DataError('Could not reach the data server. Check your connection and try again.');
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    // Handled below
  }
  if (!response.ok) {
    throw new DataError(body?.error ?? `The data server returned an error (HTTP ${response.status}).`);
  }
  if (!Array.isArray(body?.series)) throw new DataError('The data server sent an unexpected response.');
  return tickers.map((ticker) => {
    const found = body.series.find((s) => s.ticker === ticker);
    if (!found) throw new DataError(`The data server sent no prices for ${ticker}.`);
    return found;
  });
}
