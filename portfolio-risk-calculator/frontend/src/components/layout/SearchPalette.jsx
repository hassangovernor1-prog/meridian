import { Briefcase, CornerDownLeft, ListPlus, Search, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { navigate } from '../../app/router.jsx';
import { ROUTES } from '../../app/routes.js';
import { buildLedger } from '../../portfolio/ledger.js';
import { setActivePortfolio } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { cx } from '../ui/primitives.jsx';

/** Searches sections, portfolios, holdings and the watchlist. Opens with Ctrl+K or /. */
export default function SearchPalette({ open, onClose }) {
  const { state, run } = useMeridian();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);

  const items = useMemo(() => {
    const list = ROUTES.map((r) => ({ group: 'Sections', label: r.label, icon: r.icon, go: () => navigate(r.path) }));
    list.push({ group: 'Actions', label: 'Record a transaction', icon: ListPlus, go: () => navigate('/portfolio#record') });
    for (const p of state.portfolios) {
      list.push({
        group: 'Portfolios',
        label: p.name,
        hint: p.isDemo ? 'Demo' : `${p.transactions.length} transactions`,
        icon: Briefcase,
        go: () => {
          run((s) => setActivePortfolio(s, p.id));
          navigate('/portfolio');
        },
      });
      let open = [];
      try {
        open = buildLedger(p.transactions).positions.filter((x) => x.isOpen);
      } catch {
        // Saved data is validated on load, so this can't normally happen.
      }
      for (const position of open) {
        list.push({
          group: 'Holdings',
          label: position.ticker,
          hint: p.name,
          icon: Briefcase,
          go: () => {
            run((s) => setActivePortfolio(s, p.id));
            navigate('/portfolio');
          },
        });
      }
    }
    for (const w of state.watchlist) list.push({ group: 'Watchlist', label: w.ticker, icon: Star, go: () => navigate('/markets') });
    return list;
  }, [state, run]);

  const q = query.trim().toLowerCase();
  const results = q === '' ? items.filter((i) => i.group !== 'Holdings') : items.filter((i) => `${i.label} ${i.hint ?? ''}`.toLowerCase().includes(q));

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);
  useEffect(() => setIndex(0), [query]);

  if (!open) return null;

  const choose = (item) => {
    onClose();
    item.go();
  };
  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter' && results[index]) {
      event.preventDefault();
      choose(results[index]);
    } else if (event.key === 'Escape') {
      onClose();
    }
  };

  let lastGroup = null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-lg overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl shadow-black/50">
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search className="size-4 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search sections, portfolios, holdings, watchlist…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-activedescendant={results[index] ? `search-${index}` : undefined}
            className="h-11 w-full bg-transparent text-sm text-ink placeholder:text-faint focus:outline-none"
          />
          <kbd className="rounded border border-line px-1.5 text-[10px] text-faint">Esc</kbd>
        </div>
        <ul id="search-results" role="listbox" className="max-h-80 overflow-y-auto p-1.5">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No matches. Stock search arrives with market data.</li>}
          {results.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const Icon = item.icon;
            return (
              <li key={`${item.group}-${item.label}-${item.hint ?? ''}-${i}`}>
                {header && <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-faint">{header}</div>}
                <button
                  id={`search-${i}`}
                  role="option"
                  aria-selected={i === index}
                  type="button"
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => choose(item)}
                  className={cx('flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-sm', i === index ? 'bg-raised text-ink' : 'text-muted')}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate text-ink">{item.label}</span>
                  {item.hint && <span className="ml-auto truncate text-xs text-faint">{item.hint}</span>}
                  {i === index && <CornerDownLeft className="size-3.5 shrink-0 text-faint" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}