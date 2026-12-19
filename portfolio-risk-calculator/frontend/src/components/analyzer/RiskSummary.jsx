import { decimal, percent, scientific, signedPercent, tone } from '../format.js';
import { Stat } from '../ui/primitives.jsx';

export default function RiskSummary({ portfolio }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-6">
      <Stat label="Annualized volatility" value={percent(portfolio.annualVolatility)} sub="Daily std dev × √252" />
      <Stat
        label="Annualized mean return"
        value={signedPercent(portfolio.annualizedMeanReturn)}
        valueClassName={tone(portfolio.annualizedMeanReturn)}
        sub="252 × mean daily return"
      />
      {portfolio.sharpeRatio === null ? (
        <Stat label="Sharpe ratio" unavailable={portfolio.sharpeNote} />
      ) : (
        <Stat label="Sharpe ratio" value={decimal(portfolio.sharpeRatio)} sub={`Risk-free ${percent(portfolio.riskFreeRate)} a year`} />
      )}
      <Stat label="Mean daily return" value={signedPercent(portfolio.meanDailyReturn, 4)} valueClassName={tone(portfolio.meanDailyReturn)} sub="Arithmetic mean" />
      <Stat label="Daily std deviation" value={percent(portfolio.dailyStdDev, 4)} sub="Sample, N − 1" />
      <Stat label="Daily variance" value={scientific(portfolio.dailyVariance)} sub="wᵀ Σ w" />
    </div>
  );
}