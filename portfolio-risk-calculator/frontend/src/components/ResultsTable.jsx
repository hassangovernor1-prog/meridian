import { percent, scientific } from './format.js';

/** Per-stock statistics and the covariance matrix. */
export default function ResultsTable({ analysis }) {
  const { assets, portfolio, covariance } = analysis;
  return (
    <section className="card" aria-labelledby="results-title">
      <h2 id="results-title">By stock</h2>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Stock</th>
              <th scope="col">Weight</th>
              <th scope="col">Mean daily return</th>
              <th scope="col">Daily std dev</th>
              <th scope="col">Annualized volatility</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.ticker}>
                <th scope="row">{a.ticker}</th>
                <td>{percent(a.weight)}</td>
                <td>{percent(a.meanDailyReturn, 4)}</td>
                <td>{percent(a.dailyStdDev, 4)}</td>
                <td>{percent(a.annualVolatility)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Portfolio</th>
              <td>100.00%</td>
              <td>{percent(portfolio.meanDailyReturn, 4)}</td>
              <td>{percent(portfolio.dailyStdDev, 4)}</td>
              <td>{percent(portfolio.annualVolatility)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <h3>Covariance of daily returns</h3>
      <div className="table-scroll">
        <table className="data matrix">
          <thead>
            <tr>
              <td />
              {assets.map((a) => (
                <th scope="col" key={a.ticker}>
                  {a.ticker}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {covariance.map((row, i) => (
              <tr key={assets[i].ticker}>
                <th scope="row">{assets[i].ticker}</th>
                {row.map((value, j) => (
                  <td key={assets[j].ticker}>{scientific(value)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
