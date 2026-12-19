// Placeholder shapes shown while something loads. They pulse gently, and
// not at all when the user prefers reduced motion.

const cx = (...parts) => parts.filter(Boolean).join(' ');

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cx('animate-pulse rounded-md bg-raised motion-reduce:animate-none', className)} />;
}

export function PageSkeleton({ fullScreen = false }) {
  return (
    <div role="status" aria-label="Loading" className={cx('space-y-4', fullScreen && 'mx-auto max-w-[1400px] p-6')}>
      <Skeleton className="h-7 w-48" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((k) => (
          <Skeleton key={k} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-72" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}