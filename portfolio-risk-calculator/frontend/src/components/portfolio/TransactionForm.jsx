import { useEffect, useState } from 'react';

import { TRANSACTION_TYPES, TYPE_LABELS, todayIso } from '../../portfolio/ledger.js';
import { addTransaction } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { money, signedMoney, tone } from '../format.js';
import { Button, Field, Notice, TextInput, cx } from '../ui/primitives.jsx';

const NEEDS_TICKER = new Set(['BUY', 'SELL', 'DIVIDEND']);
const IS_TRADE = new Set(['BUY', 'SELL']);
const EMPTY = { ticker: '', shares: '', price: '', fee: '', amount: '', note: '' };

/** Number from a text field, or NaN when it is empty or not a number. */
const num = (text) => (String(text).trim() === '' ? Number.NaN : Number(text));

/**
 * Records one transaction. `prefill` ({ type, ticker, nonce }) is set by the
 * Buy and Sell buttons in the holdings table.
 */
export default function TransactionForm({ portfolio, heldTickers, prefill }) {
  const { run } = useMeridian();
  const [type, setType] = useState('BUY');
  const [date, setDate] = useState(todayIso());
  const [fields, setFields] = useState(EMPTY);
  const [fund, setFund] = useState(false);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setType(prefill.type);
    setFields((f) => ({ ...EMPTY, ticker: prefill.ticker ?? f.ticker }));
    setMessage(null);
  }, [prefill]);

  const set = (name) => (event) => setFields((f) => ({ ...f, [name]: event.target.value }));

  const shares = num(fields.shares);
  const price = num(fields.price);
  const fee = fields.fee.trim() === '' ? 0 : num(fields.fee);
  const amount = num(fields.amount);
  let cashChange = null;
  if (IS_TRADE.has(type) && shares > 0 && price > 0 && fee >= 0) cashChange = type === 'BUY' ? -(shares * price + fee) : shares * price - fee;
  else if (!IS_TRADE.has(type) && amount > 0) cashChange = type === 'WITHDRAWAL' ? -amount : amount;

  async function submit(event) {
    event.preventDefault();
    const input = { type, date, note: fields.note };
    if (NEEDS_TICKER.has(type)) input.ticker = fields.ticker;
    if (IS_TRADE.has(type)) Object.assign(input, { shares, price, fee });
    else input.amount = amount;
    setBusy(true);
    const result = await run((s) => addTransaction(s, portfolio.id, input, { fundWithDeposit: fund && type === 'BUY' }));
    setBusy(false);
    if (result.ok) {
      setMessage({ tone: 'success', text: `${TYPE_LABELS[type]} recorded.` });
      setFields((f) => ({ ...EMPTY, ticker: IS_TRADE.has(type) || type === 'DIVIDEND' ? f.ticker : '' }));
    } else {
      setMessage({ tone: 'error', text: result.error });
    }
  }

  return (
    <form onSubmit={submit} className="@container max-w-2xl space-y-3" aria-label="Record a transaction">
      <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-3 gap-1 rounded-md border border-line bg-canvas p-1 @lg:grid-cols-6">
        {TRANSACTION_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => {
              setType(t);
              setMessage(null);
            }}
            className={cx('rounded px-2 py-1.5 text-xs font-medium transition-colors', type === t ? 'bg-raised text-ink shadow-sm' : 'text-muted hover:text-ink')}
          >
            {TYPE_LABELS[t]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <TextInput type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        {NEEDS_TICKER.has(type) && (
          <Field label="Ticker">
            <TextInput
              list="held-tickers"
              value={fields.ticker}
              onChange={set('ticker')}
              placeholder="AAPL"
              autoCapitalize="characters"
              spellCheck={false}
              className="font-mono uppercase"
              required
            />
          </Field>
        )}
      </div>
      <datalist id="held-tickers">
        {heldTickers.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      {IS_TRADE.has(type) ? (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Shares">
            <TextInput type="number" inputMode="decimal" min="0" step="any" value={fields.shares} onChange={set('shares')} required />
          </Field>
          <Field label="Price / share">
            <TextInput type="number" inputMode="decimal" min="0" step="any" value={fields.price} onChange={set('price')} required />
          </Field>
          <Field label="Fee">
            <TextInput type="number" inputMode="decimal" min="0" step="any" value={fields.fee} onChange={set('fee')} placeholder="0" />
          </Field>
        </div>
      ) : (
        <Field label={type === 'DIVIDEND' ? 'Cash received' : 'Amount'}>
          <TextInput type="number" inputMode="decimal" min="0" step="any" value={fields.amount} onChange={set('amount')} required />
        </Field>
      )}

      <Field label="Note (optional)">
        <TextInput value={fields.note} onChange={set('note')} maxLength={200} className="font-sans" />
      </Field>

      {type === 'BUY' && (
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" className="mt-0.5 accent-accent" checked={fund} onChange={(e) => setFund(e.target.checked)} />
          <span>If there isn’t enough cash on that date, also record a deposit for exactly the amount missing.</span>
        </label>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
        <div className="text-xs text-muted">
          Cash change <span className={cx('num ml-1 font-medium', tone(cashChange))}>{cashChange === null ? money(null) : signedMoney(cashChange)}</span>
        </div>
        <Button type="submit" variant="primary" disabled={busy}>
          Record {TYPE_LABELS[type].toLowerCase()}
        </Button>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </form>
  );
}