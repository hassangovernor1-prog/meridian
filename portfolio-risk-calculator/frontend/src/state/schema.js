// The shape of everything Meridian saves, and the checks applied whenever
// saved or imported data is read. Data that fails a check is never loaded,
// so a corrupted or edited file can't produce wrong numbers.

import { TICKER_PATTERN } from '../data/series.js';
import { LedgerError, buildLedger, isValidIsoDate, normalizeTransaction, todayIso } from '../portfolio/ledger.js';

export const SCHEMA_VERSION = 1;
export const PRICE_SOURCES = Object.freeze(['manual', 'demo']);
export const LIMITS = Object.freeze({ portfolios: 50, transactions: 10_000, watchlist: 100, nameLength: 60 });

export class StateError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StateError';
  }
}

export const newId = () => globalThis.crypto.randomUUID();

export function emptyState() {
  return { schemaVersion: SCHEMA_VERSION, activePortfolioId: null, portfolios: [], watchlist: [] };
}

export function cleanName(name) {
  const text = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (text === '') throw new StateError('Enter a portfolio name.');
  if (text.length > LIMITS.nameLength) throw new StateError(`Use ${LIMITS.nameLength} characters or fewer.`);
  return text;
}

export function newPortfolio(name, { isDemo = false, now = new Date() } = {}) {
  return {
    id: newId(),
    name: cleanName(name),
    createdAt: now.toISOString(),
    isDemo,
    nextSeq: 1,
    transactions: [],
    targets: {},
    priceMarks: {},
  };
}

/** Target weights in percent. Each is 0 to 100 and together at most 100; the rest is cash. */
export function cleanTargets(targets) {
  if (targets === null || typeof targets !== 'object' || Array.isArray(targets)) throw new StateError('Targets must be a list of percentages.');
  const out = {};
  let total = 0;
  for (const [ticker, value] of Object.entries(targets)) {
    if (!TICKER_PATTERN.test(ticker)) throw new StateError(`"${ticker.slice(0, 12)}" is not a valid ticker.`);
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
      throw new StateError(`The target for ${ticker} must be between 0% and 100%.`);
    }
    if (value > 0) out[ticker] = value;
    total += value;
  }
  if (total > 100 + 1e-9) throw new StateError(`Targets add up to ${Number(total.toFixed(4))}%. They can’t be more than 100%.`);
  return out;
}

export function cleanPriceMark(ticker, mark) {
  if (!TICKER_PATTERN.test(ticker)) throw new StateError(`"${String(ticker).slice(0, 12)}" is not a valid ticker.`);
  const { price, asOf, source, setAt } = mark ?? {};
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || price > 1e9) {
    throw new StateError(`The price for ${ticker} must be a number greater than 0.`);
  }
  if (!isValidIsoDate(asOf)) throw new StateError(`The price date for ${ticker} must be a valid date.`);
  if (!PRICE_SOURCES.includes(source)) throw new StateError(`Unknown price source for ${ticker}.`);
  return { price, asOf, source, setAt: typeof setAt === 'string' ? setAt : null };
}

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function parsePortfolio(raw, index) {
  const label = `Portfolio ${index + 1}`;
  if (!isObject(raw)) throw new StateError(`${label} is not a valid record.`);
  if (typeof raw.id !== 'string' || raw.id === '') throw new StateError(`${label} has no id.`);
  const name = cleanName(raw.name);
  if (!Array.isArray(raw.transactions)) throw new StateError(`${name}: transactions are missing.`);
  if (raw.transactions.length > LIMITS.transactions) throw new StateError(`${name} has too many transactions.`);
  if (!Number.isInteger(raw.nextSeq) || raw.nextSeq < 1) throw new StateError(`${name}: invalid sequence counter.`);

  const ids = new Set();
  const latestDate = todayIso();
  const transactions = raw.transactions.map((t) => {
    if (!isObject(t) || typeof t.id !== 'string' || ids.has(t.id)) throw new StateError(`${name}: a transaction has a missing or repeated id.`);
    if (!Number.isInteger(t.seq) || t.seq < 1 || t.seq >= raw.nextSeq) throw new StateError(`${name}: a transaction has an invalid sequence number.`);
    ids.add(t.id);
    try {
      return normalizeTransaction(t, { latestDate });
    } catch (error) {
      throw new StateError(`${name}, transaction on ${String(t.date).slice(0, 10)}: ${error.message}`);
    }
  });
  try {
    buildLedger(transactions);
  } catch (error) {
    if (error instanceof LedgerError) throw new StateError(`${name}: ${error.message}`);
    throw error;
  }

  const priceMarks = {};
  for (const [ticker, mark] of Object.entries(isObject(raw.priceMarks) ? raw.priceMarks : {})) {
    priceMarks[ticker] = cleanPriceMark(ticker, mark);
  }
  return {
    id: raw.id,
    name,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date(0).toISOString(),
    isDemo: raw.isDemo === true,
    nextSeq: raw.nextSeq,
    transactions,
    targets: cleanTargets(isObject(raw.targets) ? raw.targets : {}),
    priceMarks,
  };
}

/** Checks saved or imported data and returns a clean copy. Throws StateError. */
export function parseState(raw) {
  if (!isObject(raw)) throw new StateError('The data is not a Meridian save file.');
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    throw new StateError(`Unsupported data version ${String(raw.schemaVersion).slice(0, 10)}. This version of Meridian reads version ${SCHEMA_VERSION}.`);
  }
  if (!Array.isArray(raw.portfolios) || raw.portfolios.length > LIMITS.portfolios) throw new StateError('The portfolio list is missing or too long.');
  const portfolios = raw.portfolios.map(parsePortfolio);
  if (new Set(portfolios.map((p) => p.id)).size !== portfolios.length) throw new StateError('Two portfolios have the same id.');

  const watchlist = [];
  for (const item of Array.isArray(raw.watchlist) ? raw.watchlist.slice(0, LIMITS.watchlist) : []) {
    if (!isObject(item) || !TICKER_PATTERN.test(item.ticker)) throw new StateError('The watchlist has an invalid ticker.');
    if (!watchlist.some((w) => w.ticker === item.ticker)) {
      watchlist.push({ ticker: item.ticker, addedAt: typeof item.addedAt === 'string' ? item.addedAt : null });
    }
  }
  const activeExists = portfolios.some((p) => p.id === raw.activePortfolioId);
  return {
    schemaVersion: SCHEMA_VERSION,
    activePortfolioId: activeExists ? raw.activePortfolioId : (portfolios[0]?.id ?? null),
    portfolios,
    watchlist,
  };
}

/** A downloadable backup of everything saved. */
export function exportState(state, now = new Date()) {
  return JSON.stringify({ app: 'meridian', exportedAt: now.toISOString(), ...state }, null, 2);
}

/** Reads a backup made by exportState. Throws StateError. */
export function importState(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new StateError('The file is not valid JSON.');
  }
  if (!isObject(raw) || raw.app !== 'meridian') throw new StateError('The file is not a Meridian backup.');
  const { app: _app, exportedAt: _exportedAt, ...state } = raw;
  return parseState(state);
}