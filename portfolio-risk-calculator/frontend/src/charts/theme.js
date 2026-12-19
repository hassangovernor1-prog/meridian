// Shared Recharts styling for the dark theme.
export const axisTick = { fill: '#8f9bb0', fontSize: 11 };
export const axisLine = { stroke: '#2b3852' };
export const gridStroke = '#1c2638';
export const tooltipStyle = {
  contentStyle: { background: '#131c2e', border: '1px solid #2b3852', borderRadius: 6, fontSize: 12, color: '#e6ebf2' },
  labelStyle: { color: '#8f9bb0', marginBottom: 4 },
  itemStyle: { color: '#e6ebf2', padding: 0 },
  cursor: { stroke: '#2b3852' },
};
export const legendStyle = { fontSize: 12, color: '#8f9bb0' };

/** Short animations, and none when the user prefers reduced motion. */
export const animation = () => {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return { isAnimationActive: !reduce, animationDuration: 400 };
};