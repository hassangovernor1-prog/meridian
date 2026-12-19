import { Pie, PieChart, Tooltip } from 'recharts';

import { money, percent } from '../components/format.js';
import { CASH_COLOR, assetColor } from './colors.js';
import { animation, tooltipStyle } from './theme.js';

/** Allocation by slice. Weights come from the C engine (pr_concentration). */
export default function AllocationDonut({ slices, height = 220 }) {
  let assetIndex = 0;
  const data = slices.map((s) => ({ ...s, fill: s.isCash ? CASH_COLOR : assetColor(assetIndex++) }));
  return (
    <div className="@container">
    <div className="flex flex-col items-center gap-3 @md:flex-row">
      <PieChart responsive style={{ width: '100%', maxWidth: 240, height }} accessibilityLayer>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={1} stroke="#131722" {...animation()} />
        <Tooltip {...tooltipStyle} formatter={(value, name, item) => [`${money(value)} · ${percent(item.payload.weight, 1)}`, name]} />
      </PieChart>
      <ul className="w-full min-w-0 flex-1 space-y-1.5 text-sm">
        {data.map((s) => (
          <li key={s.name} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: s.fill }} aria-hidden="true" />
            <span className="truncate text-ink">{s.name}</span>
            <span className="num ml-auto text-muted">{percent(s.weight, 1)}</span>
          </li>
        ))}
      </ul>
    </div>
    </div>
  );
}