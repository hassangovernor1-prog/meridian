import { Briefcase, FlaskConical } from 'lucide-react';
import { useState } from 'react';

import { addDemoPortfolio, createPortfolio } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { Button, Field, Notice, Panel, TextInput } from '../ui/primitives.jsx';

/** Shown when there are no portfolios yet. */
export default function GetStarted() {
  const { run } = useMeridian();
  const [name, setName] = useState('My portfolio');
  const [error, setError] = useState(null);
  return (
    <Panel title="Get started" subtitle="Create a portfolio to start tracking your investments.">
      <div className="grid gap-6 md:grid-cols-2">
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const result = await run((s) => createPortfolio(s, name));
            setError(result.ok ? null : result.error);
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium"><Briefcase className="size-4 text-link" aria-hidden="true" /> Track your own investments</div>
          <p className="text-sm text-muted">Create a portfolio, then record deposits, purchases, sales and dividends. Meridian works out cost basis, profit and loss, and allocation.</p>
          <Field label="Portfolio name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="font-sans" required />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" variant="primary">Create portfolio</Button>
        </form>
        <div className="space-y-3 border-t border-line pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <div className="flex items-center gap-2 text-sm font-medium"><FlaskConical className="size-4 text-warn" aria-hidden="true" /> Or explore with demo data</div>
          <p className="text-sm text-muted">Adds a portfolio of invented transactions in fictional tickers (DEMO-A to DEMO-D) with made-up prices. It’s labeled “Demo” everywhere and can be deleted at any time.</p>
          <Button onClick={async () => { const r = await run((s) => addDemoPortfolio(s)); setError(r.ok ? null : r.error); }}>Add demo portfolio</Button>
        </div>
      </div>
    </Panel>
  );
}