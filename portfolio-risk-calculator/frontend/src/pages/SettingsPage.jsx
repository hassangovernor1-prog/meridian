import { useEffect, useRef, useState } from 'react';

import { useAccount } from '../auth/AccountProvider.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { checkPassword } from '../auth/authErrors.js';
import { RISK_LEVELS } from '../auth/profile.js';
import { downloadBackup, importBackupFile } from '../components/layout/ProfileMenu.jsx';
import Dialog from '../components/ui/Dialog.jsx';
import { useToast } from '../components/ui/Toasts.jsx';
import { Button, Field, Notice, PageHeader, Panel, Select, TextInput } from '../components/ui/primitives.jsx';
import { useMeridian } from '../state/MeridianProvider.jsx';
import { PasswordInput } from './auth/AuthPage.jsx';

function ProfileSection() {
  const account = useAccount();
  const toast = useToast();
  const p = account.profile;
  const [name, setName] = useState(p?.displayName ?? '');
  const [capital, setCapital] = useState(p?.initialCapital ?? '');
  const [risk, setRisk] = useState(p?.riskTolerance ?? '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(p?.displayName ?? '');
    setCapital(p?.initialCapital ?? '');
    setRisk(p?.riskTolerance ?? '');
  }, [p]);

  return (
    <Panel title="Profile" subtitle="Used to personalize Meridian. Changing it never changes your portfolios.">
      <form
        className="grid max-w-2xl gap-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const text = String(capital).replace(/[$,\s]/g, '');
          const initialCapital = text === '' ? null : Number(text);
          if (Number.isNaN(initialCapital)) return setError('Starting capital must be a number.');
          setBusy(true);
          const patch = { initialCapital, riskTolerance: risk || null };
          if (account.mode === 'account') patch.displayName = name;
          const result = await account.updateProfile(patch);
          setBusy(false);
          setError(result.ok ? null : result.error);
          if (result.ok) toast.success('Profile saved.');
          return undefined;
        }}
      >
        {account.mode === 'account' && (
          <Field label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" className="font-sans" />
          </Field>
        )}
        <Field label="Starting capital (USD)" hint="Leave empty if you’d rather not say.">
          <TextInput inputMode="decimal" value={capital} onChange={(e) => setCapital(e.target.value)} />
        </Field>
        <Field label="Risk preference" className="sm:col-span-2" hint={RISK_LEVELS.find((r) => r.id === risk)?.description}>
          <Select value={risk} onChange={(e) => setRisk(e.target.value)}>
            <option value="">Not set</option>
            {RISK_LEVELS.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </Select>
        </Field>
        {error && <Notice tone="error" className="sm:col-span-2">{error}</Notice>}
        <div className="sm:col-span-2">
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</Button>
        </div>
      </form>
    </Panel>
  );
}

function AccountSection() {
  const account = useAccount();
  const auth = useAuth();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  return (
    <Panel title="Account and security">
      <dl className="mb-5 grid max-w-2xl grid-cols-[8rem_1fr] gap-2 text-sm">
        <dt className="text-muted">Email</dt>
        <dd className="truncate">{account.email}</dd>
        <dt className="text-muted">Data</dt>
        <dd className="text-muted">Saved to your account in Postgres. Database rules allow only you to read or change it.</dd>
      </dl>
      <form
        className="grid max-w-2xl gap-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const problem = checkPassword(password, confirm);
          if (problem) return setError(problem);
          setBusy(true);
          const result = await auth.updatePassword(password);
          setBusy(false);
          if (!result.ok) return setError(result.error);
          setError(null);
          setPassword('');
          setConfirm('');
          toast.success('Password changed.');
          return undefined;
        }}
      >
        <Field label="New password" hint="At least 8 characters, with letters and numbers.">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" label="New password" />
        </Field>
        <Field label="Confirm new password">
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" label="Confirm new password" />
        </Field>
        {error && <Notice tone="error" className="sm:col-span-2">{error}</Notice>}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</Button>
          <Button onClick={() => auth.signOut()}>Sign out</Button>
          <Button variant="ghost" onClick={() => auth.signOut({ everywhere: true })}>Sign out on all devices</Button>
        </div>
      </form>
    </Panel>
  );
}

function DataSection() {
  const account = useAccount();
  const { state, run, clearAll } = useMeridian();
  const toast = useToast();
  const fileRef = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const n = state.portfolios.length;

  return (
    <Panel title="Your data">
      <p className="max-w-2xl text-sm text-muted">
        {n} portfolio{n === 1 ? '' : 's'}, {state.portfolios.reduce((s, p) => s + p.transactions.length, 0)} transactions and {state.watchlist.length} watchlist tickers.
        {account.mode === 'device' ? ' Saved in this browser only.' : ' Saved to your account.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => downloadBackup(state)}>Export backup (JSON)</Button>
        <Button onClick={() => fileRef.current?.click()}>Import backup…</Button>
        <Button variant="danger" onClick={() => { setTyped(''); setConfirming(true); }}>Delete all portfolio data…</Button>
      </div>
      <p className="mt-3 max-w-2xl text-xs text-faint">
        Importing adds the backup’s portfolios alongside the ones you have; it never replaces them.
        {account.mode === 'account' && ' Deleting the account itself isn’t available in the app yet, because it needs a server function with admin rights.'}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          const result = await importBackupFile(file, run);
          if (result.ok) toast.success(`Imported ${result.value.count} portfolio${result.value.count === 1 ? '' : 's'}.`);
          else toast.error(`Import failed: ${result.error}`);
        }}
      />
      <Dialog open={confirming} title="Delete all portfolio data?" onClose={() => setConfirming(false)}>
        <p className="text-sm text-muted">
          This permanently deletes {n} portfolio{n === 1 ? '' : 's'}, their transactions and your watchlist{account.mode === 'account' ? ' from your account' : ' from this browser'}. Export a backup first if you might want it back.
        </p>
        <Field label="Type DELETE to confirm" className="mt-4">
          <TextInput value={typed} onChange={(e) => setTyped(e.target.value)} className="font-sans" autoComplete="off" />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button
            variant="danger"
            disabled={typed !== 'DELETE'}
            onClick={async () => {
              setConfirming(false);
              const result = await clearAll();
              if (result.ok) toast.success('All portfolio data deleted.');
              else toast.error(result.error);
            }}
          >
            Delete everything
          </Button>
        </div>
      </Dialog>
    </Panel>
  );
}

export default function SettingsPage() {
  const account = useAccount();
  return (
    <>
      <PageHeader title="Settings" description={account.mode === 'device' ? 'Development mode: accounts aren’t configured in this build.' : account.email} />
      <div className="space-y-4">
        {account.mode === 'device' && (
          <Notice tone="warn">
            Meridian is running without accounts because this build has no Supabase settings. Everything is saved in this browser and isn’t backed up. Add <span className="font-mono text-xs">VITE_SUPABASE_URL</span> and <span className="font-mono text-xs">VITE_SUPABASE_PUBLISHABLE_KEY</span> to enable sign-in.
          </Notice>
        )}
        <ProfileSection />
        {account.mode === 'account' && <AccountSection />}
        <DataSection />
      </div>
    </>
  );
}