// Tests for saved-data validation, state changes and device storage.
// Run with: npm test (from frontend/)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildLedger } from '../portfolio/ledger.js';
import { valuePortfolio } from '../portfolio/valuation.js';
import { STORAGE_KEY, UNREADABLE_KEY, createDeviceStore } from '../storage/deviceStore.js';
import * as actions from './actions.js';
import { emptyState, exportState, importState, parseState } from './schema.js';

const NOW = new Date('2026-12-18T12:00:00');

function withPortfolio() {
  const { state, id } = actions.createPortfolio(emptyState(), '  Long   term ', NOW);
  return { state, id };
}

test('creating a portfolio makes it active and cleans the name', () => {
  const { state, id } = withPortfolio();
  assert.equal(state.activePortfolioId, id);
  assert.equal(state.portfolios[0].name, 'Long term');
  assert.throws(() => actions.createPortfolio(state, '   ', NOW), /Enter a portfolio name/);
});

test('transactions are checked against history before they are saved', () => {
  let { state, id } = withPortfolio();
  state = actions.addTransaction(state, id, { type: 'DEPOSIT', date: '2025-01-02', amount: 1_000 }, { now: NOW });
  state = actions.addTransaction(state, id, { type: 'BUY', date: '2025-01-03', ticker: 'aapl', shares: 2, price: 100, fee: 0 }, { now: NOW });
  assert.equal(state.portfolios[0].transactions.length, 2);
  assert.equal(state.portfolios[0].transactions[1].ticker, 'AAPL');
  const before = state;
  assert.throws(
    () => actions.addTransaction(state, id, { type: 'SELL', date: '2025-01-04', ticker: 'AAPL', shares: 3, price: 100 }, { now: NOW }),
    /only 2 were held/,
  );
  assert.equal(before.portfolios[0].transactions.length, 2, 'state is unchanged after a rejected transaction');
});

test('a buy can record the exact deposit it needs, when the user asks', () => {
  let { state, id } = withPortfolio();
  state = actions.addTransaction(state, id, { type: 'DEPOSIT', date: '2025-01-02', amount: 100 }, { now: NOW });
  const buy = { type: 'BUY', date: '2025-01-03', ticker: 'MSFT', shares: 3, price: 99.999, fee: 1 };
  assert.throws(() => actions.addTransaction(state, id, buy, { now: NOW }), /Record a deposit first/);
  state = actions.addTransaction(state, id, buy, { fundWithDeposit: true, now: NOW });
  const [, deposit, recorded] = state.portfolios[0].transactions;
  // Cost 3 x 99.999 + 1 = 300.997; 100 available; shortfall rounds up to 201.00.
  assert.equal(deposit.type, 'DEPOSIT');
  assert.equal(deposit.amount, 201);
  assert.equal(deposit.date, '2025-01-03');
  assert.ok(deposit.seq < recorded.seq);
  const ledger = buildLedger(state.portfolios[0].transactions);
  assert.ok(Math.abs(ledger.cash - 0.003) < 1e-9);
});

test('deleting a transaction that later ones depend on is refused', () => {
  let { state, id } = withPortfolio();
  state = actions.addTransaction(state, id, { type: 'DEPOSIT', date: '2025-01-02', amount: 500 }, { now: NOW });
  state = actions.addTransaction(state, id, { type: 'BUY', date: '2025-01-03', ticker: 'A', shares: 1, price: 400 }, { now: NOW });
  const depositId = state.portfolios[0].transactions[0].id;
  assert.throws(() => actions.deleteTransaction(state, id, depositId), /Can’t delete it/);
  const buyId = state.portfolios[0].transactions[1].id;
  assert.equal(actions.deleteTransaction(state, id, buyId).portfolios[0].transactions.length, 1);
});

