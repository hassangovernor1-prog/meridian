import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';

import { percent } from '../components/format.js';
import { PORTFOLIO_COLOR, assetColor } from './colors.js';
import { animation, axisLine, axisTick, gridStroke, legendStyle, tooltipStyle } from './theme.js';

/** Growth of each stock and the portfolio. Every value comes from the C engine. */
export default function CumulativeReturnsChart({ dates, analysis, height = 320 }) {
  const { assets, portfolio } = analysis;
  // Return t covers dates[t] to dates[t + 1], so it is plotted at dates[t + 1].
  const data = dates.slice(1).map((date, t) => {
    const point = { date, Portfolio: portfolio.cumulativeReturns[t] };
    for (const a of assets) point[a.ticker] = a.cumulativeReturns[t];
    return point;
  });
  const dots = data.length <= 30 ? { r: 2 } : false;
  return (
    <LineChart responsive style={{ width: '100%', height }} data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
      <CartesianGrid stroke={gridStroke} vertical={false} />
      <XAxis dataKey="date" tick={axisTick} axisLine={axisLine} tickLine={false} minTickGap={28} />
      <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(v) => percent(v, 0)} width={48} />
      <Tooltip {...tooltipStyle} formatter={(value) => percent(value)} />
      <Legend wrapperStyle={legendStyle} iconSize={10} />
      {assets.map((a, i) => (
        <Line key={a.ticker} type="linear" dataKey={a.ticker} stroke={assetColor(i)} strokeWidth={1.5} dot={dots} {...animation()} />
      ))}
      <Line type="linear" dataKey="Portfolio" stroke={PORTFOLIO_COLOR} strokeWidth={2.5} dot={dots} {...animation()} />
    </LineChart>
  );
}