// Okabe-Ito palette, which stays distinguishable with the common forms of
// color blindness.
export const ASSET_COLORS = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00', '#F0E442'];
export const PORTFOLIO_COLOR = '#000000';

export const assetColor = (index) => ASSET_COLORS[index % ASSET_COLORS.length];

/** Cell background for a correlation: vermillion for positive, blue for negative. */
export function correlationColor(r) {
  const alpha = (0.12 + 0.6 * Math.min(1, Math.abs(r))).toFixed(3);
  return r >= 0 ? `rgba(213, 94, 0, ${alpha})` : `rgba(0, 114, 178, ${alpha})`;
}
