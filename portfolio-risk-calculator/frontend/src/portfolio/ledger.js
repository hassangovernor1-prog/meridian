// Portfolio accounting: turns a list of dated transactions into cash,
// positions, cost basis and realized profit/loss.
//
// Method (also explained in the app and in docs/DATA_SPECIFICATION.md
// section 10):
// - Cost basis uses first-in, first-out (FIFO) lots, the default method US
//   brokers use for stocks. A sale removes the oldest shares first.
// - Buy fees are added to the cost of the shares bought. Sell fees are
//   subtracted from the sale proceeds.
// - Cash can't go below zero, and you can't sell shares you didn't hold on
//   that date. A transaction that breaks either rule is rejected, so the
//   records always describe a history that could have happened.
//
// This is record-keeping over dated transactions, so it lives in JavaScript.
// Statistics and risk calculations on numeric series stay in the C engine.

import { DATE_PATTERN, TICKER_PATTERN } from '../data/series.js';

export const TRANSACTION_TYPES = Object.freeze(['DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL', 'DIVIDEND', 'INTEREST']);

export const TYPE_LABELS = Object.freeze({
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdrawal',
  BUY: 'Buy',
  SELL: 'Sell',
  DIVIDEND: 'Dividend',
  INTEREST: 'Interest',
});

export const SHARE_EPSILON = 1e-9;
const CASH_EPSILON = 0.005; // Half a cent of floating-point slack
const MAX_AMOUNT = 1e12;
const MAX_NOTE_LENGTH = 200;

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const shareText = (x) => String(Number(x.toFixed(6)));

