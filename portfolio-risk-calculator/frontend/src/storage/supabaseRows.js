// Converts between Meridian's in-memory state and Supabase table rows, and
// works out which rows a state change touches. Pure functions, no network.

/** Transaction (app shape) -> transactions row. The database renames `date` to `trade_date`. */
export function transactionToRow(t) {
  return {
    id: t.id,
    seq: t.seq,
    type: t.type,
    trade_date: t.date,
    ticker: t.ticker ?? null,
    shares: t.shares ?? null,
    price: t.price ?? null,
    amount: t.amount ?? null,
    fee: t.fee ?? 0,
    note: t.note ?? '',
    created_at: t.createdAt ?? null,
  };
}

const num = (x) => (x === null || x === undefined ? undefined : Number(x));

/** transactions row -> transaction in the shape normalizeTransaction expects. */
export function rowToTransaction(row) {
  const t = {
    id: row.id,
    seq: row.seq,
    type: row.type,
    date: row.trade_date,
    note: row.note ?? '',
    createdAt: row.created_at,
  };
  if (row.ticker !== null && row.ticker !== undefined) t.ticker = row.ticker;
  if (num(row.shares) !== undefined) t.shares = num(row.shares);
  if (num(row.price) !== undefined) t.price = num(row.price);
  if (num(row.amount) !== undefined) t.amount = num(row.amount);
  t.fee = num(row.fee) ?? 0;
  return t;
}

/** The portfolio fields save_portfolio stores (everything except transactions). */
export function portfolioToRecord(p) {
  return {
    id: p.id,
    name: p.name,
    is_demo: p.isDemo === true,
    next_seq: p.nextSeq,
    targets: p.targets ?? {},
    price_marks: p.priceMarks ?? {},
    created_at: p.createdAt ?? null,
  };
}

/** portfolios row + its transaction rows -> portfolio in the shape parsePortfolio expects. */
export function rowToPortfolio(row, transactionRows) {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    isDemo: row.is_demo === true,
    nextSeq: row.next_seq,
    transactions: transactionRows.map(rowToTransaction).sort((a, b) => a.seq - b.seq),
    targets: row.targets ?? {},
    priceMarks: row.price_marks ?? {},
  };
}

const sameFields = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The writes needed to turn `prev` into `next`.
 *
 * Returns a list of operations:
 *   { kind: 'savePortfolio', portfolio, isNew, insert: [tx], remove: [id] }
 *   { kind: 'deletePortfolio', id }
 *   { kind: 'addWatch', ticker, addedAt } / { kind: 'removeWatch', ticker }
 *   { kind: 'preferences', activePortfolioId }
 *
 * Actions never modify state in place, so an unchanged portfolio is the same
 * object in both states and is skipped without comparing its contents.
 */
export function diffStates(prev, next) {
  const ops = [];
  const before = new Map(prev.portfolios.map((p) => [p.id, p]));
  const after = new Set(next.portfolios.map((p) => p.id));

  for (const p of next.portfolios) {
    const old = before.get(p.id);
    if (!old) {
      ops.push({ kind: 'savePortfolio', portfolio: p, isNew: true, insert: p.transactions, remove: [] });
      continue;
    }
    if (old === p) continue;
    const oldTx = new Map(old.transactions.map((t) => [t.id, t]));
    const newIds = new Set(p.transactions.map((t) => t.id));
    const insert = [];
    const remove = old.transactions.filter((t) => !newIds.has(t.id)).map((t) => t.id);
    for (const t of p.transactions) {
      const o = oldTx.get(t.id);
      if (!o) insert.push(t);
      else if (o !== t && !sameFields(o, t)) {
        remove.push(t.id); // A changed transaction is replaced
        insert.push(t);
      }
    }
    ops.push({ kind: 'savePortfolio', portfolio: p, isNew: false, insert, remove });
  }
  for (const p of prev.portfolios) {
    if (!after.has(p.id)) ops.push({ kind: 'deletePortfolio', id: p.id });
  }

  const prevWatch = new Set(prev.watchlist.map((w) => w.ticker));
  const nextWatch = new Set(next.watchlist.map((w) => w.ticker));
  for (const w of next.watchlist) if (!prevWatch.has(w.ticker)) ops.push({ kind: 'addWatch', ticker: w.ticker, addedAt: w.addedAt });
  for (const w of prev.watchlist) if (!nextWatch.has(w.ticker)) ops.push({ kind: 'removeWatch', ticker: w.ticker });

  if (prev.activePortfolioId !== next.activePortfolioId) {
    ops.push({ kind: 'preferences', activePortfolioId: next.activePortfolioId });
  }
  return ops;
}