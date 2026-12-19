import { money, signedMoney, signedPercent, tone } from '../format.js';
import { Stat } from '../ui/primitives.jsx';

const NEEDS_PRICE = 'Needs a price for every holding';

/** Headline figures for one portfolio, all from the ledger and its valuation. */
export default function PortfolioKpis({ valuation }) {
  const v = valuation;
  const income = v.dividends + v.interest;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:grid-cols-8">
      {v.complete ? <Stat label="Total value" value={money(v.totalValue)} sub="Cash + holdings" /> : <Stat label="Total value" unavailable={NEEDS_PRICE} />}
      <Stat label="Cash" value={money(v.cash)} sub="Available to invest" />
      <Stat label="Invested (cost)" value={money(v.costBasis)} sub="Cost of shares held" />
      {v.complete ? (
        <Stat label="Unrealized P/L" value={signedMoney(v.unrealizedPnL)} valueClassName={tone(v.unrealizedPnL)} sub="Value − cost of shares held" />
      ) : (
        <Stat label="Unrealized P/L" unavailable={NEEDS_PRICE} />
      )}
      <Stat label="Realized P/L" value={signedMoney(v.realizedPnL)} valueClassName={tone(v.realizedPnL)} sub="From sales, FIFO" />
      <Stat label="Dividends + interest" value={money(income)} sub={`Fees paid ${money(v.fees)}`} />
      {v.complete ? (
        <Stat label="Total P/L" value={signedMoney(v.totalPnL)} valueClassName={tone(v.totalPnL)} sub={`On ${money(v.netContributions)} put in`} />
      ) : (
        <Stat label="Total P/L" unavailable={NEEDS_PRICE} />
      )}
      {v.totalReturn !== null ? (
        <Stat label="Total return" value={signedPercent(v.totalReturn)} valueClassName={tone(v.totalReturn)} sub="Simple, on net contributions" />
      ) : (
        <Stat label="Total return" unavailable={v.complete ? 'Needs money put in' : NEEDS_PRICE} />
      )}
    </div>
  );
}