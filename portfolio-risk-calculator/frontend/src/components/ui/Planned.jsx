import { Panel } from './primitives.jsx';

/** Describes a feature that isn't built yet. Never shows example numbers. */
export default function Planned({ title, phase, children, items }) {
  return (
    <Panel title={title} actions={<span className="rounded-full border border-line-strong px-2 py-0.5 text-[11px] text-muted">Planned · {phase}</span>}>
      {children && <div className="text-sm text-muted">{children}</div>}
      {items && (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </Panel>
  );
}