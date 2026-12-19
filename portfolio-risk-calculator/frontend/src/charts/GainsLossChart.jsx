import { Bar, BarChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';

import { compactMoney, signedMoney } from '../components/format.js';
import { GAIN_COLOR, LOSS_COLOR } from './colors.js';
import { animation, axisLine, axisTick, gridStroke, tooltipStyle } from './theme.js';

/** Total profit or loss per stock: unrealized + realized + dividends. */
export default function GainsLossChart({ rows }) {
  const data = rows.map((r) => ({ ...r, fill: r.value >= 0 ? GAIN_COLOR : LOSS_COLOR }));
  const height = Math.max(120, 36 * data.length + 40);
  return (
    <BarChart responsive layout="vertical" style={{ width: '100%', height }} data={data} margin={{ top: 4, right: 16, bottom: 4, left: 4 }} accessibilityLayer>
      <CartesianGrid stroke={gridStroke} horizontal={false} />
      <XAxis type="number" tick={axisTick} axisLine={axisLine} tickLine={false} tickFormatter={compactMoney} />
      <YAxis type="category" dataKey="ticker" tick={axisTick} axisLine={false} tickLine={false} width={64} />
      <ReferenceLine x={0} stroke="#2f3545" />
      <Tooltip {...tooltipStyle} cursor={{ fill: '#1c2130' }} formatter={(v) => [signedMoney(v), 'Total P/L']} />
      <Bar dataKey="value" radius={2} barSize={16} {...animation()} />
    </BarChart>
  );
}