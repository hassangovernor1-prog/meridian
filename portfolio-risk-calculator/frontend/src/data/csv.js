// Parses the local price CSV format (docs/DATA_SPECIFICATION.md section 6)
// into normalized asset series. An empty field is a missing observation and
// is left out of that asset's series; alignment then drops the date for all
// assets. Nothing is ever filled in.

import { DATE_PATTERN, DataError, TICKER_PATTERN } from './series.js';

const PRICE_PATTERN = /^\d+(\.\d+)?$/;
const FICTIONAL_MARKER = '# FICTIONAL TEST DATA';

export function parsePriceCsv(text, { source = 'csv' } = {}) {
  const lines = text.split(/\r?\n/);
  let isFictional = false;
  let sawContent = false;
  let tickers = null;
  let series = null;
  let previousDate = null;

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    if (line === '') return;
    if (line.startsWith('#')) {
      if (!sawContent && line.startsWith(FICTIONAL_MARKER)) isFictional = true;
      sawContent = true;
      return;
    }
    sawContent = true;
    const fields = line.split(',');

    if (tickers === null) {
      if (fields.length < 2 || fields[0] !== 'date') {
        throw new DataError(`Line ${lineNo}: the header must be "date" followed by ticker symbols.`);
      }
      tickers = fields.slice(1);
      tickers.forEach((t) => {
        if (!TICKER_PATTERN.test(t)) throw new DataError(`Line ${lineNo}: "${t.slice(0, 20)}" is not a valid ticker.`);
      });
      if (new Set(tickers).size !== tickers.length) {
        throw new DataError(`Line ${lineNo}: a ticker appears twice in the header.`);
      }
      series = tickers.map((ticker) => ({
        ticker,
        currency: 'USD',
        price_type: 'adjusted_close',
        source,
        is_fictional: false,
        retrieved_at: null,
        dates: [],
        adj_close: [],
      }));
      return;
    }

    if (fields.length !== tickers.length + 1) {
      throw new DataError(`Line ${lineNo}: expected ${tickers.length + 1} columns, found ${fields.length}.`);
    }
    const date = fields[0];
    if (!DATE_PATTERN.test(date)) {
      throw new DataError(`Line ${lineNo}: "${date.slice(0, 20)}" is not a YYYY-MM-DD date.`);
    }
    if (previousDate !== null && date <= previousDate) {
      throw new DataError(`Line ${lineNo}: date ${date} is not after ${previousDate}.`);
    }
    previousDate = date;

    fields.slice(1).forEach((field, i) => {
      if (field === '') return; // Missing observation
      const price = Number(field);
      if (!PRICE_PATTERN.test(field) || !(price > 0)) {
        throw new DataError(`Line ${lineNo}: the ${tickers[i]} price "${field.slice(0, 20)}" on ${date} is not a number greater than 0.`);
      }
      series[i].dates.push(date);
      series[i].adj_close.push(price);
    });
  });

  if (series === null) throw new DataError('The file has no header line.');
  for (const s of series) s.is_fictional = isFictional;
  return series;
}
