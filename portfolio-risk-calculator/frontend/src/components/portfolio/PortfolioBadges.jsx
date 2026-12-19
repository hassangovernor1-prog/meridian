import DataBadge from '../ui/DataBadge.jsx';

/** Says where this portfolio's prices come from. */
export default function PortfolioBadges({ portfolio, valuation }) {
  const marks = valuation.holdings.map((h) => h.mark).filter(Boolean);
  return (
    <>
      {portfolio.isDemo && <DataBadge kind="demo" />}
      {marks.some((m) => m.source === 'manual') && <DataBadge kind="manual" label="Manual prices" title="Prices you typed in. Live quotes aren’t connected yet." />}
      {valuation.missingPrices.length > 0 && (
        <DataBadge kind="none" label={`${valuation.missingPrices.length} without a price`} title={valuation.missingPrices.join(', ')} />
      )}
    </>
  );
}