// Tests for api/history.js with a fake provider. No network access or real
// API key is used. Run with: node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createHistoryHandler, normalizeTwelveData, providerStartDate } from '../api/history.js';

const KEY = 'test-key-123';
// 2026-12-18 15:00 UTC is 10:00 in New York, during trading hours.
const NOW = new Date('2026-12-18T15:00:00Z');

function providerBody(ticker, values) {
  return {
    meta: { symbol: ticker, interval: '1day', currency: 'USD', exchange_timezone: 'America/New_York' },
    values,
    status: 'ok',
  };
}

const VALUES = [
  { datetime: '2026-12-18', close: '338.08' }, // Today: still trading, must be dropped
  { datetime: '2026-12-16', close: '326.57001' },
  { datetime: '2026-12-17', close: '328.73001' },
];

function setup({ env = { MARKET_DATA_API_KEY: KEY }, respond } = {}) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(new URL(url));
    const symbol = new URL(url).searchParams.get('symbol');
    const { status = 200, body } = respond ? respond(symbol) : { body: providerBody(symbol, VALUES) };
    return new Response(JSON.stringify(body), { status });
  };
  const handler = createHistoryHandler({ env, fetchImpl, now: () => NOW });
  const get = (query, ip = '203.0.113.7') =>
    handler(new Request(`https://example.test/api/history?${query}`, { headers: { 'x-forwarded-for': ip } }));
  return { calls, get };
}

test('returns normalized, ascending series without the current day', async () => {
  const { calls, get } = setup();
  const response = await get('tickers=AAPL,MSFT&years=2');
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.series.length, 2);
  const [aapl] = body.series;
  assert.equal(aapl.ticker, 'AAPL');
  assert.equal(aapl.price_type, 'adjusted_close');
  assert.equal(aapl.source, 'twelvedata');
  assert.equal(aapl.is_fictional, false);
  assert.deepEqual(aapl.dates, ['2026-12-16', '2026-12-17']);
  assert.deepEqual(aapl.adj_close, [326.57001, 328.73001]);
  assert.match(body.attribution, /Twelve Data/);
  assert.match(response.headers.get('cache-control'), /s-maxage=86400/);

  const [first] = calls;
  assert.equal(first.searchParams.get('adjust'), 'all');
  assert.equal(first.searchParams.get('interval'), '1day');
  assert.equal(first.searchParams.get('apikey'), KEY);
  assert.equal(first.searchParams.get('start_date'), providerStartDate(NOW, 2));
});

test('never sends the API key back to the browser', async () => {
  const { get } = setup({
    respond: () => ({ status: 401, body: { code: 401, message: `bad key ${KEY}`, status: 'error' } }),
  });
  const response = await get('tickers=AAPL');
  const text = await response.text();
  assert.equal(response.status, 502);
  assert.ok(!text.includes(KEY));
});

test('caches each ticker for the day', async () => {
  const { calls, get } = setup();
  await get('tickers=AAPL,NVDA');
  await get('tickers=NVDA,AAPL');
  assert.equal(calls.length, 2);
});

test('rejects unsupported tickers, bad periods and bad methods before calling the provider', async () => {
  const { calls, get } = setup();
  assert.equal((await get('tickers=TSLA')).status, 400);
  assert.equal((await get('tickers=AAPL&years=4')).status, 400);
  assert.equal((await get('tickers=')).status, 400);
  assert.equal((await get('tickers=AAPL,AAPL')).status, 400);
  assert.equal((await get('tickers=<script>')).status, 400);
  const post = await createHistoryHandler({ env: {}, now: () => NOW })(
    new Request('https://example.test/api/history?tickers=AAPL', { method: 'POST' }),
  );
  assert.equal(post.status, 405);
  assert.equal(calls.length, 0);
});

test('ALLOWED_TICKERS widens the supported list', async () => {
  const { get } = setup({ env: { MARKET_DATA_API_KEY: KEY, ALLOWED_TICKERS: 'AAPL, tsla' } });
  assert.equal((await get('tickers=TSLA')).status, 200);
  assert.equal((await get('tickers=MSFT')).status, 400);
});

test('reports a missing API key as not configured', async () => {
  const { calls, get } = setup({ env: {} });
  const response = await get('tickers=AAPL');
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /isn’t set up/);
  assert.equal(calls.length, 0);
});

test('passes on provider rate limits and rejects bad provider data', async () => {
  const limited = setup({ respond: () => ({ status: 200, body: { code: 429, status: 'error' } }) });
  assert.equal((await limited.get('tickers=AAPL')).status, 429);

  const badPrice = setup({ respond: (s) => ({ body: providerBody(s, [{ datetime: '2026-12-16', close: '0' }]) }) });
  const response = await badPrice.get('tickers=AAPL');
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /invalid price for AAPL on 2026-12-16/);

  const unknown = setup({ respond: () => ({ status: 200, body: { code: 404, status: 'error' } }) });
  assert.equal((await unknown.get('tickers=AAPL')).status, 404);
});

test('rate limits a single visitor', async () => {
  const { get } = setup();
  let last;
  for (let k = 0; k < 31; k++) last = await get('tickers=AAPL', '198.51.100.1');
  assert.equal(last.status, 429);
  assert.equal((await get('tickers=AAPL', '198.51.100.2')).status, 200);
});

test('drops today using the exchange time zone, not UTC', () => {
  // 02:00 UTC on Dec 18 is still Dec 17 in New York, so Dec 17 is "today" there.
  const lateEvening = new Date('2026-12-18T02:00:00Z');
  const series = normalizeTwelveData(providerBody('AAPL', VALUES), 'AAPL', lateEvening);
  assert.deepEqual(series.dates, ['2026-12-16']);
});
