import { useEffect, useState } from 'react';

import { todayIso } from '../../portfolio/ledger.js';
import { clearPrice, setManualPrice } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import Dialog from '../ui/Dialog.jsx';
import { Button, Field, Notice, TextInput } from '../ui/primitives.jsx';

/** Lets the user type a price for a holding until live quotes are connected. */
export default function PriceDialog({ portfolio, ticker, onClose }) {
  const { run } = useMeridian();
  const mark = ticker ? portfolio.priceMarks[ticker] : null;
  const [price, setPrice] = useState('');
  const [asOf, setAsOf] = useState(todayIso());
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ticker) return;
    setPrice(mark && mark.source === 'manual' ? String(mark.price) : '');
    setAsOf(mark?.source === 'manual' ? mark.asOf : todayIso());
    setError(null);
  }, [ticker]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (event) => {
    event.preventDefault();
    const result = await run((s) => setManualPrice(s, portfolio.id, ticker, { price: price.trim() === '' ? Number.NaN : Number(price), asOf }));
    if (result.ok) onClose();
    else setError(result.error);
  };

  return (
    <Dialog open={ticker !== null} title={`Price for ${ticker ?? ''}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <p className="text-sm text-muted">
          Live quotes aren’t connected yet, so enter the latest price yourself, for example from your broker. Meridian labels it as a manual price wherever it’s used.
        </p>
        {mark?.source === 'demo' && <Notice tone="warn">This holding uses a fictional demo price.</Notice>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price per share (USD)">
            <TextInput type="number" inputMode="decimal" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </Field>
          <Field label="Price date">
            <TextInput type="date" value={asOf} max={todayIso()} onChange={(e) => setAsOf(e.target.value)} required />
          </Field>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-between gap-2 pt-1">
          <Button
            variant="ghost"
            disabled={!mark}
            onClick={async () => {
              const result = await run((s) => clearPrice(s, portfolio.id, ticker));
              if (result.ok) onClose();
              else setError(result.error);
            }}
          >
            Remove price
          </Button>
          <div className="flex gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary">Save price</Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}