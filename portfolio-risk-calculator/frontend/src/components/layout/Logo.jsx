/** Meridian mark: a globe with one meridian line. */
export default function Logo({ className = 'size-6' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c-3 3.2-3 14.8 0 18" />
      <path d="M12 3c3 3.2 3 14.8 0 18" className="text-accent" stroke="var(--color-accent)" />
      <path d="M3.5 9h17M3.5 15h17" strokeOpacity="0.35" />
    </svg>
  );
}