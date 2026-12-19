import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { isoDate } from '../components/format.js';
import DataBadge from '../components/ui/DataBadge.jsx';
import Planned from '../components/ui/Planned.jsx';
import { Button, Notice, PageHeader, Panel, TextInput } from '../components/ui/primitives.jsx';
import { T } from '../components/ui/table.js';
import { addToWatchlist, removeFromWatchlist } from '../state/actions.js';
import { useMeridian } from '../state/MeridianProvider.jsx';

export default function MarketsPage() {
  const { state, run } = useMeridian();
  const [ticker, setTicker] = useState('');
  const [error, setError] = useState(null);

  const add = async (event) => {
    event.preventDefault();
    const result = await run((s) => addToWatchlist(s, ticker));
    if (result.ok) setTicker('');
    setError(result.ok ? null : result.error);
  };

  return (
    <>
      <PageHeader title="Markets" description="Research individual stocks and keep a watchlist." badges={<DataBadge kind="none" label="Live quotes not connected" />} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Panel title="Watchlist" subtitle="Saved on this device">
          <form onSubmit={add} className="flex gap-2">
            <TextInput value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="Ticker, e.g. SPY" aria-label="Ticker to add" className="font-mono uppercase" spellCheck={false} />
            <Button type="submit" variant="primary">Add</Button>
          </form>
          {error && <Notice tone="error" className="mt-2">{error}</Notice>}
          {state.watchlist.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No tickers yet.</p>
          ) : (
            <div className={`${T.wrap} mt-3`}>
              <table className={T.table}>
                <thead>
                  <tr>
                    <th scope="col" className={T.th}>Ticker</th>
                    <th scope="col" className={T.th}>Last price</th>
                    <th scope="col" className={T.th}>Day change</th>
                    <th scope="col" className={T.th}>Added</th>
                    <th scope="col" className={T.th}><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {state.watchlist.map((w) => (
                    <tr key={w.ticker}>
                      <th scope="row" className={`${T.rowHead} font-mono`}>{w.ticker}</th>
                      <td className={`${T.td} text-faint`}>—</td>
                      <td className={`${T.td} text-faint`}>—</td>
                      <td className={`${T.td} text-muted`}>{w.addedAt ? isoDate(w.addedAt.slice(0, 10)) : '—'}</td>
                      <td className={T.td}>
                        <button type="button" onClick={async () => { const r = await run((s) => removeFromWatchlist(s, w.ticker)); setError(r.ok ? null : r.error); }} className="rounded p-1 text-faint hover:bg-raised hover:text-loss" aria-label={`Remove ${w.ticker}`}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-[11px] text-faint">Prices stay blank until quotes are connected. Meridian never fills them with estimates.</p>
        </Panel>

        <div className="space-y-4">
          <Planned
            title="Stock research"
            phase="Phase 2"
            items={[
              'Search by ticker or company name',
              'Price charts: 1 day to 5 years, split- and dividend-adjusted',
              'Historical returns and volatility, calculated by the C engine',
              'Quotes and daily change for the watchlist, labeled live, delayed or end-of-day',
            ]}
          />
          <Panel title="Data provider notes">
            <ul className="list-disc space-y-1.5 pl-4 text-sm text-muted">
              <li>The server already fetches adjusted daily closes from Twelve Data (<span className="font-mono text-xs">/api/history</span>) once an API key is set.</li>
              <li>Twelve Data’s free Basic plan includes US stock quotes and daily history, limited to 800 credits a day and 8 a minute.</li>
              <li>Company profiles (sector, description) need the paid Grow plan, so they’ll appear only if that plan is used.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}