/** A transaction that is invalid on its own or breaks the cash or share rules. */
export class LedgerError extends Error {
  constructor(message, transactionId = null) {
    super(message);
    this.name = 'LedgerError';
    this.transactionId = transactionId;
  }
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isValidIsoDate(text) {
  if (typeof text !== 'string' || !DATE_PATTERN.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Today's date on the user's own calendar, as YYYY-MM-DD. */
export function todayIso(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

export function normalizeTicker(value) {
  const ticker = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!TICKER_PATTERN.test(ticker)) throw new LedgerError('Enter a valid ticker, such as AAPL or BRK.B.');
  return ticker;
}

function positive(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > MAX_AMOUNT) {
    throw new LedgerError(`${label} must be a number greater than 0.`);
  }
  return value;
}

/**
 * Checks one transaction's own fields (not its effect on balances) and
 * returns a clean copy with only the fields its type uses.
 *
 * @param {object} input
 * @param {{latestDate?: string}} options  Dates after latestDate are rejected
 */
export function normalizeTransaction(input, { latestDate = todayIso() } = {}) {
  const type = input?.type;
  if (!TRANSACTION_TYPES.includes(type)) throw new LedgerError('Choose a transaction type.');
  if (!isValidIsoDate(input.date)) throw new LedgerError('Enter a valid date (YYYY-MM-DD).');
  if (input.date > latestDate) throw new LedgerError('The date can’t be in the future.');

  const base = {
    id: input.id,
    seq: input.seq,
    type,
    date: input.date,
    note: typeof input.note === 'string' ? input.note.trim().slice(0, MAX_NOTE_LENGTH) : '',
    createdAt: input.createdAt,
  };
  switch (type) {
    case 'DEPOSIT':
    case 'WITHDRAWAL':
    case 'INTEREST':
      return { ...base, amount: positive(input.amount, 'Amount') };
    case 'DIVIDEND':
      return { ...base, ticker: normalizeTicker(input.ticker), amount: positive(input.amount, 'Amount') };
    default: {
      const fee = input.fee ?? 0;
      if (typeof fee !== 'number' || !Number.isFinite(fee) || fee < 0 || fee > MAX_AMOUNT) {
        throw new LedgerError('Fee must be 0 or more.');
      }
      return {
        ...base,
        ticker: normalizeTicker(input.ticker),
        shares: positive(input.shares, 'Shares'),
        price: positive(input.price, 'Price'),
        fee,
      };
    }
  }
}

/** Order in which transactions are applied: by date, then by entry order. */
export function sortTransactions(transactions) {
  return [...transactions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq));
}
/**
 * Applies every transaction in order. Throws a LedgerError naming the first
 * transaction that breaks a rule.
 */
export function buildLedger(transactions) {
  let cash = 0;
  const totals = { deposits: 0, withdrawals: 0, dividends: 0, interest: 0, fees: 0, realizedPnL: 0 };
  const positions = new Map();
  const timeline = [];

  const positionFor = (ticker) => {
    if (!positions.has(ticker)) positions.set(ticker, { ticker, lots: [], realizedPnL: 0, dividends: 0, fees: 0 });
    return positions.get(ticker);
  };
  const openCost = () => {
    let cost = 0;
    for (const p of positions.values()) for (const lot of p.lots) cost += lot.shares * lot.costPerShare;
    return cost;
  };

  for (const tx of sortTransactions(transactions)) {
    const where = `${TYPE_LABELS[tx.type]} on ${tx.date}`;
    switch (tx.type) {
      case 'DEPOSIT':
        cash += tx.amount;
        totals.deposits += tx.amount;
        break;
      case 'WITHDRAWAL':
        if (tx.amount > cash + CASH_EPSILON) {
          throw new LedgerError(`${where}: ${usd.format(tx.amount)} is more than the ${usd.format(cash)} cash available.`, tx.id);
        }
        cash -= tx.amount;
        totals.withdrawals += tx.amount;
        break;
      case 'INTEREST':
        cash += tx.amount;
        totals.interest += tx.amount;
        break;
      case 'DIVIDEND':
        cash += tx.amount;
        totals.dividends += tx.amount;
        positionFor(tx.ticker).dividends += tx.amount;
        break;
      case 'BUY': {
        const cost = tx.shares * tx.price + tx.fee;
        if (cost > cash + CASH_EPSILON) {
          throw new LedgerError(
            `${where}: buying ${tx.ticker} costs ${usd.format(cost)}, but only ${usd.format(cash)} cash was available. Record a deposit first.`,
            tx.id,
          );
        }
        cash -= cost;
        totals.fees += tx.fee;
        const p = positionFor(tx.ticker);
        p.lots.push({ date: tx.date, shares: tx.shares, costPerShare: cost / tx.shares });
        p.fees += tx.fee;
        break;
      }
      case 'SELL': {
        const p = positionFor(tx.ticker);
        const held = p.lots.reduce((total, lot) => total + lot.shares, 0);
        if (tx.shares > held + SHARE_EPSILON) {
          throw new LedgerError(
            `${where}: selling ${shareText(tx.shares)} ${tx.ticker}, but only ${shareText(held)} were held then.`,
            tx.id,
          );
        }
        const gross = tx.shares * tx.price;
        if (tx.fee > gross) throw new LedgerError(`${where}: the fee is larger than the sale value.`, tx.id);

        // FIFO: take shares from the oldest lot first.
        let remaining = Math.min(tx.shares, held);
        let costRemoved = 0;
        while (remaining > SHARE_EPSILON && p.lots.length > 0) {
          const lot = p.lots[0];
          const take = Math.min(lot.shares, remaining);
          costRemoved += take * lot.costPerShare;
          lot.shares -= take;
          remaining -= take;
          if (lot.shares <= SHARE_EPSILON) p.lots.shift();
        }
        const proceeds = gross - tx.fee;
        const realized = proceeds - costRemoved;
        cash += proceeds;
        totals.fees += tx.fee;
        totals.realizedPnL += realized;
        p.realizedPnL += realized;
        p.fees += tx.fee;
        break;
      }
      default:
        throw new LedgerError(`Unknown transaction type ${tx.type}.`, tx.id);
    }
    if (cash < 0) cash = 0; // Only reachable within CASH_EPSILON

    // One point per date, after every transaction on that date.
    const point = { date: tx.date, cash, costBasis: openCost(), netContributions: totals.deposits - totals.withdrawals };
    if (timeline.length > 0 && timeline.at(-1).date === tx.date) timeline[timeline.length - 1] = point;
    else timeline.push(point);
  }

  const list = [...positions.values()]
    .map((p) => {
      let shares = p.lots.reduce((total, lot) => total + lot.shares, 0);
      if (shares <= SHARE_EPSILON) shares = 0;
      const costBasis = p.lots.reduce((total, lot) => total + lot.shares * lot.costPerShare, 0);
      return {
        ticker: p.ticker,
        shares,
        isOpen: shares > 0,
        costBasis,
        averageCost: shares > 0 ? costBasis / shares : null,
        realizedPnL: p.realizedPnL,
        dividends: p.dividends,
        fees: p.fees,
        lots: p.lots.map((lot) => ({ ...lot })),
      };
    })
    .sort((a, b) => a.ticker.localeCompare(b.ticker));

  return {
    cash,
    ...totals,
    netContributions: totals.deposits - totals.withdrawals,
    costBasis: list.reduce((total, p) => total + p.costBasis, 0),
    positions: list,
    timeline,
  };
}

/** Runs buildLedger and reports the first problem instead of throwing. */
export function checkTransactions(transactions) {
  try {
    return { ok: true, ledger: buildLedger(transactions) };
  } catch (error) {
    if (error instanceof LedgerError) return { ok: false, error: error.message, transactionId: error.transactionId };
    throw error;
  }
}