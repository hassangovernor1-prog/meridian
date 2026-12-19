import { Link } from '../app/router.jsx';
import DataBadge from '../components/ui/DataBadge.jsx';
import Planned from '../components/ui/Planned.jsx';
import { PageHeader, Panel } from '../components/ui/primitives.jsx';

export default function DataExplorerPage() {
  return (
    <>
      <PageHeader title="Data Explorer" description="Find, inspect and select the historical datasets behind every analysis." badges={<DataBadge kind="none" label="Live data not connected" />} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Planned
            title="Dataset research"
            phase="Phase 3"
            items={[
              'Browse and search datasets by ticker or company, filtered by asset class and history length',
              'For each dataset: provider, date coverage, frequency, columns, adjusted and unadjusted prices, missing observations, last update',
              'Interactive table of the actual observations (date, open, high, low, close, adjusted close, volume), showing only fields the source provides',
              'Returns and gaps highlighted; compare several datasets side by side',
              '“Use in Backtest” sends the selection to Research, Strategy Lab or portfolio analysis, and the selection is kept as you move between them',
            ]}
          />
        </div>
        <Panel title="Available now">
          <p className="text-sm text-muted">
            One dataset ships with Meridian: <span className="text-ink">fictional sample prices</span> for AAPL, NVDA and MSFT over 11 trading days. It exists for testing and is labeled fictional everywhere it appears.
          </p>
          <p className="mt-3 text-sm text-muted">
            You can analyze it today in <Link to="/research" className="text-link hover:underline">Research → Risk analysis</Link>.
          </p>
        </Panel>
      </div>
    </>
  );
}