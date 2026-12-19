// Every change to saved data goes through one of these functions. Each takes
// the current state and returns a new one (the old one is never modified),
// or throws a StateError or LedgerError with a message for the user.

import { TICKER_PATTERN } from '../data/series.js';
import { LedgerError, buildLedger, normalizeTicker, normalizeTransaction, todayIso } from '../portfolio/ledger.js';
import { demoPortfolio } from './demo.js';
import { LIMITS, StateError, cleanName, cleanPriceMark, cleanTargets, newId, newPortfolio } from './schema.js';

/**
 * Adds copies of portfolios (from a backup file or from this device) with new
 * ids, so they never clash with existing records. Watchlist tickers are merged.
 * Never replaces or deletes anything already there.
 */
export function importPortfolios(state, portfolios, watchlist = []) {
  if (state.portfolios.length + portfolios.length > LIMITS.portfolios) {
    throw new StateError(`Importing would make more than ${LIMITS.portfolios} portfolios.`);
  }
  const copies = portfolios.map((p) => ({ ...p, id: newId(), transactions: p.transactions.map((t) => ({ ...t, id: newId() })) }));
  for (const copy of copies) buildLedger(copy.transactions);
  const have = new Set(state.watchlist.map((w) => w.ticker));
  const extra = watchlist.filter((w) => !have.has(w.ticker)).slice(0, Math.max(0, LIMITS.watchlist - state.watchlist.length));
  return {
    state: {
      ...state,
      portfolios: [...state.portfolios, ...copies],
      watchlist: [...state.watchlist, ...extra],
      activePortfolioId: state.activePortfolioId ?? copies[0]?.id ?? null,
    },
    count: copies.length,
  };
}

function findPortfolio(state, id) {
  const portfolio = state.portfolios.find((p) => p.id === id);
  if (!portfolio) throw new StateError('That portfolio no longer exists.');
  return portfolio;
}

function replacePortfolio(state, updated) {
  return { ...state, portfolios: state.portfolios.map((p) => (p.id === updated.id ? updated : p)) };
}

export function createPortfolio(state, name, now = new Date()) {
  if (state.portfolios.length >= LIMITS.portfolios) throw new StateError(`You can have up to ${LIMITS.portfolios} portfolios.`);
  const portfolio = newPortfolio(name, { now });
  return { state: { ...state, portfolios: [...state.portfolios, portfolio], activePortfolioId: portfolio.id }, id: portfolio.id };
}

export function addDemoPortfolio(state, now = new Date()) {
  if (state.portfolios.length >= LIMITS.portfolios) throw new StateError(`You can have up to ${LIMITS.portfolios} portfolios.`);
  const portfolio = demoPortfolio(now);
  return { state: { ...state, portfolios: [...state.portfolios, portfolio], activePortfolioId: portfolio.id }, id: portfolio.id };
}

export function renamePortfolio(state, id, name) {
  return replacePortfolio(state, { ...findPortfolio(state, id), name: cleanName(name) });
}

export function deletePortfolio(state, id) {
  findPortfolio(state, id);
  const portfolios = state.portfolios.filter((p) => p.id !== id);
  const activePortfolioId = state.activePortfolioId === id ? (portfolios[0]?.id ?? null) : state.activePortfolioId;
  return { ...state, portfolios, activePortfolioId };
}

export function setActivePortfolio(state, id) {
  findPortfolio(state, id);
  return { ...state, activePortfolioId: id };
}

const roundUpToCent = (x) => Math.ceil(x * 100 - 1e-9) / 100;

/**
 * Records a transaction after checking it against the portfolio's history.
 *
 * With fundWithDeposit, a buy that costs more than the cash available on its
 * date also records a deposit of exactly the shortfall, on the same date and
 * just before the buy. The user asks for this explicitly in the form.
 */
