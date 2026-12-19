import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { TYPE_LABELS, sortTransactions } from '../../portfolio/ledger.js';
import { deleteTransaction } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { isoDate, money, shares, signedMoney, tone } from '../format.js';
import { Button, Notice } from '../ui/primitives.jsx';
import { T } from '../ui/table.js';

/** The cash a transaction added (+) or took out (−). */
export function cashEffect(t) {
  switch (t.type) {
    case 'BUY':
      return -(t.shares * t.price + t.fee);
    case 'SELL':
      return t.shares * t.price - t.fee;
    case 'WITHDRAWAL':
      return -t.amount;
    default:
      return t.amount;
  }
}

/** Newest first. `limit` shows only the most recent ones (Overview). */
export default function TransactionTable({ portfolio, limit, allowDelete = true }) {
  const { run } = useMeridian();
  const [confirming, setConfirming] = useState(null);
  const [error, setError] = useState(null);
  const rows = sortTransactions(portfolio.transactions).reverse().slice(0, limit ?? undefined);

  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted">No transactions yet.</p>;

  const remove = async (id) => {
    const result = await run((s) => deleteTransaction(s, portfolio.id, id));
    setConfirming(null);
    setError(result.ok ? null : result.error);
  };

  return (
    <div className="space-y-2">
      {error && <Notice tone="error">{error}</Notice>}
      <div className={T.wrap}>
        <table className={T.table}>
          <thead>
            <tr>
              <th scope="col" className={T.th}>Date</th>
              <th scope="col" className={`${T.th} text-left!`}>Type</th>
              <th scope="col" className={`${T.th} text-left!`}>Ticker</th>
              <th scope="col" className={T.th}>Shares</th>
              <th scope="col" className={T.th}>Price</th>
              <th scope="col" className={T.th}>Fee</th>
              <th scope="col" className={T.th}>Cash</th>
              {!limit && <th scope="col" className={`${T.th} text-left!`}>Note</th>}
              {allowDelete && <th scope="col" className={T.th}><span className="sr-only">Delete</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const effect = cashEffect(t);
              return (
                <tr key={t.id} className="hover:bg-raised/40">
                  <td className={T.td}>{isoDate(t.date)}</td>
                  <td className={`${T.td} text-left!`}>{TYPE_LABELS[t.type]}</td>
                  <td className={`${T.td} text-left! font-mono`}>{t.ticker ?? ''}</td>
                  <td className={T.td}>{t.shares !== undefined ? shares(t.shares) : ''}</td>
                  <td className={T.td}>{t.price !== undefined ? money(t.price) : ''}</td>
                  <td className={T.td}>{t.fee ? money(t.fee) : ''}</td>
                  <td className={`${T.td} ${tone(effect)}`}>{signedMoney(effect)}</td>
                  {!limit && <td className={`${T.td} text-left! max-w-48 truncate text-muted`} title={t.note}>{t.note}</td>}
                  {allowDelete && (
                    <td className={T.td}>
                      {confirming === t.id ? (
                        <span className="flex justify-end gap-1">
                          <Button size="sm" variant="danger" onClick={() => remove(t.id)}>Delete</Button>
                          <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>Keep</Button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => setConfirming(t.id)} className="rounded p-1 text-faint hover:bg-raised hover:text-loss" aria-label={`Delete ${TYPE_LABELS[t.type]} on ${t.date}`}>
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}