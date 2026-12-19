import { Link } from '../app/router.jsx';
import { percent } from '../components/format.js';
import Planned from '../components/ui/Planned.jsx';
import { PageHeader, Panel, Stat } from '../components/ui/primitives.jsx';
import { useMeridian } from '../state/MeridianProvider.jsx';
import { usePortfolioView } from '../state/usePortfolioView.js';

export default function StrategyLabPage() {
  const { activePortfolio: portfolio } = useMeridian();
  const view = usePortfolioView(portfolio);
  const a = view?.allocation;

  return (
    <>
      <PageHeader
        title="Strategy Lab"
        description="How much of your capital should be invested, and how much kept as cash? The lab will answer this from historical backtests, for the objective and constraints you choose."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Your starting point" subtitle={portfolio ? portfolio.name : undefined}>
          {a && a.slices.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Invested" value={percent(1 - a.cashWeight, 1)} sub={`By ${a.basis}`} />
              <Stat label="Cash" value={percent(a.cashWeight, 1)} sub={`By ${a.basis}`} />
              <p className="col-span-2 text-xs text-muted">This is your current split, from your own records. The lab will test it against other splits.</p>
            </div>
          ) : (
            <p className="text-sm text-muted">
              <Link to="/portfolio" className="text-accent hover:underline">Create a portfolio</Link> to see your current invested-versus-cash split.
            </p>
          )}
        </Panel>
        <div className="lg:col-span-2">
          <Planned
            title="Capital allocation research"
            phase="Phase 3"
            items={[
              'Inputs: starting capital, the stocks to hold, horizon, invested share, cash yield, rebalancing frequency',
              'Backtests every invested share from 0% to 100%, with the rest in cash earning its yield',
              'For each: CAGR, volatility, Sharpe, Sortino, maximum drawdown and Calmar ratio, from the C engine',
              'Transaction costs and the chosen rebalancing schedule are applied',
            ]}
          />
        </div>
        <Planned
          title="Optimization"
          phase="Phase 4"
          items={[
            'Objectives: highest return, lowest volatility, highest Sharpe, smallest drawdown, or a growth–risk balance',
            'The best allocation comes from the calculation, not a preset rule',
            'Efficient frontier and diversification',
            'Walk-forward testing: choose on one period, check on the next',
          ]}
        />
        <Planned
          title="Recommendations"
          phase="Phase 4"
          items={[
            'Flags concentration, high volatility, poor diversification, large drawdowns and excess cash',
            'Each one shows what was found, the math, the metrics, the historical evidence and the trade-offs',
          ]}
        />
        <Panel title="Ground rules">
          <ul className="list-disc space-y-1.5 pl-4 text-sm text-muted">
            <li>Results appear only once they’re calculated from real historical data.</li>
            <li>Backtests describe the past. They are never presented as expected future returns.</li>
            <li>Simulations are always labeled as simulated.</li>
          </ul>
        </Panel>
      </div>
    </>
  );
}