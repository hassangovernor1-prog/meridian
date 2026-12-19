import { Link } from '../app/router.jsx';
import AllocationDonut from '../charts/AllocationDonut.jsx';
import CapitalChart from '../charts/CapitalChart.jsx';
import { money, signedMoney, signedPercent, tone } from '../components/format.js';
import GetStarted from '../components/portfolio/GetStarted.jsx';
import PortfolioBadges from '../components/portfolio/PortfolioBadges.jsx';
import TransactionTable from '../components/portfolio/TransactionTable.jsx';
import DataBadge from '../components/ui/DataBadge.jsx';
import { PageHeader, Panel, Stat } from '../components/ui/primitives.jsx';
import { useMeridian } from '../state/MeridianProvider.jsx';
import { usePortfolioView } from '../state/usePortfolioView.js';

const NEEDS_HISTORY = 'Needs daily price history';
const NEEDS_PRICE = 'Needs a price for every holding';

export default function OverviewPage() {
  const { activePortfolio: portfolio, state } = useMeridian();
  const view = usePortfolioView(portfolio);

  if (!portfolio) {
    return (
      <>
        <PageHeader title="Overview" description="Your portfolio at a glance." />
        <GetStarted />
      </>
    );
  }
  const v = view.valuation;
  const link = 'text-xs text-link hover:underline';

  return (
    <>
      <PageHeader title="Overview" description={portfolio.name} badges={<PortfolioBadges portfolio={portfolio} valuation={v} />} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {v.complete ? <Stat label="Total value" value={money(v.totalValue)} sub="Cash + holdings" /> : <Stat label="Total value" unavailable={NEEDS_PRICE} />}
        <Stat label="Invested capital" value={money(v.costBasis)} sub="Cost of shares held" />
        <Stat label="Available cash" value={money(v.cash)} sub={view.allocation?.cashWeight != null ? `${(view.allocation.cashWeight * 100).toFixed(1)}% of ${view.allocation.basis}` : undefined} />
        {v.complete ? (
          <Stat label="Total P/L" value={signedMoney(v.totalPnL)} valueClassName={tone(v.totalPnL)} sub={`On ${money(v.netContributions)} put in`} />
        ) : (
          <Stat label="Total P/L" unavailable={NEEDS_PRICE} />
        )}
        {v.totalReturn !== null ? (
          <Stat label="Total return" value={signedPercent(v.totalReturn)} valueClassName={tone(v.totalReturn)} sub="Simple, on net contributions" />
        ) : (
          <Stat label="Total return" unavailable={NEEDS_PRICE} />
        )}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Daily P/L" unavailable="Needs today’s and yesterday’s prices" />
        <Stat label="Volatility" unavailable={NEEDS_HISTORY} />
        <Stat label="Sharpe ratio" unavailable={NEEDS_HISTORY} />
        <Stat label="Max drawdown" unavailable={NEEDS_HISTORY} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Capital over time" subtitle="From your transactions. Market-value performance needs daily prices." actions={<DataBadge kind="none" label="Not market value" />}>
          {view.ledger.timeline.length > 1 ? <CapitalChart timeline={view.ledger.timeline} /> : <p className="py-10 text-center text-sm text-muted">{view.ledger.timeline.length === 0 ? 'No transactions yet.' : 'The chart appears once transactions span more than one date.'}</p>}
        </Panel>
        <Panel title="Allocation" subtitle={view.allocation ? `By ${view.allocation.basis}` : undefined} actions={<Link to="/portfolio" className={link}>Details</Link>}>
          {view.allocation?.slices.length ? <AllocationDonut slices={view.allocation.slices} height={200} /> : <p className="py-10 text-center text-sm text-muted">Nothing invested yet.</p>}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Recent transactions" actions={<Link to="/portfolio" className={link}>All transactions</Link>} bodyClassName="p-0">
          <TransactionTable portfolio={portfolio} limit={6} allowDelete={false} />
        </Panel>
        <div className="space-y-4">
          <Panel title="Watchlist" actions={<Link to="/markets" className={link}>Manage</Link>}>
            {state.watchlist.length === 0 ? (
              <p className="text-sm text-muted">No tickers yet. Add some in Markets.</p>
            ) : (
              <ul className="divide-y divide-line/60 text-sm">
                {state.watchlist.slice(0, 8).map((w) => (
                  <li key={w.ticker} className="flex items-center justify-between py-1.5">
                    <span className="font-mono">{w.ticker}</span>
                    <span className="num text-faint">— · —</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-faint">Prices and daily changes appear once market data is connected.</p>
          </Panel>
          <Panel title="Versus the S&P 500" actions={<DataBadge kind="none" />}>
            <p className="text-sm text-muted">Comparing your returns with SPY needs a daily price history for your holdings and for SPY. It arrives with market data.</p>
          </Panel>
        </div>
      </div>
    </>
  );
}