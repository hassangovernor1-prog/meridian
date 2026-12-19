import { useState } from 'react';

import RiskAnalyzer from '../components/analyzer/RiskAnalyzer.jsx';
import Planned from '../components/ui/Planned.jsx';
import { PageHeader, Tabs } from '../components/ui/primitives.jsx';

const TABS = [
  { id: 'risk', label: 'Risk analysis' },
  { id: 'backtest', label: 'Backtesting' },
  { id: 'montecarlo', label: 'Monte Carlo' },
];

export default function ResearchPage() {
  const [tab, setTab] = useState('risk');
  return (
    <>
      <PageHeader title="Research & Backtesting" description="Test portfolios against historical data. All statistics are calculated by the C engine, compiled to WebAssembly." />
      <div className="mb-4">
        <Tabs tabs={TABS} value={tab} onChange={setTab} label="Research tools" />
      </div>
      {tab === 'risk' && <RiskAnalyzer />}
      {tab === 'backtest' && (
        <Planned
          title="Backtesting engine"
          phase="Phase 3"
          items={[
            'Choose a period, stocks or ETFs, weights, rebalancing frequency and starting capital',
            'Equity curve and drawdown chart, compared with SPY',
            'Annualized return and volatility, Sharpe ratio, maximum drawdown, ending value',
            'Transaction costs, and weights that drift between rebalancing dates',
            'Uses only data available on each date, to avoid look-ahead bias',
          ]}
        />
      )}
      {tab === 'montecarlo' && (
        <Planned
          title="Monte Carlo simulation"
          phase="Phase 4"
          items={[
            'Thousands of simulated paths built from historical return characteristics',
            'Distribution of outcomes: median, downside percentiles, worst and best modeled cases',
            'Every simulated result is labeled “Simulated” and shown separately from actual history',
          ]}
        />
      )}
    </>
  );
}