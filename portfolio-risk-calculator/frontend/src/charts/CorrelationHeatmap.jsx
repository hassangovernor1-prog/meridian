import { decimal } from '../components/format.js';
import { correlationColor } from './colors.js';

/** Correlation matrix as a colored table. The numbers are always shown, not just the colors. */
export default function CorrelationHeatmap({ tickers, correlation, note }) {
  return (
    <section className="card" aria-labelledby="corr-title">
      <h2 id="corr-title">Correlation of daily returns</h2>
      {correlation === null ? (
        <p className="notice warn">Not available: {note}</p>
      ) : (
        <>
          <div className="table-scroll">
            <table className="data matrix heatmap">
              <thead>
                <tr>
                  <td />
                  {tickers.map((t) => (
                    <th scope="col" key={t}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {correlation.map((row, i) => (
                  <tr key={tickers[i]}>
                    <th scope="row">{tickers[i]}</th>
                    {row.map((r, j) => (
                      <td key={tickers[j]} style={{ backgroundColor: correlationColor(r) }}>
                        {decimal(r, 3)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">
            1 means two stocks moved together exactly, 0 means no linear relationship, and −1 means they moved in
            opposite directions. Darker orange is closer to 1, darker blue closer to −1.
          </p>
        </>
      )}
    </section>
  );
}
