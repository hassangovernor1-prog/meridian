// Checks that the WebAssembly engine (what the browser runs) gives the same
// results as the native gcc build on the sample data.
//
// Needs the native CLI: node engine/build.mjs cli
// Run with: node --test tests/

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { alignSeries } from '../frontend/src/data/align.js';
import { parsePriceCsv } from '../frontend/src/data/csv.js';
import { analyzePortfolio, concentration, normalizeWeights, validateWeights } from '../frontend/src/engine/riskEngine.js';

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const CSV = root('data/sample/fictional_prices.csv');
const CLI = root(`engine/build/risk_cli${process.platform === 'win32' ? '.exe' : ''}`);
const TOLERANCE = 1e-12;

function assertClose(actual, expected, label) {
  const diff = Math.abs(actual - expected);
  assert.ok(diff <= TOLERANCE * Math.max(1, Math.abs(expected)), `${label}: wasm ${actual} vs native ${expected}`);
}

test('WebAssembly results match the native build', async () => {
  assert.ok(existsSync(CLI), 'Build the native CLI first: node engine/build.mjs cli');
  const native = JSON.parse(execFileSync(CLI, [CSV, '40,30,30', '0.04', '--json'], { encoding: 'utf8' }));

  const aligned = alignSeries(parsePriceCsv(readFileSync(CSV, 'utf8'), { source: 'sample' }), { years: null });
  const wasm = await analyzePortfolio({
    tickers: aligned.tickers,
    prices: aligned.prices,
    weights: [0.4, 0.3, 0.3],
    riskFreeRate: 0.04,
  });

  assert.deepEqual(aligned.tickers, native.tickers);
  assert.equal(wasm.nPrices, native.n_prices);
  assert.equal(wasm.nReturns, native.n_returns);

  wasm.assets.forEach((asset, i) => {
    const n = native.assets[i];
    assertClose(asset.meanDailyReturn, n.mean_daily_return, `${asset.ticker} mean`);
    assertClose(asset.dailyStdDev, n.daily_stddev, `${asset.ticker} stddev`);
    assertClose(asset.annualVolatility, n.annual_volatility, `${asset.ticker} annual vol`);
  });
  wasm.covariance.flat().forEach((v, k) => assertClose(v, native.covariance[k], `cov[${k}]`));
  wasm.correlation.flat().forEach((v, k) => assertClose(v, native.correlation[k], `corr[${k}]`));

  const p = native.portfolio;
  assertClose(wasm.portfolio.meanDailyReturn, p.mean_daily_return, 'portfolio mean');
  assertClose(wasm.portfolio.annualizedMeanReturn, p.annualized_mean_return, 'annualized return');
  assertClose(wasm.portfolio.dailyVariance, p.daily_variance, 'portfolio variance');
  assertClose(wasm.portfolio.annualVolatility, p.annual_volatility, 'portfolio volatility');
  assertClose(wasm.portfolio.sharpeRatio, p.sharpe_ratio, 'Sharpe ratio');
});

test('WebAssembly weight checks follow the engine rules', async () => {
  assert.equal((await validateWeights([0.4, 0.3, 0.3])).ok, true);
  const short = await validateWeights([0.3333, 0.3333, 0.3333]);
  assert.equal(short.ok, false);
  assert.match(short.message, /add up to 100%/);
  const normalized = await normalizeWeights([0.3333, 0.3333, 0.3333]);
  assertClose(normalized[0], 1 / 3, 'normalized weight');
  await assert.rejects(normalizeWeights([0, 0, 0]), /Normalizing weights/);
});

test('WebAssembly reports engine errors instead of returning bad numbers', async () => {
  await assert.rejects(
    analyzePortfolio({ tickers: ['A'], prices: [[10, 0, 11]], weights: [1], riskFreeRate: null }),
    /Daily returns: A price was zero/,
  );
  const flat = await analyzePortfolio({ tickers: ['A'], prices: [[10, 10, 10, 10]], weights: [1], riskFreeRate: 0.04 });
  assert.equal(flat.correlation, null);
  assert.equal(flat.portfolio.sharpeRatio, null);
  assert.match(flat.portfolio.sharpeNote, /zero variance/);
});

test('WebAssembly concentration matches hand-worked values', async () => {
  // 50 / 30 / 20: weights 0.5, 0.3, 0.2; HHI 0.25 + 0.09 + 0.04 = 0.38.
  const r = await concentration([50, 30, 20]);
  r.weights.forEach((w, i) => assertClose(w, [0.5, 0.3, 0.2][i], `weight ${i}`));
  assertClose(r.hhi, 0.38, 'HHI');
  assertClose(r.effectiveN, 1 / 0.38, 'effective N');
  await assert.rejects(concentration([10, -1]), /Concentration/);
  await assert.rejects(concentration([0, 0]), /Concentration/);
});