// A demo portfolio for trying the app. Every ticker, transaction and price
// is invented. The tickers are deliberately not real (DEMO-A to DEMO-D) so
// the made-up prices can't be mistaken for market data, and the app shows a
// "Demo" label wherever this portfolio appears.

import { normalizeTransaction, todayIso } from '../portfolio/ledger.js';
import { newId, newPortfolio } from './schema.js';

const DEMO_TRANSACTIONS = [
  { type: 'DEPOSIT', date: '2025-01-06', amount: 50_000, note: 'Initial deposit' },
  { type: 'BUY', date: '2025-01-07', ticker: 'DEMO-A', shares: 120, price: 85, fee: 1 },
  { type: 'BUY', date: '2025-01-07', ticker: 'DEMO-B', shares: 60, price: 140, fee: 1 },
  { type: 'BUY', date: '2025-01-08', ticker: 'DEMO-C', shares: 200, price: 42.5, fee: 1 },
  { type: 'DIVIDEND', date: '2025-03-14', ticker: 'DEMO-B', amount: 54 },
  { type: 'DEPOSIT', date: '2025-04-01', amount: 10_000, note: 'Monthly savings' },
  { type: 'BUY', date: '2025-04-02', ticker: 'DEMO-A', shares: 40, price: 78.2, fee: 1 },
  { type: 'INTEREST', date: '2025-06-30', amount: 61.37, note: 'Cash interest' },
  { type: 'SELL', date: '2025-08-15', ticker: 'DEMO-C', shares: 80, price: 51.1, fee: 1 },
  { type: 'DIVIDEND', date: '2025-09-12', ticker: 'DEMO-B', amount: 54 },
  { type: 'BUY', date: '2025-11-03', ticker: 'DEMO-D', shares: 100, price: 63.4, fee: 1 },
  { type: 'INTEREST', date: '2025-12-31', amount: 74.12, note: 'Cash interest' },
];

const DEMO_PRICES = { 'DEMO-A': 92.4, 'DEMO-B': 151.75, 'DEMO-C': 47.8, 'DEMO-D': 58.9 };

export function demoPortfolio(now = new Date()) {
  const portfolio = newPortfolio('Demo portfolio (fictional)', { isDemo: true, now });
  const createdAt = now.toISOString();
  const asOf = todayIso(now);
  // Same checks and shape as transactions the user enters.
  portfolio.transactions = DEMO_TRANSACTIONS.map((t, k) =>
    normalizeTransaction({ ...t, id: newId(), seq: k + 1, createdAt }, { latestDate: asOf }),
  );
  portfolio.nextSeq = DEMO_TRANSACTIONS.length + 1;
  portfolio.targets = { 'DEMO-A': 30, 'DEMO-B': 25, 'DEMO-C': 15, 'DEMO-D': 10 };
  portfolio.priceMarks = Object.fromEntries(
    Object.entries(DEMO_PRICES).map(([ticker, price]) => [ticker, { price, asOf, source: 'demo', setAt: createdAt }]),
  );
  return portfolio;
}