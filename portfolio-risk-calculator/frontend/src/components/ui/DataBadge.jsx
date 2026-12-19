// Labels every number's origin, so live, delayed, historical, simulated,
// manual and demo data are never confused.

import { cx } from './primitives.jsx';

const KINDS = {
  live: { label: 'Live', className: 'border-gain/40 text-gain', dot: 'bg-gain' },
  delayed: { label: 'Delayed', className: 'border-warn/40 text-warn', dot: 'bg-warn' },
  historical: { label: 'Historical', className: 'border-accent/40 text-accent', dot: 'bg-accent' },
  simulated: { label: 'Simulated', className: 'border-violet-400/40 text-violet-300', dot: 'bg-violet-400' },
  manual: { label: 'Manual price', className: 'border-line-strong text-muted', dot: 'bg-muted' },
  demo: { label: 'Demo · fictional', className: 'border-warn/50 bg-warn/10 text-warn', dot: 'bg-warn' },
  sample: { label: 'Fictional sample data', className: 'border-warn/50 bg-warn/10 text-warn', dot: 'bg-warn' },
  none: { label: 'No market data', className: 'border-line-strong text-faint', dot: 'bg-faint' },
};

export default function DataBadge({ kind, label, title, className }) {
  const k = KINDS[kind] ?? KINDS.none;
  return (
    <span
      title={title}
      className={cx('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium', k.className, className)}
    >
      <span className={cx('size-1.5 rounded-full', k.dot)} aria-hidden="true" />
      {label ?? k.label}
    </span>
  );
}