// Values a ledger at a set of prices.
//
// - Market value    = shares x price
// - Unrealized P/L  = market value - cost basis of the shares still held
// - Total P/L       = (cash + market value) - net contributions
//                   = unrealized + realized + dividends + interest
// - Total return    = total P/L / net contributions
//
// Total return is a simple return. It ignores when money was added or taken
// out, so it is not a time-weighted or money-weighted return. Those need a
// daily history of the portfolio's value, which arrives with price history.
//
// Totals that depend on prices are null unless every open position has a
// price, so a missing price never shows up as a loss.

const sum = (values) => values.reduce((total, x) => total + x, 0);

/**
 * @param {ReturnType<import('./ledger.js').buildLedger>} ledger
 * @param {Record<string, {price: number, asOf: string, source: string}>} priceMarks
 */
export function valuePortfolio(ledger, priceMarks = {}) {
  const holdings = ledger.positions
    .filter((p) => p.isOpen)
    .map((p) => {
      const mark = priceMarks[p.ticker] ?? null;
      const marketValue = mark ? p.shares * mark.price : null;
      const unrealizedPnL = marketValue === null ? null : marketValue - p.costBasis;
      return {
        ...p,
        mark,
        marketValue,
        unrealizedPnL,
        unrealizedReturn: unrealizedPnL === null || !(p.costBasis > 0) ? null : unrealizedPnL / p.costBasis,
        totalPnL: unrealizedPnL === null ? null : unrealizedPnL + p.realizedPnL + p.dividends,
      };
    });
  const closed = ledger.positions
    .filter((p) => !p.isOpen)
    .map((p) => ({ ...p, totalPnL: p.realizedPnL + p.dividends }));

  const missingPrices = holdings.filter((h) => h.mark === null).map((h) => h.ticker);
  const complete = missingPrices.length === 0;
  const holdingsValue = complete ? sum(holdings.map((h) => h.marketValue)) : null;
  const totalValue = complete ? ledger.cash + holdingsValue : null;
  const totalPnL = totalValue === null ? null : totalValue - ledger.netContributions;

  return {
    holdings,
    closed,
    missingPrices,
    complete,
    cash: ledger.cash,
    costBasis: ledger.costBasis,
    netContributions: ledger.netContributions,
    deposits: ledger.deposits,
    withdrawals: ledger.withdrawals,
    realizedPnL: ledger.realizedPnL,
    dividends: ledger.dividends,
    interest: ledger.interest,
    fees: ledger.fees,
    holdingsValue,
    totalValue,
    unrealizedPnL: complete ? sum(holdings.map((h) => h.unrealizedPnL)) : null,
    totalPnL,
    totalReturn: totalPnL === null || !(ledger.netContributions > 0) ? null : totalPnL / ledger.netContributions,
  };
}

/**
 * Values for the allocation chart and the concentration calculation. Uses
 * market values when every holding has a price, and cost basis otherwise.
 */
export function allocationInputs(valuation) {
  return {
    basis: valuation.complete ? 'market value' : 'cost basis',
    holdings: valuation.holdings.map((h) => ({
      ticker: h.ticker,
      value: valuation.complete ? h.marketValue : h.costBasis,
    })),
    cash: valuation.cash,
  };
}