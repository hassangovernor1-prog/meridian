import { PERIOD_YEARS } from '../data/align.js';

/**
 * Inputs for the analysis. `form` holds the raw text the user typed;
 * AnalyzerPage turns it into numbers and validates it.
 */
export default function PortfolioForm({ form, tickers, busy, onChange, onSubmit }) {
  const selected = tickers.filter((t) => form.selected[t]);
  // Running total for display only. The engine makes the real check.
  const total = selected.reduce((sum, t) => sum + (Number(form.weights[t]) || 0), 0);
  const totalOk = Math.abs(total - 100) < 1e-4;
  const isSample = form.source === 'sample';

  const setWeight = (ticker, value) => onChange({ weights: { ...form.weights, [ticker]: value } });
  const toggle = (ticker) => onChange({ selected: { ...form.selected, [ticker]: !form.selected[ticker] } });

  return (
    <form
      className="card form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <fieldset>
        <legend>Price data</legend>
        <label className="choice">
          <input type="radio" name="source" checked={isSample} onChange={() => onChange({ source: 'sample' })} />
          Fictional sample data (11 trading days, for testing)
        </label>
        <label className="choice">
          <input type="radio" name="source" checked={!isSample} onChange={() => onChange({ source: 'live' })} />
          Live historical data (adjusted closes from Twelve Data)
        </label>
        <label className="field">
          Period
          <select
            value={form.years}
            disabled={isSample}
            onChange={(event) => onChange({ years: Number(event.target.value) })}
          >
            {PERIOD_YEARS.map((y) => (
              <option key={y} value={y}>
                Last {y} year{y > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </label>
        {isSample && <p className="hint">The sample file covers its own fixed dates, so the period doesn’t apply.</p>}
      </fieldset>

      <fieldset>
        <legend>Holdings</legend>
        <table className="weights">
          <thead>
            <tr>
              <th scope="col">Include</th>
              <th scope="col">Weight (%)</th>
            </tr>
          </thead>
          <tbody>
            {tickers.map((ticker) => (
              <tr key={ticker}>
                <td>
                  <label className="choice">
                    <input type="checkbox" checked={!!form.selected[ticker]} onChange={() => toggle(ticker)} />
                    {ticker}
                  </label>
                </td>
                <td>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    aria-label={`${ticker} weight in percent`}
                    value={form.weights[ticker]}
                    disabled={!form.selected[ticker]}
                    onChange={(event) => setWeight(ticker, event.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={totalOk ? 'total ok' : 'total warn'} aria-live="polite">
          Total: {total.toFixed(2)}% {totalOk ? '' : '(weights must add up to 100%)'}
        </p>
      </fieldset>

      <label className="field">
        Risk-free rate (annual %, optional, used for the Sharpe ratio)
        <input
          type="number"
          inputMode="decimal"
          step="any"
          placeholder="for example 4"
          value={form.riskFree}
          onChange={(event) => onChange({ riskFree: event.target.value })}
        />
      </label>

      <button type="submit" disabled={busy}>
        {busy ? 'Calculating…' : 'Analyze portfolio'}
      </button>
    </form>
  );
}
