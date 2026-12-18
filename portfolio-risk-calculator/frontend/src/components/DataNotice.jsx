/** Where the numbers came from, which dates they cover, and the assumptions behind them. */
export default function DataNotice({ report, nReturns, attribution }) {
  const live = report.sources.find((s) => s.source === 'twelvedata');
  return (
    <section className="card" aria-labelledby="data-notice-title">
      <h2 id="data-notice-title">About this data</h2>
      {report.isFictional && (
        <p className="notice fictional" role="note">
          <strong>Fictional sample data.</strong> These prices were invented for testing. They don’t describe the real
          AAPL, NVDA or MSFT.
        </p>
      )}
      <dl className="facts">
        <dt>Source</dt>
        <dd>
          {live
            ? `${attribution ?? 'Twelve Data'}, retrieved ${new Date(live.retrievedAt).toLocaleString()}`
            : 'data/sample/fictional_prices.csv'}
        </dd>
        <dt>Dates used</dt>
        <dd>
          {report.effectiveStart} to {report.effectiveEnd} ({report.nPrices} trading days, {nReturns} daily returns)
        </dd>
        {report.requestedYears !== null && (
          <>
            <dt>Requested period</dt>
            <dd>
              Last {report.requestedYears} year{report.requestedYears > 1 ? 's' : ''} (from {report.requestedStart})
            </dd>
          </>
        )}
        <dt>Dates left out</dt>
        <dd>{report.droppedDates}</dd>
      </dl>
      {report.warnings.length > 0 && (
        <ul className="notice warn">
          {report.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <h3>Assumptions</h3>
      <ul>
        <li>
          Weights stay constant for the whole period. That means the portfolio is rebalanced back to these weights at
          every close, with no trading costs or taxes. A buy-and-hold portfolio would drift and its risk would differ.
        </li>
        <li>Prices are adjusted for splits and dividends. Returns are simple daily returns.</li>
        <li>
          Annual figures use 252 trading days. Volatility is scaled by √252, which assumes daily returns are independent.
          The annualized return is 252 × the mean daily return, not a compound growth rate.
        </li>
        <li>Variance and covariance use the sample formula, dividing by N − 1.</li>
      </ul>
    </section>
  );
}
