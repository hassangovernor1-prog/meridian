import { Area, CartesianGrid, ComposedChart, Legend, Line, Tooltip, XAxis, YAxis } from 'recharts';

import { compactMoney, isoDate, money } from '../components/format.js';
import { CASH_COLOR } from './colors.js';
import { animation, axisLine, axisTick, gridStroke, legendStyle, tooltipStyle } from './theme.js';

/**
 * Money put in, and where it sat (cash or invested at cost), after each
 * transaction date. Built only from the user's own records; it isn't a
 * market-value history, which needs daily prices.
 */
export default function CapitalChart({ timeline, height = 260 }) {
  const data = timeline.map((p) => ({ date: p.date, Invested: p.costBasis, Cash: p.cash, Contributions: p.netContributions }));
  return (
    <ComposedChart responsive style={{ width: '100%', height }} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
      <CartesianGrid stroke={gridStroke} vertical={false} />
      <XAxis dataKey="date" tick={axisTick} axisLine={axisLine} tickLine={false} tickFormatter={(d) => isoDate(d).replace(/, \d{4}$/, '')} minTickGap={32} />
      <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={compactMoney} width={64} />
      <Tooltip {...tooltipStyle} labelFormatter={isoDate} formatter={(v) => money(v)} />
      <Legend wrapperStyle={legendStyle} iconSize={10} />
      <Area type="stepAfter" dataKey="Invested" stackId="a" stroke="#56B4E9" fill="#56B4E9" fillOpacity={0.25} {...animation()} />
      <Area type="stepAfter" dataKey="Cash" stackId="a" stroke={CASH_COLOR} fill={CASH_COLOR} fillOpacity={0.25} {...animation()} />
      <Line type="stepAfter" dataKey="Contributions" stroke="#e6ebf2" strokeDasharray="4 3" dot={false} strokeWidth={1.5} {...animation()} />
    </ComposedChart>
  );
}