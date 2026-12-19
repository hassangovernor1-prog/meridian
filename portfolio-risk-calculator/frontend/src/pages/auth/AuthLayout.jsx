import { motion } from 'motion/react';
import { ChartLine, Cpu, ShieldCheck } from 'lucide-react';

import Logo from '../../components/layout/Logo.jsx';

const POINTS = [
  { icon: ChartLine, text: 'Track portfolios with FIFO cost basis, realized and unrealized profit and loss, and allocation.' },
  { icon: Cpu, text: 'Historical risk statistics are calculated by a C engine that runs in your browser.' },
  { icon: ShieldCheck, text: 'Your portfolio data is private to your account. Nobody else can read it.' },
];

/** Two-column frame for the sign-in screens: about Meridian on the left, the form on the right. */
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(420px,520px)]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{ backgroundImage: 'linear-gradient(var(--color-line) 1px, transparent 1px), linear-gradient(90deg, var(--color-line) 1px, transparent 1px)', backgroundSize: '48px 48px', maskImage: 'linear-gradient(to bottom, black, transparent 85%)' }}
        />
        <div className="relative flex items-center gap-2.5 text-ink">
          <Logo className="size-7" />
          <span className="text-lg font-semibold tracking-tight">Meridian</span>
        </div>
        <div className="relative max-w-lg">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-ink">Quantitative portfolio intelligence.</h2>
          <p className="mt-3 text-base text-muted">Understand how your investments are really performing, how much risk you carry, and how capital allocation shapes outcomes.</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3 text-sm text-ink">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-line-strong bg-raised">
                  <Icon className="size-4 text-link" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-faint">Not investment advice. Historical results describe the past and don’t predict future returns.</p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <motion.div
          key={title}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="w-full max-w-sm"
        >
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Logo className="size-7" />
            <span className="text-lg font-semibold tracking-tight">Meridian</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </motion.div>
      </main>
    </div>
  );
}