test('targets, manual prices and the watchlist are validated', () => {
  let { state, id } = withPortfolio();
  state = actions.setTargets(state, id, { AAPL: 60, MSFT: 30, NVDA: 0 });
  assert.deepEqual(state.portfolios[0].targets, { AAPL: 60, MSFT: 30 });
  assert.throws(() => actions.setTargets(state, id, { AAPL: 70, MSFT: 40 }), /add up to 110%/);
  assert.throws(() => actions.setTargets(state, id, { AAPL: -1 }), /between 0% and 100%/);

  state = actions.setManualPrice(state, id, 'aapl', { price: 210.5, asOf: '2026-12-17' }, NOW);
  assert.equal(state.portfolios[0].priceMarks.AAPL.source, 'manual');
  assert.throws(() => actions.setManualPrice(state, id, 'AAPL', { price: 0, asOf: '2026-12-17' }, NOW), /greater than 0/);
  assert.throws(() => actions.setManualPrice(state, id, 'AAPL', { price: 1, asOf: '2027-01-01' }, NOW), /future/);
  state = actions.clearPrice(state, id, 'AAPL');
  assert.equal('AAPL' in state.portfolios[0].priceMarks, false);

  state = actions.addToWatchlist(state, ' spy ', NOW);
  assert.equal(state.watchlist[0].ticker, 'SPY');
  assert.throws(() => actions.addToWatchlist(state, 'SPY', NOW), /already/);
  assert.equal(actions.removeFromWatchlist(state, 'SPY').watchlist.length, 0);
});

test('deleting the active portfolio picks another one', () => {
  let { state, id } = withPortfolio();
  const second = actions.createPortfolio(state, 'Second', NOW);
  state = actions.setActivePortfolio(second.state, id);
  state = actions.deletePortfolio(state, id);
  assert.equal(state.activePortfolioId, second.id);
  assert.equal(actions.deletePortfolio(state, second.id).activePortfolioId, null);
});

test('the demo portfolio is valid, labeled, and uses fictional tickers', () => {
  const { state } = actions.addDemoPortfolio(emptyState(), NOW);
  const demo = state.portfolios[0];
  assert.equal(demo.isDemo, true);
  assert.match(demo.name, /fictional/);
  for (const t of demo.transactions) if (t.ticker) assert.match(t.ticker, /^DEMO-/);
  for (const mark of Object.values(demo.priceMarks)) assert.equal(mark.source, 'demo');
  const v = valuePortfolio(buildLedger(demo.transactions), demo.priceMarks);
  assert.equal(v.complete, true);
  assert.ok(Math.abs(v.cash - 27_757.49) < 1e-6, `demo cash ${v.cash}`);
  parseState(JSON.parse(JSON.stringify(state)));
});

test('export and import round-trip, and bad files are rejected', () => {
  const { state } = actions.addDemoPortfolio(emptyState(), NOW);
  const text = exportState(state, NOW);
  assert.deepEqual(importState(text), state);
  assert.throws(() => importState('not json'), /not valid JSON/);
  assert.throws(() => importState('{"app":"other"}'), /not a Meridian backup/);

  const tampered = JSON.parse(text);
  tampered.portfolios[0].transactions[0].amount = 1; // Breaks later buys
  assert.throws(() => importState(JSON.stringify(tampered)), /Record a deposit first/);
  const badVersion = { ...JSON.parse(text), schemaVersion: 99 };
  assert.throws(() => importState(JSON.stringify(badVersion)), /Unsupported data version/);
});

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  };
}

test('device store saves, loads and keeps unreadable data instead of deleting it', async () => {
  const storage = fakeStorage();
  const store = createDeviceStore(storage, null);
  assert.deepEqual((await store.load()).state, emptyState());

  const { state } = actions.createPortfolio(emptyState(), 'Saved', NOW);
  await store.save(null, state);
  assert.deepEqual((await store.load()).state, state);

  storage.setItem(STORAGE_KEY, '{broken');
  const result = await store.load();
  assert.deepEqual(result.state, emptyState());
  assert.match(result.notice, /couldn’t be read/);
  assert.equal(storage.getItem(UNREADABLE_KEY), '{broken');
});