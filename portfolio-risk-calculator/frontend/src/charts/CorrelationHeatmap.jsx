import { decimal } from '../components/format.js';
import { Notice } from '../components/ui/primitives.jsx';
import { T } from '../components/ui/table.js';
import { correlationColor } from './colors.js';

/** Correlation matrix as a colored table. The numbers are always shown, not just the colors. */
export default function CorrelationHeatmap({ tickers, correlation, note }) {
  if (correlation === null) return <Notice tone="warn">Correlation isn’t available: {note}</Notice>;
  return (
    <div>
      <div className={T.wrap}>
        <table className={T.table}>
          <thead>
            <tr>
              <td className={T.th} />
              {tickers.map((t) => (
                <th scope="col" key={t} className={`${T.th} text-center font-mono`}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {correlation.map((row, i) => (
              <tr key={tickers[i]}>
                <th scope="row" className={`${T.rowHead} font-mono`}>{tickers[i]}</th>
                {row.map((r, j) => (
                  <td key={tickers[j]} className="num border border-canvas px-3 py-2 text-center text-ink" style={{ backgroundColor: correlationColor(r) }}>
                    {decimal(r, 3)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        1 means two stocks moved together exactly, 0 means no linear relationship, and −1 means opposite directions. Stronger amber is closer to 1; stronger blue is closer to −1.
      </p>
    </div>
  );
}