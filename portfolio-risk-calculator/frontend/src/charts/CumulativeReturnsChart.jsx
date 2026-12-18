import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';

import { percent } from '../components/format.js';
import { PORTFOLIO_COLOR, assetColor } from './colors.js';

/** Growth of each stock and the portfolio. Every value comes from the C engine. */
export default function CumulativeReturnsChart({ dates, analysis }) {
  const { assets, portfolio } = analysis;
  // Return t covers dates[t] to dates[t + 1], so it is plotted at dates[t + 1].
  const data = dates.slice(1).map((date, t) => {
    const point = { date, Portfolio: portfolio.cumulativeReturns[t] };
    for (const a of assets) point[a.ticker] = a.cumulativeReturns[t];
    return point;
  });
  const showDots = data.length <= 30;

  return (
    <section className="card" aria-labelledby="growth-title">
      <h2 id="growth-title">Cumulative return since {dates[0]}</h2>
      <LineChart
        responsive
        style={{ width: '100%', height: 340 }}
        data={data}
        margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
        accessibilityLayer
      >
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="date" minTickGap={24} />
        <YAxis tickFormatter={(v) => percent(v, 0)} width={56} />
        <Tooltip formatter={(value) => percent(value)} />
        <Legend />
        {assets.map((a, i) => (
          <Line
            key={a.ticker}
            type="linear"
            dataKey={a.ticker}
            stroke={assetColor(i)}
            strokeWidth={1.5}
            dot={showDots}
            isAnimationActive={false}
          />
        ))}
        <Line
          type="linear"
          dataKey="Portfolio"
          stroke={PORTFOLIO_COLOR}
          strokeWidth={3}
          dot={showDots}
          isAnimationActive={false}
        />
      </LineChart>
      <p className="hint">The portfolio line assumes the weights are restored every day.</p>
    </section>
  );
}
