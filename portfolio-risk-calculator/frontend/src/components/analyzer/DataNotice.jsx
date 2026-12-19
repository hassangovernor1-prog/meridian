import DataBadge from '../ui/DataBadge.jsx';
import { Notice } from '../ui/primitives.jsx';

/** Where the numbers came from, which dates they cover, and the assumptions behind them. */
export default function DataNotice({ report, nReturns, attribution }) {
  const live = report.sources.find((s) => s.source === 'twelvedata');
  const row = 'grid grid-cols-[9rem_1fr] gap-2 py-1';
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        {report.isFictional ? <DataBadge kind="sample" /> : <DataBadge kind="historical" label="Historical · adjusted closes" />}
      </div>
      {report.isFictional && (
        <Notice tone="warn">These prices were invented for testing. They don’t describe the real AAPL, NVDA or MSFT.</Notice>
      )}
      <dl className="divide-y divide-line/60">
        <div className={row}>
          <dt className="text-muted">Source</dt>
          <dd>{live ? `${attribution ?? 'Twelve Data'}, retrieved ${new Date(live.retrievedAt).toLocaleString()}` : 'data/sample/fictional_prices.csv'}</dd>
        </div>
        <div className={row}>
          <dt className="text-muted">Dates used</dt>
          <dd className="num">{report.effectiveStart} to {report.effectiveEnd} ({report.nPrices} trading days, {nReturns} daily returns)</dd>
        </div>
        {report.requestedYears !== null && (
          <div className={row}>
            <dt className="text-muted">Requested period</dt>
            <dd className="num">Last {report.requestedYears} year{report.requestedYears > 1 ? 's' : ''} (from {report.requestedStart})</dd>
          </div>
        )}
        <div className={row}>
          <dt className="text-muted">Dates left out</dt>
          <dd className="num">{report.droppedDates}</dd>
        </div>
      </dl>
      {report.warnings.length > 0 && (
        <Notice tone="warn">
          <ul className="list-disc space-y-1 pl-4">
            {report.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Notice>
      )}
      <div>
        <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Assumptions</h3>
        <ul className="list-disc space-y-1 pl-4 text-muted">
          <li>Weights stay constant: the portfolio is rebalanced to these weights at every close, with no trading costs or taxes. A buy-and-hold portfolio would drift and its risk would differ.</li>
          <li>Prices are adjusted for splits and dividends. Returns are simple daily returns.</li>
          <li>Annual figures use 252 trading days. Volatility is scaled by √252, which assumes independent daily returns. The annualized return is 252 × the mean daily return, not a compound growth rate.</li>
          <li>Variance and covariance use the sample formula, dividing by N − 1.</li>
        </ul>
      </div>
    </div>
  );
}