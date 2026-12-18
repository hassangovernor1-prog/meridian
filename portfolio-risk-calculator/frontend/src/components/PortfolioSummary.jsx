import { decimal, percent, scientific } from './format.js';

export default function PortfolioSummary({ portfolio }) {
  const stats = [
    { label: 'Annualized volatility', value: percent(portfolio.annualVolatility), note: 'Daily std dev × √252' },
    { label: 'Annualized mean return', value: percent(portfolio.annualizedMeanReturn), note: '252 × mean daily return' },
    {
      label: 'Sharpe ratio',
      value: decimal(portfolio.sharpeRatio),
      note:
        portfolio.sharpeRatio === null
          ? portfolio.sharpeNote
          : `Risk-free rate ${percent(portfolio.riskFreeRate)} per year`,
    },
    { label: 'Mean daily return', value: percent(portfolio.meanDailyReturn, 4), note: 'Arithmetic mean' },
    { label: 'Daily standard deviation', value: percent(portfolio.dailyStdDev, 4), note: 'Sample, N − 1' },
    { label: 'Daily variance', value: scientific(portfolio.dailyVariance), note: 'wᵀ Σ w' },
  ];
  return (
    <section className="card" aria-labelledby="summary-title">
      <h2 id="summary-title">Portfolio risk</h2>
      <div className="stats">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-note">{s.note}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
