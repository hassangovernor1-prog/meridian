import { Button, Notice } from '../ui/primitives.jsx';

/** Asks before weights are rescaled. Weights are never changed without a yes. */
export default function WeightConsent({ totalPercent, onAccept, onCancel }) {
  return (
    <Notice tone="warn" role="alertdialog">
      <p className="font-medium">Your weights add up to {totalPercent.toFixed(2)}%, not 100%.</p>
      <p className="mt-1 text-muted">
        Rescale them so they add up to 100%? Each stock keeps the same share of the total. For example, 33.33% each becomes 33.3333% each.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="primary" onClick={onAccept}>Rescale and analyze</Button>
        <Button size="sm" onClick={onCancel}>Cancel, I’ll fix them</Button>
      </div>
    </Notice>
  );
}