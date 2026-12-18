import { Legend, Pie, PieChart, Tooltip } from 'recharts';

import { percent } from '../components/format.js';
import { assetColor } from './colors.js';

export default function AllocationChart({ assets }) {
  const data = assets.map((a, i) => ({ name: a.ticker, value: a.weight, fill: assetColor(i) }));
  return (
    <section className="card" aria-labelledby="allocation-title">
      <h2 id="allocation-title">Allocation</h2>
      <PieChart
        responsive
        style={{ width: '100%', height: 280 }}
        margin={{ top: 16, right: 48, bottom: 16, left: 48 }}
        accessibilityLayer
      >
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          outerRadius="60%"
          label={({ name, value }) => `${name} ${percent(value, 1)}`}
          isAnimationActive={false}
        />
        <Tooltip formatter={(value) => percent(value)} />
        <Legend />
      </PieChart>
    </section>
  );
}
