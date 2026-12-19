import { PERIOD_YEARS } from '../../data/align.js';
import { Button, Field, Select, TextInput, cx } from '../ui/primitives.jsx';

/**
 * Inputs for the risk analysis. `form` holds the raw text the user typed;
 * RiskAnalyzer turns it into numbers and validates it.
 */
export default function AnalyzerForm({ form, tickers, busy, onChange, onSubmit }) {
  const selected = tickers.filter((t) => form.selected[t]);
  // Running total for display only. The engine makes the real check.
  const total = selected.reduce((sum, t) => sum + (Number(form.weights[t]) || 0), 0);
  const totalOk = Math.abs(total - 100) < 1e-4;
  const isSample = form.source === 'sample';

  const setWeight = (ticker, value) => onChange({ weights: { ...form.weights, [ticker]: value } });
  const toggle = (ticker) => onChange({ selected: { ...form.selected, [ticker]: !form.selected[ticker] } });
  const radio = 'flex items-start gap-2 text-sm text-ink';

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-medium text-muted">Price data</legend>
        <label className={radio}>
          <input type="radio" name="source" className="mt-1 accent-accent" checked={isSample} onChange={() => onChange({ source: 'sample' })} />
          <span>Fictional sample data <span className="text-faint">(11 trading days, for testing)</span></span>
        </label>
        <label className={radio}>
          <input type="radio" name="source" className="mt-1 accent-accent" checked={!isSample} onChange={() => onChange({ source: 'live' })} />
          <span>Historical adjusted closes <span className="text-faint">(Twelve Data)</span></span>
        </label>
      </fieldset>

      <Field label="Period" hint={isSample ? 'The sample file has its own fixed dates.' : undefined}>
        <Select value={form.years} disabled={isSample} onChange={(e) => onChange({ years: Number(e.target.value) })}>
          {PERIOD_YEARS.map((y) => (
            <option key={y} value={y}>
              Last {y} year{y > 1 ? 's' : ''}
            </option>
          ))}
        </Select>
      </Field>

      <fieldset>
        <legend className="mb-2 text-xs font-medium text-muted">Holdings and weights (%)</legend>
        <div className="space-y-2">
          {tickers.map((ticker) => (
            <div key={ticker} className="flex items-center gap-3">
              <label className="flex w-24 items-center gap-2 text-sm">
                <input type="checkbox" className="accent-accent" checked={!!form.selected[ticker]} onChange={() => toggle(ticker)} />
                <span className="font-mono">{ticker}</span>
              </label>
              <TextInput
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                aria-label={`${ticker} weight in percent`}
                value={form.weights[ticker]}
                disabled={!form.selected[ticker]}
                onChange={(event) => setWeight(ticker, event.target.value)}
              />
            </div>
          ))}
        </div>
        <p className={cx('num mt-2 text-xs font-medium', totalOk ? 'text-gain' : 'text-warn')} aria-live="polite">
          Total {total.toFixed(2)}% {totalOk ? '' : '· must add up to 100%'}
        </p>
      </fieldset>

      <Field label="Risk-free rate (annual %, optional)" hint="Used only for the Sharpe ratio.">
        <TextInput
          type="number"
          inputMode="decimal"
          step="any"
          placeholder="for example 4"
          value={form.riskFree}
          onChange={(event) => onChange({ riskFree: event.target.value })}
        />
      </Field>

      <Button type="submit" variant="primary" className="w-full" disabled={busy}>
        {busy ? 'Calculating…' : 'Analyze portfolio'}
      </Button>
    </form>
  );
}