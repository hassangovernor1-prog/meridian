import { Pencil } from 'lucide-react';

import { isoDate, money, percent, shares, signedMoney, signedPercent, tone } from '../format.js';
import DataBadge from '../ui/DataBadge.jsx';
import { Button } from '../ui/primitives.jsx';
import { T } from '../ui/table.js';

function PriceCell({ holding, onEdit }) {
  const { mark } = holding;
  return (
    <div className="flex items-center justify-end gap-2">
      {mark ? (
        <span className="flex flex-col items-end">
          <span>{money(mark.price)}</span>
          <span className="text-[10px] text-faint">{mark.source === 'demo' ? 'demo' : 'manual'} · {isoDate(mark.asOf)}</span>
        </span>
      ) : (
        <span className="text-faint">No price</span>
      )}
      <button type="button" onClick={onEdit} className="rounded p-1 text-faint hover:bg-raised hover:text-ink" aria-label={`Set price for ${holding.ticker}`}>
        <Pencil className="size-3.5" />
      </button>
    </div>
  );
}

/** Open positions, then closed ones (realized results only). */
export default function HoldingsTable({ valuation, weights, onTrade, onEditPrice }) {
  const { holdings, closed } = valuation;
  return (
    <div className="space-y-4">
      <div className={T.wrap}>
        <table className={T.table}>
          <thead>
            <tr>
              <th scope="col" className={T.th}>Holding</th>
              <th scope="col" className={T.th}>Shares</th>
              <th scope="col" className={T.th}>Avg cost</th>
              <th scope="col" className={T.th}>Cost basis</th>
              <th scope="col" className={T.th}>Price</th>
              <th scope="col" className={T.th}>Market value</th>
              <th scope="col" className={T.th}>Unrealized P/L</th>
              <th scope="col" className={T.th}>Realized P/L</th>
              <th scope="col" className={T.th} title="Share of the money invested in holdings, cash excluded">% of invested</th>
              <th scope="col" className={T.th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((h) => (
              <tr key={h.ticker} className="hover:bg-raised/40">
                <th scope="row" className={`${T.rowHead} font-mono`}>{h.ticker}</th>
                <td className={T.td}>{shares(h.shares)}</td>
                <td className={T.td}>{money(h.averageCost)}</td>
                <td className={T.td}>{money(h.costBasis)}</td>
                <td className={T.td}><PriceCell holding={h} onEdit={() => onEditPrice(h.ticker)} /></td>
                <td className={T.td}>{money(h.marketValue)}</td>
                <td className={`${T.td} ${tone(h.unrealizedPnL)}`}>
                  {h.unrealizedPnL === null ? '—' : (
                    <span className="flex flex-col items-end">
                      <span>{signedMoney(h.unrealizedPnL)}</span>
                      <span className="text-[11px]">{signedPercent(h.unrealizedReturn)}</span>
                    </span>
                  )}
                </td>
                <td className={`${T.td} ${tone(h.realizedPnL)}`}>{signedMoney(h.realizedPnL)}</td>
                <td className={T.td}>{percent(weights?.[h.ticker] ?? null, 1)}</td>
                <td className={T.td}>
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => onTrade('BUY', h.ticker)}>Buy</Button>
                    <Button size="sm" variant="ghost" onClick={() => onTrade('SELL', h.ticker)}>Sell</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {closed.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Closed positions</h3>
          <div className={T.wrap}>
            <table className={T.table}>
              <thead>
                <tr>
                  <th scope="col" className={T.th}>Holding</th>
                  <th scope="col" className={T.th}>Realized P/L</th>
                  <th scope="col" className={T.th}>Dividends</th>
                  <th scope="col" className={T.th}>Fees paid</th>
                </tr>
              </thead>
              <tbody>
                {closed.map((c) => (
                  <tr key={c.ticker}>
                    <th scope="row" className={`${T.rowHead} font-mono`}>{c.ticker}</th>
                    <td className={`${T.td} ${tone(c.realizedPnL)}`}>{signedMoney(c.realizedPnL)}</td>
                    <td className={T.td}>{money(c.dividends)}</td>
                    <td className={T.td}>{money(c.fees)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {holdings.some((h) => h.mark?.source === 'demo') && <DataBadge kind="demo" label="Prices in this portfolio are fictional demo values" />}
    </div>
  );
}