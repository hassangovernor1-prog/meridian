// Historical risk analysis of a fixed-weight portfolio. Every statistic is
// calculated by the C engine (WebAssembly); this component gathers inputs,
// asks before rescaling weights, and lays out the results.

import { Suspense, lazy, useState } from 'react';

import CorrelationHeatmap from '../../charts/CorrelationHeatmap.jsx';
import { DEFAULT_YEARS, alignSeries } from '../../data/align.js';
import { SUPPORTED_TICKERS, fetchLiveSeries, loadSampleSeries } from '../../data/sources.js';
import { analyzePortfolio, normalizeWeights, validateWeights } from '../../engine/riskEngine.js';
import { percentInput } from '../format.js';
import { Notice, Panel } from '../ui/primitives.jsx';
import AnalyzerForm from './AnalyzerForm.jsx';
import DataNotice from './DataNotice.jsx';
import ResultsTable from './ResultsTable.jsx';
import RiskSummary from './RiskSummary.jsx';
import WeightConsent from './WeightConsent.jsx';

// The chart library is large, so it loads only once there are results to show.
const CumulativeReturnsChart = lazy(() => import('../../charts/CumulativeReturnsChart.jsx'));
const AllocationDonut = lazy(() => import('../../charts/AllocationDonut.jsx'));
const chartFallback = <p className="py-10 text-center text-sm text-muted">Loading chart…</p>;

const INITIAL_FORM = {
  source: 'sample',
  years: DEFAULT_YEARS,
  selected: { AAPL: true, NVDA: true, MSFT: true },
  weights: { AAPL: '40', NVDA: '30', MSFT: '30' },
  riskFree: '',
};

class InputError extends Error {}

/** Turns the typed form values into numbers, or throws a message for the user. */
function readInputs(form) {
  const tickers = SUPPORTED_TICKERS.filter((t) => form.selected[t]);
  if (tickers.length === 0) throw new InputError('Select at least one stock.');

  const percents = tickers.map((t) => {
    const text = String(form.weights[t] ?? '').trim();
    if (text === '') throw new InputError(`Enter a weight for ${t}.`);
    const value = Number(text);
    if (!Number.isFinite(value)) throw new InputError(`The weight for ${t} must be a number.`);
    if (value < 0) throw new InputError(`Weights can’t be negative. Check ${t}.`);
    return value;
  });
  if (percents.every((p) => p === 0)) throw new InputError('At least one weight must be greater than 0.');

  let riskFreeRate = null;
  const rfText = form.riskFree.trim();
  if (rfText !== '') {
    const rf = Number(rfText);
    if (!Number.isFinite(rf) || rf < -10 || rf > 50) {
      throw new InputError('Enter the risk-free rate as an annual percentage between −10 and 50, for example 4.');
    }
    riskFreeRate = rf / 100;
  }
  return { tickers, percents, weights: percents.map((p) => p / 100), riskFreeRate, source: form.source, years: form.years };
}

export default function RiskAnalyzer() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null); // Inputs waiting for consent to rescale
  const [result, setResult] = useState(null);

  const updateForm = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setPending(null);
  };

  async function run(inputs) {
    setBusy(true);
    setError(null);
    try {
      const series = inputs.source === 'live' ? await fetchLiveSeries(inputs.tickers, inputs.years) : loadSampleSeries(inputs.tickers);
      const aligned = alignSeries(series, { years: inputs.source === 'live' ? inputs.years : null });
      const analysis = await analyzePortfolio({ tickers: aligned.tickers, prices: aligned.prices, weights: inputs.weights, riskFreeRate: inputs.riskFreeRate });
      setResult({ aligned, analysis, attribution: inputs.source === 'live' ? 'Twelve Data' : null });
    } catch (err) {
      setResult(null);
      setError(err.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit() {
    setError(null);
    setPending(null);
    let inputs;
    try {
      inputs = readInputs(form);
    } catch (err) {
      setError(err.message);
      return;
    }
    const check = await validateWeights(inputs.weights);
    if (!check.ok) {
      // Inputs are already nonnegative numbers, so the only remaining
      // problem is the total. Ask before changing anything.
      setPending(inputs);
      return;
    }
    await run(inputs);
  }

  async function acceptRescale() {
    const inputs = pending;
    setPending(null);
    try {
      const weights = await normalizeWeights(inputs.weights);
      setForm((current) => ({
        ...current,
        weights: { ...current.weights, ...Object.fromEntries(inputs.tickers.map((t, i) => [t, percentInput(weights[i])])) },
      }));
      await run({ ...inputs, weights });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
      <div className="space-y-3">
        <Panel title="Inputs" subtitle="Constant weights, daily returns">
          <AnalyzerForm form={form} tickers={SUPPORTED_TICKERS} busy={busy} onChange={updateForm} onSubmit={handleSubmit} />
        </Panel>
        {pending && (
          <WeightConsent totalPercent={pending.percents.reduce((sum, p) => sum + p, 0)} onAccept={acceptRescale} onCancel={() => setPending(null)} />
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </div>

      <div className="min-w-0 space-y-4" aria-live="polite">
        {result ? (
          <>
            <RiskSummary portfolio={result.analysis.portfolio} />
            <Panel title={`Cumulative return since ${result.aligned.dates[0]}`} subtitle="The portfolio line assumes the weights are restored every day.">
              <Suspense fallback={chartFallback}>
                <CumulativeReturnsChart dates={result.aligned.dates} analysis={result.analysis} />
              </Suspense>
            </Panel>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Weights">
                <Suspense fallback={chartFallback}>
                  <AllocationDonut slices={result.analysis.assets.map((a) => ({ name: a.ticker, value: a.weight, weight: a.weight }))} />
                </Suspense>
              </Panel>
              <Panel title="Correlation of daily returns">
                <CorrelationHeatmap tickers={result.aligned.tickers} correlation={result.analysis.correlation} note={result.analysis.correlationNote} />
              </Panel>
            </div>
            <Panel title="By stock">
              <ResultsTable analysis={result.analysis} />
            </Panel>
            <Panel title="About this data">
              <DataNotice report={result.aligned.report} nReturns={result.analysis.nReturns} attribution={result.attribution} />
            </Panel>
          </>
        ) : (
          <Panel title="How it works">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>Choose the price data and the stocks to include.</li>
              <li>Enter each stock’s weight in percent. They must add up to 100%.</li>
              <li>Optionally enter a risk-free rate to get the Sharpe ratio.</li>
            </ol>
            <p className="mt-3 text-sm text-muted">The calculations run in your browser with the C engine compiled to WebAssembly. Nothing about your portfolio is sent to a server.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}