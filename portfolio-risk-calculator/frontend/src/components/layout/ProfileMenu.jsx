import { CircleUser, Download, FlaskConical, HardDrive, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { navigate } from '../../app/router.jsx';
import { addDemoPortfolio } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { exportState, importState } from '../../state/schema.js';
import Dialog from '../ui/Dialog.jsx';
import { Button, Notice } from '../ui/primitives.jsx';

function downloadBackup(state) {
  const blob = new Blob([exportState(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `meridian-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export default function ProfileMenu() {
  const { state, run, clearAll, storage } = useMeridian();
  const [open, setOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [message, setMessage] = useState(null);
  const menuRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !menuRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  async function onImport(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ tone: 'error', text: 'That file is larger than 5 MB, so it isn’t a Meridian backup.' });
      return;
    }
    const text = await file.text();
    const result = run(() => importState(text));
    setMessage(result.ok ? { tone: 'success', text: 'Backup restored.' } : { tone: 'error', text: `Import failed: ${result.error}` });
  }

  const item = 'flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-sm text-ink hover:bg-raised';

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-md border border-line px-2 py-1.5 text-sm text-muted hover:border-line-strong hover:text-ink"
      >
        <CircleUser className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Local profile</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-72 rounded-lg border border-line-strong bg-surface p-1.5 shadow-2xl shadow-black/50">
          <div className="border-b border-line px-2.5 pb-2.5 pt-1.5">
            <p className="text-sm font-medium">Local profile</p>
            <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
              <HardDrive className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {storage.label}. There’s no account, and nothing is sent to a server. Export a backup to keep a copy.
            </p>
          </div>
          <div className="py-1">
            <button role="menuitem" type="button" className={item} onClick={() => { downloadBackup(state); setOpen(false); }}>
              <Download className="size-4 text-muted" aria-hidden="true" /> Export backup (JSON)
            </button>
            <button role="menuitem" type="button" className={item} onClick={() => fileRef.current?.click()}>
              <Upload className="size-4 text-muted" aria-hidden="true" /> Import backup…
            </button>
            <button
              role="menuitem"
              type="button"
              className={item}
              onClick={() => {
                const result = run((s) => addDemoPortfolio(s));
                setOpen(false);
                if (result.ok) navigate('/portfolio');
                else setMessage({ tone: 'error', text: result.error });
              }}
            >
              <FlaskConical className="size-4 text-muted" aria-hidden="true" /> Add demo portfolio
            </button>
            <button role="menuitem" type="button" className={`${item} text-loss`} onClick={() => { setConfirmClear(true); setOpen(false); }}>
              <Trash2 className="size-4" aria-hidden="true" /> Delete all data…
            </button>
          </div>
        </div>
      )}
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onImport} />

      <Dialog open={confirmClear} title="Delete all data?" onClose={() => setConfirmClear(false)}>
        <p className="text-sm text-muted">
          This deletes every portfolio, transaction and watchlist entry saved in this browser. It can’t be undone. Export a backup first if you might want it back.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setConfirmClear(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => { clearAll(); setConfirmClear(false); setMessage({ tone: 'success', text: 'All data deleted.' }); }}>
            Delete everything
          </Button>
        </div>
      </Dialog>

      <Dialog open={message !== null} title={message?.tone === 'error' ? 'Something went wrong' : 'Done'} onClose={() => setMessage(null)}>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div className="mt-4 flex justify-end">
          <Button onClick={() => setMessage(null)}>OK</Button>
        </div>
      </Dialog>
    </div>
  );
}
