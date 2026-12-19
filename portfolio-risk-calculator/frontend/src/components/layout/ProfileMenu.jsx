import { AnimatePresence, motion } from 'motion/react';
import { CircleUser, Download, FlaskConical, HardDrive, LogOut, Settings, ShieldCheck, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { navigate } from '../../app/router.jsx';
import { displayNameOf, useAccount } from '../../auth/AccountProvider.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { addDemoPortfolio, importPortfolios } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { exportState, importState } from '../../state/schema.js';
import { useToast } from '../ui/Toasts.jsx';

export function downloadBackup(state) {
  const blob = new Blob([exportState(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `meridian-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/** Reads a backup file and adds its portfolios (with new ids) to the current data. */
export async function importBackupFile(file, run) {
  if (file.size > MAX_IMPORT_BYTES) return { ok: false, error: 'That file is larger than 5 MB, so it isn’t a Meridian backup.' };
  const text = await file.text();
  let parsed;
  try {
    parsed = importState(text);
  } catch (error) {
    return { ok: false, error: error.message };
  }
  return run((s) => importPortfolios(s, parsed.portfolios, parsed.watchlist));
}

export default function ProfileMenu() {
  const { state, run } = useMeridian();
  const account = useAccount();
  const auth = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const fileRef = useRef(null);
  const device = account.mode === 'device';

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
    setOpen(false);
    const result = await importBackupFile(file, run);
    if (result.ok) toast.success(`Imported ${result.value.count} portfolio${result.value.count === 1 ? '' : 's'}.`);
    else toast.error(`Import failed: ${result.error}`);
  }

  const item = 'flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-sm text-ink transition-colors hover:bg-raised';

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-md border border-line px-2 py-1.5 text-sm text-muted transition-colors hover:border-line-strong hover:text-ink"
      >
        <CircleUser className="size-4" aria-hidden="true" />
        <span className="hidden max-w-36 truncate sm:inline">{displayNameOf(account)}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="absolute right-0 z-40 mt-2 w-72 origin-top-right rounded-lg border border-line-strong bg-surface p-1.5 shadow-2xl shadow-black/50"
          >
            <div className="border-b border-line px-2.5 pb-2.5 pt-1.5">
              {device ? (
                <>
                  <p className="text-sm font-medium text-warn">Development mode</p>
                  <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
                    <HardDrive className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    Accounts aren’t configured in this build, so data is saved in this browser only. Export a backup to keep a copy.
                  </p>
                </>
              ) : (
                <>
                  <p className="truncate text-sm font-medium">{account.profile?.displayName || 'Your account'}</p>
                  <p className="truncate text-xs text-muted">{account.email}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-faint">
                    <ShieldCheck className="size-3.5" aria-hidden="true" /> Your data is private to this account.
                  </p>
                </>
              )}
            </div>
            <div className="py-1">
              <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); navigate('/settings'); }}>
                <Settings className="size-4 text-muted" aria-hidden="true" /> Settings
              </button>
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
                onClick={async () => {
                  setOpen(false);
                  const result = await run((s) => addDemoPortfolio(s));
                  if (result.ok) {
                    toast.success('Demo portfolio added. Everything in it is fictional.');
                    navigate('/portfolio');
                  } else toast.error(result.error);
                }}
              >
                <FlaskConical className="size-4 text-muted" aria-hidden="true" /> Add demo portfolio
              </button>
              {!device && (
                <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); auth.signOut(); }}>
                  <LogOut className="size-4 text-muted" aria-hidden="true" /> Sign out
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onImport} />
    </div>
  );
}