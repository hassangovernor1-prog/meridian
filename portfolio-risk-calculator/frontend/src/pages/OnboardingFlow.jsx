// First-run setup: profile and risk preference, then a first portfolio with
// the starting capital recorded as a real deposit (only if the user asks).
// Nothing here creates holdings or prices on the user's behalf.

import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, BriefcaseBusiness, ChartCandlestick, Check, Microscope } from 'lucide-react';
import { useEffect, useState } from 'react';

import { navigate } from '../app/router.jsx';
import { useAccount } from '../auth/AccountProvider.jsx';
import { RISK_LEVELS } from '../auth/profile.js';
import Logo from '../components/layout/Logo.jsx';
import { money } from '../components/format.js';
import { useToast } from '../components/ui/Toasts.jsx';
import { Button, Field, Notice, TextInput, cx } from '../components/ui/primitives.jsx';
import { todayIso } from '../portfolio/ledger.js';
import { addTransaction, createPortfolio, importPortfolios } from '../state/actions.js';
import { useMeridian } from '../state/MeridianProvider.jsx';
import { createDeviceStore } from '../storage/deviceStore.js';

const STEPS = ['Your profile', 'First portfolio', 'Next steps'];

function Progress({ step }) {
  return (
    <ol className="mb-8 flex items-center gap-2" aria-label="Setup progress">
      {STEPS.map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2">
          <span
            className={cx(
              'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors',
              i < step ? 'border-accent bg-accent text-white' : i === step ? 'border-accent text-ink' : 'border-line-strong text-faint',
            )}
            aria-current={i === step ? 'step' : undefined}
          >
            {i < step ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
          </span>
          <span className={cx('hidden text-xs sm:inline', i === step ? 'text-ink' : 'text-muted')}>{label}</span>
          {i < STEPS.length - 1 && <span className="h-px flex-1 bg-line-strong" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

const parseMoney = (text) => {
  const t = String(text).replace(/[$,\s]/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
};

function ProfileStep({ onDone, onSkip }) {
  const account = useAccount();
  const [name, setName] = useState(account.profile?.displayName ?? '');
  const [capital, setCapital] = useState(account.profile?.initialCapital ?? '');
  const [risk, setRisk] = useState(account.profile?.riskTolerance ?? null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const initialCapital = parseMoney(capital);
        if (Number.isNaN(initialCapital) || (initialCapital !== null && initialCapital < 0)) return setError('Enter starting capital as a number, for example 25000.');
        setBusy(true);
        const patch = { initialCapital, riskTolerance: risk };
        if (account.mode === 'account') patch.displayName = name;
        const result = await account.updateProfile(patch);
        setBusy(false);
        if (!result.ok) return setError(result.error);
        onDone(initialCapital);
        return undefined;
      }}
    >
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Welcome to Meridian</h1>
        <p className="mt-1 text-sm text-muted">A few details to set up your workspace. You can change all of them later in Settings.</p>
      </div>
      {account.mode === 'account' && (
        <Field label="Your name (optional)">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" className="font-sans" />
        </Field>
      )}
      <Field label="Starting capital (USD, optional)" hint="The money you have available to invest, including what you’d keep as cash.">
        <TextInput inputMode="decimal" value={capital} onChange={(e) => setCapital(e.target.value)} placeholder="25,000" />
      </Field>
      <fieldset>
        <legend className="mb-2 text-xs font-medium text-muted">Risk preference (optional)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {RISK_LEVELS.map((r) => (
            <label
              key={r.id}
              className={cx(
                'cursor-pointer rounded-md border p-3 transition-colors',
                risk === r.id ? 'border-accent bg-accent/10' : 'border-line-strong hover:border-faint',
              )}
            >
              <input type="radio" name="risk" value={r.id} checked={risk === r.id} onChange={() => setRisk(r.id)} className="sr-only" />
              <span className="block text-sm font-medium">{r.label}</span>
              <span className="mt-0.5 block text-xs text-muted">{r.description}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-faint">Strategy Lab will use this as a starting point for its risk constraints. It never changes your data.</p>
      </fieldset>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button variant="ghost" onClick={onSkip}>Skip setup</Button>
        <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Continue'} <ArrowRight className="size-4" aria-hidden="true" /></Button>
      </div>
    </form>
  );
}

function PortfolioStep({ capital, onDone, onBack }) {
  const account = useAccount();
  const { run } = useMeridian();
  const [name, setName] = useState('My portfolio');
  const [recordDeposit, setRecordDeposit] = useState(capital > 0);
  const [date, setDate] = useState(todayIso());
  const [device, setDevice] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (account.mode !== 'account') return;
    createDeviceStore(localStorage, null).load().then(({ state }) => setDevice(state.portfolios.length > 0 ? state : null)).catch(() => {});
  }, [account.mode]);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    const result = await run((s) => {
      const created = createPortfolio(s, name);
      if (!recordDeposit || !(capital > 0)) return created.state;
      return addTransaction(created.state, created.id, { type: 'DEPOSIT', date, amount: capital, note: 'Starting capital' });
    });
    setBusy(false);
    if (result.ok) onDone();
    else setError(result.error);
  };

  const copyDevice = async () => {
    setBusy(true);
    const result = await run((s) => importPortfolios(s, device.portfolios, device.watchlist));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    localStorage.setItem(`meridian:device-import-dismissed:${account.user.id}`, new Date().toISOString());
    onDone();
    return undefined;
  };

  return (
    <form className="space-y-5" onSubmit={create}>
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Create your first portfolio</h1>
        <p className="mt-1 text-sm text-muted">A portfolio holds your cash, holdings and transactions. You can create more later.</p>
      </div>
      <Field label="Portfolio name">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="font-sans" required />
      </Field>
      {capital > 0 ? (
        <div className="space-y-3 rounded-md border border-line-strong p-3">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 accent-accent" checked={recordDeposit} onChange={(e) => setRecordDeposit(e.target.checked)} />
            <span>
              Record my starting capital of <span className="num font-medium">{money(capital)}</span> as a cash deposit
              <span className="block text-xs text-muted">You can then record purchases from that cash. Leave this off if you’ll enter your real deposits yourself.</span>
            </span>
          </label>
          {recordDeposit && (
            <Field label="Deposit date" className="max-w-48">
              <TextInput type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} required />
            </Field>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted">No starting capital was entered, so the portfolio starts empty. Record a deposit when you’re ready.</p>
      )}
      {device && (
        <Notice tone="info">
          <p>{device.portfolios.length} portfolio{device.portfolios.length > 1 ? 's are' : ' is'} saved in this browser from before you signed in.</p>
          <Button size="sm" className="mt-2" disabled={busy} onClick={copyDevice}>Copy {device.portfolios.length > 1 ? 'them' : 'it'} into my account instead</Button>
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button variant="ghost" onClick={onBack}>Back</Button>
        <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Creating…' : 'Create portfolio'} <ArrowRight className="size-4" aria-hidden="true" /></Button>
      </div>
    </form>
  );
}

const NEXT = [
  { to: '/portfolio#record', icon: BriefcaseBusiness, title: 'Record your holdings', text: 'Enter the stocks you own as purchases, with the price and number of shares.' },
  { to: '/markets', icon: ChartCandlestick, title: 'Build a watchlist', text: 'Keep track of the tickers you’re interested in.' },
  { to: '/research', icon: Microscope, title: 'Analyze risk', text: 'Measure volatility, correlation and the Sharpe ratio of a set of stocks.' },
];

function DoneStep({ onFinish }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">You’re set up</h1>
        <p className="mt-1 text-sm text-muted">Here’s where to go next.</p>
      </div>
      <div className="space-y-2">
        {NEXT.map(({ to, icon: Icon, title, text }) => (
          <button key={to} type="button" onClick={() => onFinish(to)} className="group flex w-full items-start gap-3 rounded-md border border-line-strong p-3 text-left transition-colors hover:border-accent hover:bg-accent/5">
            <Icon className="mt-0.5 size-4 shrink-0 text-link" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-xs text-muted">{text}</span>
            </span>
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="flex justify-end">
        <Button variant="primary" onClick={() => onFinish('/overview')}>Go to Overview</Button>
      </div>
    </div>
  );
}

export default function OnboardingFlow() {
  const account = useAccount();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [capital, setCapital] = useState(null);

  const finish = async (to) => {
    const result = await account.updateProfile({ onboardedAt: new Date().toISOString() });
    if (!result.ok) return toast.error(result.error);
    navigate(to);
    return undefined;
  };

  return (
    <div className="flex min-h-dvh items-start justify-center p-6 sm:pt-[8vh]">
      <div className="w-full max-w-xl">
        <div className="mb-8 flex flex-wrap items-center gap-2.5">
          <Logo className="size-7" />
          <span className="text-lg font-semibold tracking-tight">Meridian</span>
          {account.mode === 'device' && (
            <span className="ml-auto rounded-full border border-warn/50 bg-warn/10 px-2 py-0.5 text-[11px] font-medium text-warn" title="Accounts aren’t configured. Data is saved in this browser only.">
              Development mode · saved in this browser only
            </span>
          )}
        </div>
        <Progress step={step} />
        <div className="rounded-lg border border-line bg-surface p-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
              {step === 0 && (
                <ProfileStep
                  onDone={(c) => {
                    setCapital(c);
                    setStep(1);
                  }}
                  onSkip={() => finish('/overview')}
                />
              )}
              {step === 1 && <PortfolioStep capital={capital} onDone={() => setStep(2)} onBack={() => setStep(0)} />}
              {step === 2 && <DoneStep onFinish={finish} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}