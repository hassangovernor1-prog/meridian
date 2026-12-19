import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { createPortfolio, deletePortfolio, renamePortfolio, setActivePortfolio } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { useToast } from '../ui/Toasts.jsx';
import Dialog from '../ui/Dialog.jsx';
import { Button, Field, Notice, Select, TextInput } from '../ui/primitives.jsx';

/** Switch, create, rename and delete portfolios. */
export default function PortfolioManager() {
  const { state, activePortfolio, run } = useMeridian();
  const toast = useToast();
  const [mode, setMode] = useState(null); // 'create' | 'rename' | 'delete'
  const [name, setName] = useState('');
  const [error, setError] = useState(null);

  const open = (next) => {
    setMode(next);
    setName(next === 'rename' ? activePortfolio.name : '');
    setError(null);
  };
  const submit = async (event) => {
    event.preventDefault();
    const result = await (mode === 'create' ? run((s) => createPortfolio(s, name)) : run((s) => renamePortfolio(s, activePortfolio.id, name)));
    if (result.ok) setMode(null);
    else setError(result.error);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select aria-label="Portfolio" value={state.activePortfolioId ?? ''} onChange={(e) => { const id = e.target.value; run((s) => setActivePortfolio(s, id)); }} className="w-56!">
        {state.portfolios.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </Select>
      <Button size="sm" onClick={() => open('create')}><Plus className="size-3.5" aria-hidden="true" /> New</Button>
      <Button size="sm" variant="ghost" onClick={() => open('rename')}><Pencil className="size-3.5" aria-hidden="true" /> Rename</Button>
      <Button size="sm" variant="ghost" onClick={() => open('delete')}><Trash2 className="size-3.5" aria-hidden="true" /> Delete</Button>

      <Dialog open={mode === 'create' || mode === 'rename'} title={mode === 'create' ? 'New portfolio' : 'Rename portfolio'} onClose={() => setMode(null)}>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="font-sans" required />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex justify-end gap-2">
            <Button onClick={() => setMode(null)}>Cancel</Button>
            <Button type="submit" variant="primary">{mode === 'create' ? 'Create' : 'Save'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={mode === 'delete'} title="Delete portfolio?" onClose={() => setMode(null)}>
        <p className="text-sm text-muted">
          “{activePortfolio?.name}” and its {activePortfolio?.transactions.length ?? 0} transactions will be deleted from this browser. This can’t be undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setMode(null)}>Cancel</Button>
          <Button variant="danger" onClick={async () => { const id = activePortfolio.id; setMode(null); const r = await run((s) => deletePortfolio(s, id)); if (!r.ok) toast.error(r.error); }}>Delete portfolio</Button>
        </div>
      </Dialog>
    </div>
  );
}