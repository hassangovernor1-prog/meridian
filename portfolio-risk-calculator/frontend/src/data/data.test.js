// Tests for CSV parsing, series validation and date alignment.
// Run with: npm test (from frontend/)

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { alignSeries, subtractYears } from './align.js';
import { parsePriceCsv } from './csv.js';
import { DataError } from './series.js';

const SAMPLE = readFileSync(new URL('../../../data/sample/fictional_prices.csv', import.meta.url), 'utf8');

const series = (ticker, dates, prices, extra = {}) => ({
  ticker,
  currency: 'USD',
  price_type: 'adjusted_close',
  source: 'test',
  is_fictional: true,
  retrieved_at: null,
  dates,
  adj_close: prices,
  ...extra,
});

test('sample CSV parses into three labeled fictional series', () => {
  const parsed = parsePriceCsv(SAMPLE, { source: 'sample' });
  assert.deepEqual(parsed.map((s) => s.ticker), ['AAPL', 'NVDA', 'MSFT']);
  for (const s of parsed) {
    assert.equal(s.dates.length, 11);
    assert.equal(s.is_fictional, true);
    assert.equal(s.source, 'sample');
  }
  assert.equal(parsed[0].adj_close[0], 100);
  assert.equal(parsed[2].adj_close.at(-1), 204);
});

test('CSV: an empty field is a missing price, not zero', () => {
  const csv = 'date,A,B\r\n2025-01-01,10,20\r\n2025-01-02,,21\r\n2025-01-03,11,22\r\n';
  const [a, b] = parsePriceCsv(csv);
  assert.deepEqual(a.dates, ['2025-01-01', '2025-01-03']);
  assert.deepEqual(b.dates, ['2025-01-01', '2025-01-02', '2025-01-03']);
  assert.equal(a.is_fictional, false);
});

test('CSV: bad prices, dates and headers are rejected with the line number', () => {
  assert.throws(() => parsePriceCsv('date,A\n2025-01-01,abc\n'), /Line 2: the A price "abc"/);
  assert.throws(() => parsePriceCsv('date,A\n2025-01-01,0\n'), /greater than 0/);
  assert.throws(() => parsePriceCsv('date,A\n2025-01-01,-5\n'), DataError);
  assert.throws(() => parsePriceCsv('date,A\n2025-01-01,1,000\n'), /expected 2 columns/);
  assert.throws(() => parsePriceCsv('date,A\n2025-01-02,10\n2025-01-01,11\n'), /not after/);
  assert.throws(() => parsePriceCsv('date,A\n2025-01-01,10\n2025-01-01,11\n'), /not after/);
  assert.throws(() => parsePriceCsv('date,A\n01/02/2025,10\n'), /YYYY-MM-DD/);
  assert.throws(() => parsePriceCsv('day,A\n'), /header/);
  assert.throws(() => parsePriceCsv('date,aapl\n'), /not a valid ticker/);
  assert.throws(() => parsePriceCsv('date,A,A\n'), /appears twice/);
});

test('alignment keeps only dates every asset has and counts the rest', () => {
  const a = series('A', ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-06', '2025-01-07'], [10, 11, 12, 13, 14]);
  const b = series('B', ['2025-01-01', '2025-01-03', '2025-01-06', '2025-01-07'], [20, 21, 22, 23]);
  const aligned = alignSeries([a, b], { years: null });
  assert.deepEqual(aligned.dates, ['2025-01-01', '2025-01-03', '2025-01-06', '2025-01-07']);
  assert.deepEqual(aligned.prices, [[10, 12, 13, 14], [20, 21, 22, 23]]);
  assert.equal(aligned.report.droppedDates, 1);
  assert.ok(aligned.report.warnings.some((w) => w.includes('1 date(s) were left out')));
});

test('alignment ends on the latest date every asset has', () => {
  const a = series('A', ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-06'], [10, 11, 12, 13]);
  const b = series('B', ['2025-01-01', '2025-01-02', '2025-01-03'], [20, 21, 22]);
  const aligned = alignSeries([a, b], { years: null });
  assert.equal(aligned.report.effectiveEnd, '2025-01-03');
  assert.equal(aligned.report.droppedDates, 0);
});

test('alignment applies the lookback window and warns about short history', () => {
  const dates = ['2022-06-01', '2023-06-01', '2024-01-02', '2024-06-03', '2024-12-02', '2025-06-02'];
  const a = series('A', dates, [1, 2, 3, 4, 5, 6]);
  const aligned = alignSeries([a], { years: 1 });
  assert.equal(aligned.report.requestedStart, '2024-06-02');
  assert.deepEqual(aligned.dates, ['2024-06-03', '2024-12-02', '2025-06-02']);
  assert.ok(!aligned.report.warnings.some((w) => w.includes('later than the requested start')));
});

test('alignment starts at the newest listing when it is after the requested start', () => {
  const a = series('A', ['2024-01-02', '2024-06-03', '2025-01-02', '2025-03-03', '2025-06-02'], [1, 2, 3, 4, 5]);
  const b = series('B', ['2025-01-02', '2025-03-03', '2025-06-02'], [7, 8, 9]);
  const aligned = alignSeries([a, b], { years: 2 });
  assert.equal(aligned.report.effectiveStart, '2025-01-02');
  assert.equal(aligned.report.droppedDates, 0);
  assert.ok(aligned.report.warnings.some((w) => w.includes('later than the requested start')));
});

test('alignment rejects too few dates and invalid series', () => {
  const a = series('A', ['2025-01-01', '2025-01-02'], [10, 11]);
  assert.throws(() => alignSeries([a], { years: null }), /At least 3 are needed/);
  assert.throws(() => alignSeries([], { years: null }), /at least one stock/);
  const bad = series('A', ['2025-01-01', '2025-01-02', '2025-01-03'], [10, NaN, 12]);
  assert.throws(() => alignSeries([bad], { years: null }), /A: the price on 2025-01-02/);
  const dup = series('A', ['2025-01-01', '2025-01-01', '2025-01-03'], [10, 11, 12]);
  assert.throws(() => alignSeries([dup], { years: null }), /out of order or repeated/);
  const eur = series('A', ['2025-01-01', '2025-01-02', '2025-01-03'], [10, 11, 12], { currency: 'EUR' });
  assert.throws(() => alignSeries([eur], { years: null }), /Only USD/);
});

test('subtractYears handles leap days', () => {
  assert.equal(subtractYears('2026-12-17', 2), '2024-12-17');
  assert.equal(subtractYears('2024-02-29', 1), '2023-03-01');
});