export function addTransaction(state, portfolioId, input, { fundWithDeposit = false, now = new Date() } = {}) {
  const portfolio = findPortfolio(state, portfolioId);
  if (portfolio.transactions.length >= LIMITS.transactions) throw new StateError('This portfolio has reached the transaction limit.');

  const stamp = { createdAt: now.toISOString() };
  const latestDate = todayIso(now);
  let nextSeq = portfolio.nextSeq;
  const tx = normalizeTransaction({ ...input, ...stamp, id: newId(), seq: nextSeq + 1 }, { latestDate });
  const added = [];

  if (fundWithDeposit && tx.type === 'BUY') {
    // Cash just before the buy: everything dated on or before its date.
    const before = buildLedger(portfolio.transactions.filter((t) => t.date <= tx.date));
    const shortfall = roundUpToCent(tx.shares * tx.price + tx.fee - before.cash);
    if (shortfall > 0) {
      added.push(
        normalizeTransaction(
          { type: 'DEPOSIT', date: tx.date, amount: shortfall, note: `Funds the ${tx.ticker} purchase`, ...stamp, id: newId(), seq: nextSeq },
          { latestDate },
        ),
      );
    }
  }
  if (added.length === 0) tx.seq = nextSeq;
  added.push(tx);
  nextSeq = tx.seq + 1;

  const transactions = [...portfolio.transactions, ...added];
  buildLedger(transactions); // Throws LedgerError if any rule breaks
  return replacePortfolio(state, { ...portfolio, transactions, nextSeq });
}

/** Deletes a transaction, unless that would make a later one impossible. */
export function deleteTransaction(state, portfolioId, transactionId) {
  const portfolio = findPortfolio(state, portfolioId);
  const transactions = portfolio.transactions.filter((t) => t.id !== transactionId);
  if (transactions.length === portfolio.transactions.length) throw new StateError('That transaction no longer exists.');
  try {
    buildLedger(transactions);
  } catch (error) {
    if (error instanceof LedgerError) throw new StateError(`Can’t delete it, because without it: ${error.message}`);
    throw error;
  }
  return replacePortfolio(state, { ...portfolio, transactions });
}

/** Target weights in percent, for example { AAPL: 40, MSFT: 30 }. The rest is cash. */
export function setTargets(state, portfolioId, targets) {
  return replacePortfolio(state, { ...findPortfolio(state, portfolioId), targets: cleanTargets(targets) });
}

/** A price the user typed in, used until live quotes are connected. */
export function setManualPrice(state, portfolioId, ticker, { price, asOf }, now = new Date()) {
  const portfolio = findPortfolio(state, portfolioId);
  const clean = normalizeTicker(ticker);
  if (asOf > todayIso(now)) throw new StateError('The price date can’t be in the future.');
  const mark = cleanPriceMark(clean, { price, asOf, source: 'manual', setAt: now.toISOString() });
  return replacePortfolio(state, { ...portfolio, priceMarks: { ...portfolio.priceMarks, [clean]: mark } });
}

export function clearPrice(state, portfolioId, ticker) {
  const portfolio = findPortfolio(state, portfolioId);
  const { [ticker]: _removed, ...rest } = portfolio.priceMarks;
  return replacePortfolio(state, { ...portfolio, priceMarks: rest });
}

export function addToWatchlist(state, ticker, now = new Date()) {
  const clean = normalizeTicker(ticker);
  if (state.watchlist.some((w) => w.ticker === clean)) throw new StateError(`${clean} is already on your watchlist.`);
  if (state.watchlist.length >= LIMITS.watchlist) throw new StateError(`The watchlist holds up to ${LIMITS.watchlist} tickers.`);
  return { ...state, watchlist: [...state.watchlist, { ticker: clean, addedAt: now.toISOString() }] };
}

export function removeFromWatchlist(state, ticker) {
  if (!TICKER_PATTERN.test(ticker)) throw new StateError('Invalid ticker.');
  return { ...state, watchlist: state.watchlist.filter((w) => w.ticker !== ticker) };
}