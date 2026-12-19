import { Link } from '../../app/router.jsx';
import { NAV_ROUTES } from '../../app/routes.js';
import { cx } from '../ui/primitives.jsx';
import Logo from './Logo.jsx';

export function Sidebar({ path }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
      <Link to="/overview" className="flex h-14 items-center gap-2.5 border-b border-line px-4 text-ink">
        <Logo />
        <span className="text-[15px] font-semibold tracking-tight">Meridian</span>
      </Link>
      <nav aria-label="Main" className="flex-1 space-y-0.5 p-2">
        {NAV_ROUTES.map(({ path: to, label, icon: Icon }) => {
          const active = path === to;
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                active ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink',
              )}
            >
              <Icon className={cx('size-4', active ? 'text-link' : '')} aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-1.5 border-t border-line p-4 text-[11px] text-faint">
        <p className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-faint" aria-hidden="true" />
          Live quotes: not connected
        </p>
        <p>Calculations: C engine (WebAssembly)</p>
      </div>
    </aside>
  );
}

export function MobileNav({ path }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
      {NAV_ROUTES.map(({ path: to, short, icon: Icon }) => {
        const active = path === to;
        return (
          <Link
            key={to}
            to={to}
            aria-current={active ? 'page' : undefined}
            className={cx('flex flex-col items-center gap-1 py-2 text-[10px]', active ? 'text-ink' : 'text-muted')}
          >
            <Icon className={cx('size-5', active ? 'text-link' : '')} aria-hidden="true" />
            {short}
          </Link>
        );
      })}
    </nav>
  );
}