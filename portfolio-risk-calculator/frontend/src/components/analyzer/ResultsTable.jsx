import { percent, scientific, signedPercent, tone } from '../format.js';
import { T } from '../ui/table.js';

/** Per-stock statistics and the covariance matrix. */
export default function ResultsTable({ analysis }) {
  const { assets, portfolio, covariance } = analysis;
  return (
    <div className="space-y-5">
      <div className={T.wrap}>
        <table className={T.table}>
          <thead>
            <tr>
              <th scope="col" className={T.th}>Stock</th>
              <th scope="col" className={T.th}>Weight</th>
              <th scope="col" className={T.th}>Mean daily return</th>
              <th scope="col" className={T.th}>Daily std dev</th>
              <th scope="col" className={T.th}>Annualized volatility</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.ticker}>
                <th scope="row" className={`${T.rowHead} font-mono`}>{a.ticker}</th>
                <td className={T.td}>{percent(a.weight)}</td>
                <td className={`${T.td} ${tone(a.meanDailyReturn)}`}>{signedPercent(a.meanDailyReturn, 4)}</td>
                <td className={T.td}>{percent(a.dailyStdDev, 4)}</td>
                <td className={T.td}>{percent(a.annualVolatility)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className={T.rowHead}>Portfolio</th>
              <td className={T.td}>100.00%</td>
              <td className={`${T.td} ${tone(portfolio.meanDailyReturn)}`}>{signedPercent(portfolio.meanDailyReturn, 4)}</td>
              <td className={T.td}>{percent(portfolio.dailyStdDev, 4)}</td>
              <td className={T.td}>{percent(portfolio.annualVolatility)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Covariance of daily returns</h3>
        <div className={T.wrap}>
          <table className={T.table}>
            <thead>
              <tr>
                <td className={T.th} />
                {assets.map((a) => (
                  <th scope="col" key={a.ticker} className={`${T.th} font-mono`}>{a.ticker}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {covariance.map((row, i) => (
                <tr key={assets[i].ticker}>
                  <th scope="row" className={`${T.rowHead} font-mono`}>{assets[i].ticker}</th>
                  {row.map((value, j) => (
                    <td key={assets[j].ticker} className={T.td}>{scientific(value)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}