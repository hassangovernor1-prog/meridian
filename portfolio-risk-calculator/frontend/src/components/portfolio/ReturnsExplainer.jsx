/** Plain-language description of every portfolio figure. */
export default function ReturnsExplainer() {
  const term = 'font-medium text-ink';
  return (
    <details className="group rounded-lg border border-line bg-surface">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-ink marker:hidden">
        <span className="mr-2 inline-block text-muted transition-transform group-open:rotate-90">›</span>
        How Meridian calculates these figures
      </summary>
      <div className="space-y-2 border-t border-line px-4 py-3 text-sm text-muted">
        <p><span className={term}>Cost basis</span> uses first-in, first-out (FIFO) lots, the default method US brokers use for stocks. A sale uses up the oldest shares first. Buy fees are added to the shares’ cost; sell fees are taken off the sale proceeds.</p>
        <p><span className={term}>Realized P/L</span> is sale proceeds minus the FIFO cost of the shares sold. <span className={term}>Unrealized P/L</span> is market value minus the cost of the shares still held.</p>
        <p><span className={term}>Total P/L</span> is total value (cash plus holdings) minus net contributions (deposits minus withdrawals). It always equals unrealized + realized P/L + dividends + interest.</p>
        <p><span className={term}>Total return</span> is total P/L divided by net contributions. It’s a simple return: it doesn’t account for when money was added, so a large recent deposit dilutes it. A time-weighted return, which removes that effect, needs a daily value history and will be added with market data.</p>
        <p><span className={term}>Prices</span> are typed in by you (labeled “manual”) until live quotes are connected. Totals that need prices stay blank until every holding has one, so a missing price never looks like a loss.</p>
        <p>Records must describe a possible history: cash can’t go below zero and you can’t sell shares you didn’t hold on that date. Transactions on the same date apply in the order you entered them.</p>
      </div>
    </details>
  );
}