import { HardDrive, Search } from 'lucide-react';

import { setActivePortfolio } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { Link } from '../../app/router.jsx';
import Logo from './Logo.jsx';
import ProfileMenu from './ProfileMenu.jsx';

export default function TopBar({ onSearch }) {
  const { state, run, storage } = useMeridian();
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur lg:px-6">
      <Link to="/overview" className="flex items-center gap-2 lg:hidden" aria-label="Meridian home">
        <Logo />
      </Link>
      <button
        type="button"
        onClick={onSearch}
        className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-3 text-left text-sm text-faint hover:border-line-strong sm:max-w-md"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Search…</span>
        <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[10px] sm:inline">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        {state.portfolios.length > 0 && (
          <label className="hidden items-center gap-2 text-xs text-muted md:flex">
            <span className="sr-only">Active portfolio</span>
            <select
              value={state.activePortfolioId ?? ''}
              onChange={(e) => run((s) => setActivePortfolio(s, e.target.value))}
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
        <span className="hidden items-center gap-1.5 text-xs text-muted xl:flex" title="There are no accounts. Data stays in this browser.">
          <HardDrive className="size-3.5" aria-hidden="true" />
          {storage.label}
        </span>
        <ProfileMenu />
      </div>
    </header>
  );
}