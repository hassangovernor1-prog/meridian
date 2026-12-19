// Shared Recharts styling for the dark theme.
export const axisTick = { fill: '#8b90a0', fontSize: 11 };
export const axisLine = { stroke: '#2f3545' };
export const gridStroke = '#232836';
export const tooltipStyle = {
  contentStyle: { background: '#1c2130', border: '1px solid #2f3545', borderRadius: 6, fontSize: 12, color: '#d1d4dc' },
  labelStyle: { color: '#8b90a0', marginBottom: 4 },
  itemStyle: { color: '#d1d4dc', padding: 0 },
  cursor: { stroke: '#2f3545' },
};
export const legendStyle = { fontSize: 12, color: '#8b90a0' };

/** Short animations, and none when the user prefers reduced motion. */
export const animation = () => {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return { isAnimationActive: !reduce, animationDuration: 400 };
};