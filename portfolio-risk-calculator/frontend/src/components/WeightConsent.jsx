/** Asks before weights are rescaled. Weights are never changed without a yes. */
export default function WeightConsent({ totalPercent, onAccept, onCancel }) {
  return (
    <div className="notice warn" role="alertdialog" aria-labelledby="consent-title" aria-describedby="consent-text">
      <p id="consent-title">
        <strong>Your weights add up to {totalPercent.toFixed(2)}%, not 100%.</strong>
      </p>
      <p id="consent-text">
        Rescale them so they add up to 100%? Each stock keeps the same share of the total. For example, 33.33% each
        becomes 33.3333% each.
      </p>
      <div className="actions">
        <button type="button" onClick={onAccept}>
          Rescale and analyze
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel, I’ll fix them
        </button>
      </div>
    </div>
  );
}
