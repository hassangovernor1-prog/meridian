import { motion } from 'motion/react';
import { useId } from 'react';

// Small building blocks shared by every section.

const cx = (...parts) => parts.filter(Boolean).join(' ');
export { cx };

export function Panel({ title, subtitle, actions, children, className, bodyClassName, id }) {
  return (
    <section id={id} className={cx('min-w-0 rounded-lg border border-line bg-surface', className)} aria-label={typeof title === 'string' ? title : undefined}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cx('p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

/** One figure with a label. Pass `unavailable` to explain why there's no value. */
export function Stat({ label, value, sub, valueClassName, unavailable, title }) {
  return (
    <div className="min-w-0 rounded-md border border-line bg-surface px-3 py-2.5" title={title}>
      <div className="truncate text-[11px] font-medium uppercase tracking-wide text-muted">{label}</div>
      {unavailable ? (
        <>
          <div className="num mt-1 text-lg font-semibold text-faint">—</div>
          <div className="mt-0.5 text-[11px] leading-snug text-faint">{unavailable}</div>
        </>
      ) : (
        <>
          <div className={cx('num mt-1 truncate text-lg font-semibold', valueClassName ?? 'text-ink')}>{value}</div>
          {sub && <div className="num mt-0.5 truncate text-[11px] text-muted">{sub}</div>}
        </>
      )}
    </div>
  );
}

const BUTTON_VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent/90 border border-accent',
  secondary: 'border border-line-strong bg-raised text-ink hover:border-faint',
  ghost: 'border border-transparent text-muted hover:bg-raised hover:text-ink',
  danger: 'border border-loss/50 bg-loss/10 text-loss hover:bg-loss/20',
};
const BUTTON_SIZES = { sm: 'h-7 px-2.5 text-xs gap-1.5', md: 'h-9 px-3.5 text-sm gap-2' };

export function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

const NOTICE_TONES = {
  info: 'border-accent/40 bg-accent/10 text-ink',
  warn: 'border-warn/50 bg-warn/10 text-ink',
  error: 'border-loss/50 bg-loss/10 text-ink',
  success: 'border-gain/40 bg-gain/10 text-ink',
};

export function Notice({ tone = 'info', children, className, role }) {
  return (
    <div role={role ?? (tone === 'error' ? 'alert' : undefined)} className={cx('rounded-md border px-3 py-2 text-sm', NOTICE_TONES[tone], className)}>
      {children}
    </div>
  );
}

export const inputClass =
  'h-9 w-full min-w-0 rounded-md border border-line-strong bg-canvas px-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:opacity-50';

export function Field({ label, hint, children, className }) {
  return (
    <label className={cx('flex min-w-0 flex-col gap-1', className)}>
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-faint">{hint}</span>}
    </label>
  );
}

export function TextInput({ className, ...props }) {
  return <input className={cx(inputClass, 'num', className)} {...props} />;
}

export function Select({ className, children, ...props }) {
  return (
    <select className={cx(inputClass, 'pr-7', className)} {...props}>
      {children}
    </select>
  );
}

/** A row of tabs with a sliding underline. `tabs` is [{ id, label }]. */
export function Tabs({ tabs, value, onChange, label }) {
  const indicatorId = useId();
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none]">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cx(
            'relative shrink-0 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent',
            value === tab.id ? 'text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {tab.label}
          {value === tab.id && (
            <motion.span layoutId={indicatorId} className="absolute inset-x-0 -bottom-px h-0.5 bg-accent" transition={{ duration: 0.2, ease: 'easeOut' }} />
          )}
        </button>
      ))}
    </div>
  );
}
export function EmptyState({ icon: Icon, title, children, actions }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      {Icon && <Icon className="size-6 text-faint" aria-hidden="true" />}
      <p className="text-sm font-medium text-ink">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions, badges }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
          {badges}
        </div>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}