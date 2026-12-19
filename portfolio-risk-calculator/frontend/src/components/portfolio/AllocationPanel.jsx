import { useEffect, useState } from 'react';

import AllocationDonut from '../../charts/AllocationDonut.jsx';
import { setTargets } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { decimal, percent } from '../format.js';
import { Button, Notice, Stat, TextInput, cx } from '../ui/primitives.jsx';
import { T } from '../ui/table.js';

function driftClass(drift) {
  if (drift === null) return 'text-faint';
  return Math.abs(drift) >= 0.05 ? 'text-warn' : 'text-muted';
}

/** Actual allocation, concentration (from C) and target weights. */
export default function AllocationPanel({ portfolio, view }) {
  const { run } = useMeridian();
  const { allocation } = view;
  const tickers = [...new Set([...view.valuation.holdings.map((h) => h.ticker), ...Object.keys(portfolio.targets)])].sort();
  const [draft, setDraft] = useState({});
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setDraft(Object.fromEntries(tickers.map((t) => [t, portfolio.targets[t] !== undefined ? String(portfolio.targets[t]) : ''])));
    setMessage(null);
  }, [portfolio.id, portfolio.targets]); // eslint-disable-line react-hooks/exhaustive-deps

  const actual = Object.fromEntries((allocation?.slices ?? []).filter((s) => !s.isCash).map((s) => [s.name, s.weight]));
  const draftTotal = tickers.reduce((sum, t) => sum + (Number(draft[t]) || 0), 0);
  const save = async () => {
    const targets = {};
    for (const t of tickers) {
      const text = (draft[t] ?? '').trim();
      if (text !== '') targets[t] = Number(text);
    }
    const result = await run((s) => setTargets(s, portfolio.id, targets));
    setMessage(result.ok ? { tone: 'success', text: 'Targets saved.' } : { tone: 'error', text: result.error });
  };

  if (!allocation || allocation.slices.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">Record a deposit or a purchase to see the allocation.</p>;
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div>
          <p className="mb-3 text-xs text-muted">Weights by {allocation.basis}{allocation.basis === 'cost basis' ? ', because some holdings have no price' : ''}.</p>
          <AllocationDonut slices={allocation.slices} />
        </div>
        <div className="grid grid-cols-2 content-start gap-2">
          <Stat label="Largest holding" value={allocation.largest ? `${allocation.largest.ticker} ${percent(allocation.largest.weight, 1)}` : '—'} sub="Share of invested money" />
          <Stat label="Cash share" value={percent(allocation.cashWeight, 1)} sub={`Of total, by ${allocation.basis}`} />
          <Stat label="Herfindahl index" value={decimal(allocation.hhi, 3)} sub="Σ weight², 1 = one holding" />
          <Stat label="Effective holdings" value={decimal(allocation.effectiveN, 1)} sub="1 ÷ Herfindahl index" />
          <p className="col-span-2 text-[11px] leading-relaxed text-faint">
            The Herfindahl index adds up the squared weight of each holding (cash excluded). Equal weights across N holdings give 1/N, so the effective number of holdings is how many equal positions would be just as concentrated. Calculated by the C engine.
          </p>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Target allocation</h3>
        <div className={T.wrap}>
          <table className={T.table}>
            <thead>
              <tr>
                <th scope="col" className={T.th}>Holding</th>
                <th scope="col" className={T.th}>Target %</th>
                <th scope="col" className={T.th}>Actual</th>
                <th scope="col" className={T.th}>Drift</th>
              </tr>
            </thead>
            <tbody>
              {tickers.map((t) => {
                const target = draft[t]?.trim() ? Number(draft[t]) / 100 : null;
                const now = actual[t] ?? 0;
                const drift = target === null ? null : now - target;
                return (
                  <tr key={t}>
                    <th scope="row" className={`${T.rowHead} font-mono`}>{t}</th>
                    <td className={T.td}>
                      <TextInput type="number" min="0" max="100" step="any" aria-label={`Target for ${t} in percent`} value={draft[t] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [t]: e.target.value }))} className="ml-auto h-8 w-24! text-right" />
                    </td>
                    <td className={T.td}>{percent(now, 1)}</td>
                    <td className={cx(T.td, driftClass(drift))}>{drift === null ? '—' : `${drift >= 0 ? '+' : '−'}${Math.abs(drift * 100).toFixed(1)} pp`}</td>
                  </tr>
                );
              })}
              <tr>
                <th scope="row" className={T.rowHead}>Cash</th>
                <td className={`${T.td} ${draftTotal > 100 ? 'text-loss' : 'text-muted'}`}>{(100 - draftTotal).toFixed(2)}</td>
                <td className={T.td}>{percent(allocation.cashWeight, 1)}</td>
                <td className={cx(T.td, driftClass(allocation.cashWeight - (100 - draftTotal) / 100))}>
                  {`${allocation.cashWeight - (100 - draftTotal) / 100 >= 0 ? '+' : '−'}${Math.abs((allocation.cashWeight - (100 - draftTotal) / 100) * 100).toFixed(1)} pp`}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-faint">Cash target is whatever the stock targets leave. Drift of 5 points or more is highlighted. pp = percentage points.</p>
          <Button variant="primary" size="sm" onClick={save}>Save targets</Button>
        </div>
        {message && <Notice tone={message.tone} className="mt-2">{message.text}</Notice>}
      </div>
    </div>
  );
}