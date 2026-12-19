// Tests for FIFO accounting and valuation. Expected values are worked out by
// hand in the comments. Run with: npm test (from frontend/)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LedgerError, buildLedger, checkTransactions, isValidIsoDate, normalizeTransaction } from './ledger.js';
import { allocationInputs, valuePortfolio } from './valuation.js';

let seq = 0;
const tx = (type, date, fields = {}) => ({ id: `t${++seq}`, seq, type, date, note: '', fee: 0, ...fields });
const close = (actual, expected, label) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual} vs ${expected}`);

// Deposit 10,000. Buy 10 @ 100 with a $1 fee (cost 1,001, so 100.10 a share),
// then 10 @ 120. Sell 15 @ 130 with a $2 fee.
// FIFO removes 10 x 100.10 = 1,001 and 5 x 120 = 600, so 1,601 of cost.
// Proceeds = 15 x 130 - 2 = 1,948, so realized P/L = 347.
// Left: 5 shares costing 600 (120 each). Cash = 10,000 - 1,001 - 1,200 + 1,948 = 9,747.
const BASE = () => [
  tx('DEPOSIT', '2025-01-02', { amount: 10_000 }),
  tx('BUY', '2025-01-03', { ticker: 'XYZ', shares: 10, price: 100, fee: 1 }),
  tx('BUY', '2025-02-03', { ticker: 'XYZ', shares: 10, price: 120 }),
  tx('SELL', '2025-03-03', { ticker: 'XYZ', shares: 15, price: 130, fee: 2 }),
];

test('FIFO cost basis and realized P/L', () => {
  const ledger = buildLedger(BASE());
  close(ledger.cash, 9_747, 'cash');
  close(ledger.realizedPnL, 347, 'realized');
  close(ledger.fees, 3, 'fees');
  close(ledger.netContributions, 10_000, 'net contributions');
  const [xyz] = ledger.positions;
  close(xyz.shares, 5, 'shares');
  close(xyz.costBasis, 600, 'cost basis');
  close(xyz.averageCost, 120, 'average cost');
  assert.equal(xyz.lots.length, 1);
  assert.equal(xyz.lots[0].date, '2025-02-03');
});

test('dividends and interest add cash and income', () => {
  const ledger = buildLedger([
    ...BASE(),
    tx('DIVIDEND', '2025-03-10', { ticker: 'XYZ', amount: 12 }),
    tx('INTEREST', '2025-03-31', { amount: 3 }),
  ]);
  close(ledger.cash, 9_762, 'cash');
  close(ledger.dividends, 12, 'dividends');
  close(ledger.interest, 3, 'interest');
  close(ledger.positions[0].dividends, 12, 'position dividends');
});

test('valuation: total P/L equals unrealized + realized + dividends + interest', () => {
  const ledger = buildLedger([
    ...BASE(),
    tx('DIVIDEND', '2025-03-10', { ticker: 'XYZ', amount: 12 }),
    tx('INTEREST', '2025-03-31', { amount: 3 }),
  ]);
  const v = valuePortfolio(ledger, { XYZ: { price: 140, asOf: '2025-04-01', source: 'manual' } });
  // 5 x 140 = 700 market value, 100 unrealized. Total value 9,762 + 700 = 10,462.
  assert.equal(v.complete, true);
  close(v.holdingsValue, 700, 'holdings value');
  close(v.unrealizedPnL, 100, 'unrealized');
  close(v.totalValue, 10_462, 'total value');
  close(v.totalPnL, 462, 'total P/L');
  close(v.totalPnL, v.unrealizedPnL + v.realizedPnL + v.dividends + v.interest, 'identity');
  close(v.totalReturn, 0.0462, 'total return');
  close(v.holdings[0].unrealizedReturn, 100 / 600, 'holding return');
  close(v.holdings[0].totalPnL, 100 + 347 + 12, 'holding total P/L');
});

test('a missing price makes price-based totals unavailable instead of wrong', () => {
  const v = valuePortfolio(buildLedger(BASE()), {});
  assert.equal(v.complete, false);
  assert.deepEqual(v.missingPrices, ['XYZ']);
  assert.equal(v.totalValue, null);
  assert.equal(v.totalPnL, null);
  assert.equal(v.totalReturn, null);
  close(v.realizedPnL, 347, 'realized still known');
  const alloc = allocationInputs(v);
  assert.equal(alloc.basis, 'cost basis');
  close(alloc.holdings[0].value, 600, 'allocation uses cost');
});

test('selling everything closes the position, including fractional shares', () => {
  const ledger = buildLedger([
    tx('DEPOSIT', '2025-01-02', { amount: 100 }),
    tx('BUY', '2025-01-03', { ticker: 'F', shares: 0.1, price: 10 }),
    tx('BUY', '2025-01-04', { ticker: 'F', shares: 0.2, price: 10 }),
    tx('SELL', '2025-01-05', { ticker: 'F', shares: 0.3, price: 11 }),
  ]);
  const [f] = ledger.positions;
  assert.equal(f.isOpen, false);
  assert.equal(f.shares, 0);
  close(f.realizedPnL, 0.3, 'realized');
  const v = valuePortfolio(ledger, {});
  assert.equal(v.complete, true);
  assert.equal(v.closed.length, 1);
});

test('rules: no overselling, no negative cash, no selling before buying', () => {
  assert.throws(() => buildLedger([...BASE(), tx('SELL', '2025-04-01', { ticker: 'XYZ', shares: 6, price: 1 })]), /only 5 were held/);
  assert.throws(
    () => buildLedger([tx('DEPOSIT', '2025-01-02', { amount: 50 }), tx('BUY', '2025-01-03', { ticker: 'A', shares: 1, price: 60 })]),
    /Record a deposit first/,
  );
  assert.throws(() => buildLedger([tx('DEPOSIT', '2025-01-02', { amount: 50 }), tx('WITHDRAWAL', '2025-01-03', { amount: 51 })]), LedgerError);
  assert.throws(
    () =>
      buildLedger([
        tx('DEPOSIT', '2025-01-01', { amount: 500 }),
        tx('SELL', '2025-01-02', { ticker: 'A', shares: 1, price: 10 }),
        tx('BUY', '2025-01-03', { ticker: 'A', shares: 1, price: 10 }),
      ]),
    /only 0 were held/,
  );
  assert.throws(() => buildLedger([...BASE(), tx('SELL', '2025-04-01', { ticker: 'XYZ', shares: 1, price: 1, fee: 5 })]), /fee is larger/);
});

test('same-day transactions apply in the order they were entered', () => {
  const deposit = { id: 'd', type: 'DEPOSIT', date: '2025-01-02', amount: 100, fee: 0 };
  const buy = { id: 'b', type: 'BUY', date: '2025-01-02', ticker: 'A', shares: 1, price: 90, fee: 0 };
  assert.equal(checkTransactions([{ ...deposit, seq: 1 }, { ...buy, seq: 2 }]).ok, true);
  const reversed = checkTransactions([{ ...deposit, seq: 2 }, { ...buy, seq: 1 }]);
  assert.equal(reversed.ok, false);
  assert.equal(reversed.transactionId, 'b');
});

test('timeline has one point per date with cash, cost basis and contributions', () => {
  const { timeline } = buildLedger([
    tx('DEPOSIT', '2025-01-02', { amount: 1_000 }),
    tx('BUY', '2025-01-02', { ticker: 'A', shares: 2, price: 100 }),
    tx('WITHDRAWAL', '2025-01-05', { amount: 300 }),
  ]);
  assert.deepEqual(timeline, [
    { date: '2025-01-02', cash: 800, costBasis: 200, netContributions: 1_000 },
    { date: '2025-01-05', cash: 500, costBasis: 200, netContributions: 700 },
  ]);
});

test('normalizeTransaction checks fields and keeps only the ones a type uses', () => {
  const opts = { latestDate: '2025-06-30' };
  const clean = normalizeTransaction(
    { type: 'DEPOSIT', date: '2025-01-02', amount: 50, ticker: 'IGNORED', shares: 3, note: '  first  ' },
    opts,
  );
  assert.equal(clean.amount, 50);
  assert.equal(clean.note, 'first');
  assert.equal('ticker' in clean, false);
  assert.equal(normalizeTransaction({ type: 'BUY', date: '2025-01-02', ticker: ' brk.b ', shares: 1, price: 2 }, opts).ticker, 'BRK.B');
  assert.throws(() => normalizeTransaction({ type: 'BUY', date: '2025-02-30', ticker: 'A', shares: 1, price: 1 }, opts), /valid date/);
  assert.throws(() => normalizeTransaction({ type: 'DEPOSIT', date: '2025-07-01', amount: 1 }, opts), /future/);
  assert.throws(() => normalizeTransaction({ type: 'BUY', date: '2025-01-02', ticker: 'A$', shares: 1, price: 1 }, opts), /valid ticker/);
  assert.throws(() => normalizeTransaction({ type: 'BUY', date: '2025-01-02', ticker: 'A', shares: -1, price: 1 }, opts), /Shares/);
  assert.throws(() => normalizeTransaction({ type: 'SELL', date: '2025-01-02', ticker: 'A', shares: 1, price: 0 }, opts), /Price/);
  assert.throws(() => normalizeTransaction({ type: 'BUY', date: '2025-01-02', ticker: 'A', shares: 1, price: 1, fee: -1 }, opts), /Fee/);
  assert.throws(() => normalizeTransaction({ type: 'GIFT', date: '2025-01-02' }, opts), /type/);
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2025-02-29'), false);
});