import { HardDrive, LoaderCircle, Search, ShieldCheck } from 'lucide-react';

import { Link } from '../../app/router.jsx';
import { useAccount } from '../../auth/AccountProvider.jsx';
import { setActivePortfolio } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { useToast } from '../ui/Toasts.jsx';
import Logo from './Logo.jsx';
import ProfileMenu from './ProfileMenu.jsx';

export default function TopBar({ onSearch }) {
  const { state, run, saving } = useMeridian();
  const account = useAccount();
  const toast = useToast();
  const device = account.mode === 'device';
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur lg:px-6">
      <Link to="/overview" className="flex items-center gap-2 lg:hidden" aria-label="Meridian home">
        <Logo />
      </Link>
      <button
        type="button"
        onClick={onSearch}
        className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-3 text-left text-sm text-faint transition-colors hover:border-line-strong sm:max-w-md"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Search…</span>
        <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[10px] sm:inline">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        {saving && (
          <span className="flex items-center gap-1.5 text-xs text-muted" role="status">
            <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Saving
          </span>
        )}
        {state.portfolios.length > 0 && (
          <label className="hidden items-center gap-2 text-xs text-muted md:flex">
            <span className="sr-only">Active portfolio</span>
            <select
              value={state.activePortfolioId ?? ''}
              onChange={async (e) => {
                const id = e.target.value;
                const result = await run((s) => setActivePortfolio(s, id));
                if (!result.ok) toast.error(result.error);
              }}
              className="h-9 max-w-52 truncate rounded-md border border-line bg-surface px-2 text-sm text-ink focus:border-accent focus:outline-none"
            >
              {state.portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {device ? (
          <span className="hidden items-center gap-1.5 rounded-full border border-warn/50 bg-warn/10 px-2 py-0.5 text-[11px] font-medium text-warn sm:flex" title="Accounts aren’t configured. Data is saved in this browser only.">
            <HardDrive className="size-3.5" aria-hidden="true" /> Development mode
          </span>
        ) : (
          <span className="hidden items-center gap-1.5 text-xs text-muted xl:flex" title="Saved to your account. Only you can see it.">
            <ShieldCheck className="size-3.5" aria-hidden="true" /> Private to your account
          </span>
        )}
        <ProfileMenu />
      </div>
    </header>
  );
}