// Chart colors for a dark background. Series colors avoid pure green and
// red, which mean gains and losses everywhere in Meridian.
export const ASSET_COLORS = ['#56B4E9', '#E69F00', '#CC79A7', '#F0E442', '#9b8cff', '#22d3ee', '#f59e7a'];
export const PORTFOLIO_COLOR = '#e6ebf2';
export const CASH_COLOR = '#5f6c82';
export const GAIN_COLOR = '#34c47c';
export const LOSS_COLOR = '#f06363';

export const assetColor = (index) => ASSET_COLORS[index % ASSET_COLORS.length];

/** Cell background for a correlation: amber for positive, blue for negative. */
export function correlationColor(r) {
  const alpha = (0.08 + 0.5 * Math.min(1, Math.abs(r))).toFixed(3);
  return r >= 0 ? `rgba(230, 159, 0, ${alpha})` : `rgba(86, 180, 233, ${alpha})`;
}