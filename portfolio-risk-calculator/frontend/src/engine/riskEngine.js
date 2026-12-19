// Wrapper around the C engine compiled to WebAssembly.
//
// It copies JavaScript arrays into WebAssembly memory, calls the C functions,
// checks their status codes and copies the results back out. It contains no
// financial math: every number it returns comes from the C engine.
//
// generated/pr_engine.mjs is built by `node engine/build.mjs wasm`.

import createRiskEngine from './generated/pr_engine.mjs';

const BYTES_PER_DOUBLE = 8;

// Must match engine/include/status.h.
export const STATUS = Object.freeze({
  OK: 0,
  NULL_POINTER: 1,
  INVALID_ARGUMENT: 2,
  TOO_FEW_OBSERVATIONS: 3,
  INVALID_PRICE: 4,
  INVALID_WEIGHTS: 5,
  ZERO_VARIANCE: 6,
});

export class EngineError extends Error {
  constructor(step, code, message) {
    super(`${step}: ${message}`);
    this.name = 'EngineError';
    this.step = step;
    this.code = code;
  }
}

let enginePromise;

/** Loads the WebAssembly module once and reuses it. */
export function loadEngine() {
  enginePromise ??= createRiskEngine();
  return enginePromise;
}

// Tracks every allocation for one call so it can all be freed afterwards.
class Workspace {
  constructor(engine) {
    this.engine = engine;
    this.pointers = [];
  }

  alloc(count) {
    const ptr = this.engine._malloc(Math.max(1, count) * BYTES_PER_DOUBLE);
    if (!ptr) throw new Error('The engine ran out of memory.');
    this.pointers.push(ptr);
    return ptr;
  }

  // HEAPF64 is read fresh each time because memory growth replaces it.
  write(ptr, values) {
    this.engine.HEAPF64.set(values, ptr / BYTES_PER_DOUBLE);
  }

  read(ptr, count) {
    const start = ptr / BYTES_PER_DOUBLE;
    return Array.from(this.engine.HEAPF64.subarray(start, start + count));
  }

  readOne(ptr) {
    return this.engine.HEAPF64[ptr / BYTES_PER_DOUBLE];
  }

  message(code) {
    return this.engine.UTF8ToString(this.engine._pr_status_message(code));
  }

  check(step, code) {
    if (code !== STATUS.OK) throw new EngineError(step, code, this.message(code));
  }

  freeAll() {
    for (const ptr of this.pointers) this.engine._free(ptr);
    this.pointers = [];
  }
}

async function withWorkspace(fn) {
  const engine = await loadEngine();
  const ws = new Workspace(engine);
  try {
    return fn(ws, engine);
  } finally {
    ws.freeAll();
  }
}

const toMatrix = (flat, n) => Array.from({ length: n }, (_, i) => flat.slice(i * n, (i + 1) * n));

/**
 * Checks weights (fractions, not percentages) with the engine's rules.
 * @returns {Promise<{ok: boolean, code: number, message: string}>}
 */
export function validateWeights(weights) {
  return withWorkspace((ws, e) => {
    const ptr = ws.alloc(weights.length);
    ws.write(ptr, weights);
    const code = e._pr_validate_weights(ptr, weights.length);
    return { ok: code === STATUS.OK, code, message: ws.message(code) };
  });
}

/** Rescales weights so they sum to 1. Call only after the user agrees. */
export function normalizeWeights(weights) {
  return withWorkspace((ws, e) => {
    const input = ws.alloc(weights.length);
    const output = ws.alloc(weights.length);
    ws.write(input, weights);
    ws.check('Normalizing weights', e._pr_normalize_weights(input, weights.length, output));
    return ws.read(output, weights.length);
  });
}

/**
 * Position weights and concentration from position values (for example
 * market values). Values must be >= 0 with a positive total.
 * @returns {Promise<{weights: number[], hhi: number, effectiveN: number}>}
 */
export function concentration(values) {
  return withWorkspace((ws, e) => {
    const n = values.length;
    const valuesPtr = ws.alloc(n);
    const weightsPtr = ws.alloc(n);
    const hhiPtr = ws.alloc(1);
    const effPtr = ws.alloc(1);
    ws.write(valuesPtr, values);
    ws.check('Concentration', e._pr_concentration(valuesPtr, n, weightsPtr, hhiPtr, effPtr));
    return { weights: ws.read(weightsPtr, n), hhi: ws.readOne(hhiPtr), effectiveN: ws.readOne(effPtr) };
  });
}

/**
 * Runs every risk calculation.
 *
 * @param {object} input
 * @param {string[]} input.tickers      Asset order
 * @param {number[][]} input.prices     prices[i][t], one array per asset, equal lengths
 * @param {number[]} input.weights      Fractions that sum to 1
 * @param {number|null} input.riskFreeRate  Annual decimal (0.04), or null to skip Sharpe
 */
export function analyzePortfolio({ tickers, prices, weights, riskFreeRate = null }) {
  return withWorkspace((ws, e) => {
    const nAssets = tickers.length;
    const nPrices = prices[0]?.length ?? 0;
    const nReturns = Math.max(0, nPrices - 1);
    if (nAssets === 0 || prices.length !== nAssets || weights.length !== nAssets) {
      throw new Error('Tickers, prices and weights must have the same number of assets.');
    }
    if (prices.some((series) => series.length !== nPrices)) {
      throw new Error('Every asset must have the same number of prices.');
    }

    const out = ws.alloc(1);
    const pricesPtr = ws.alloc(nAssets * nPrices);
    const returnsPtr = ws.alloc(nAssets * nReturns);
    const cumulativePtr = ws.alloc(nReturns);
    prices.forEach((series, i) => ws.write(pricesPtr + i * nPrices * BYTES_PER_DOUBLE, series));

    ws.check('Daily returns', e._pr_daily_returns(pricesPtr, nAssets, nPrices, returnsPtr));

    const assets = tickers.map((ticker, i) => {
      const series = returnsPtr + i * nReturns * BYTES_PER_DOUBLE;
      ws.check('Mean return', e._pr_mean(series, nReturns, out));
      const meanDailyReturn = ws.readOne(out);
      ws.check('Variance', e._pr_sample_variance(series, nReturns, out));
      const dailyVariance = ws.readOne(out);
      ws.check('Standard deviation', e._pr_sample_stddev(series, nReturns, out));
      const dailyStdDev = ws.readOne(out);
      ws.check('Annualized volatility', e._pr_annualized_volatility(dailyVariance, out));
      const annualVolatility = ws.readOne(out);
      ws.check('Cumulative returns', e._pr_cumulative_returns(series, nReturns, cumulativePtr));
      return {
        ticker,
        weight: weights[i],
        meanDailyReturn,
        dailyVariance,
        dailyStdDev,
        annualVolatility,
        dailyReturns: ws.read(series, nReturns),
        cumulativeReturns: ws.read(cumulativePtr, nReturns),
      };
    });

    const covPtr = ws.alloc(nAssets * nAssets);
    const corrPtr = ws.alloc(nAssets * nAssets);
    ws.check('Covariance matrix', e._pr_covariance_matrix(returnsPtr, nAssets, nReturns, covPtr));
    const covariance = toMatrix(ws.read(covPtr, nAssets * nAssets), nAssets);

    // Zero variance makes correlation undefined; report it instead of failing.
    const corrCode = e._pr_correlation_matrix(covPtr, nAssets, corrPtr);
    let correlation = null;
    let correlationNote = null;
    if (corrCode === STATUS.OK) {
      correlation = toMatrix(ws.read(corrPtr, nAssets * nAssets), nAssets);
    } else if (corrCode === STATUS.ZERO_VARIANCE) {
      correlationNote = ws.message(corrCode);
    } else {
      ws.check('Correlation matrix', corrCode);
    }

    const weightsPtr = ws.alloc(nAssets);
    const portfolioPtr = ws.alloc(nReturns);
    ws.write(weightsPtr, weights);
    ws.check('Weights', e._pr_validate_weights(weightsPtr, nAssets));
    ws.check('Portfolio returns', e._pr_portfolio_returns(returnsPtr, nAssets, nReturns, weightsPtr, portfolioPtr));

    ws.check('Portfolio mean', e._pr_mean(portfolioPtr, nReturns, out));
    const meanDailyReturn = ws.readOne(out);
    ws.check('Annualized return', e._pr_annualized_mean_return(meanDailyReturn, out));
    const annualizedMeanReturn = ws.readOne(out);
    ws.check('Portfolio variance', e._pr_portfolio_variance(covPtr, weightsPtr, nAssets, out));
    const dailyVariance = ws.readOne(out);
    // Equal to sqrt(w' * cov * w), computed from the portfolio return series.
    ws.check('Portfolio standard deviation', e._pr_sample_stddev(portfolioPtr, nReturns, out));
    const dailyStdDev = ws.readOne(out);
    ws.check('Portfolio volatility', e._pr_annualized_volatility(dailyVariance, out));
    const annualVolatility = ws.readOne(out);
    ws.check('Portfolio cumulative returns', e._pr_cumulative_returns(portfolioPtr, nReturns, cumulativePtr));
    const cumulativeReturns = ws.read(cumulativePtr, nReturns);

    let sharpeRatio = null;
    let sharpeNote = riskFreeRate === null ? 'No risk-free rate was given.' : null;
    if (riskFreeRate !== null) {
      const code = e._pr_sharpe_ratio(meanDailyReturn, annualVolatility, riskFreeRate, out);
      if (code === STATUS.OK) sharpeRatio = ws.readOne(out);
      else if (code === STATUS.ZERO_VARIANCE) sharpeNote = ws.message(code);
      else ws.check('Sharpe ratio', code);
    }

    return {
      nPrices,
      nReturns,
      assets,
      covariance,
      correlation,
      correlationNote,
      portfolio: {
        meanDailyReturn,
        annualizedMeanReturn,
        dailyVariance,
        dailyStdDev,
        annualVolatility,
        riskFreeRate,
        sharpeRatio,
        sharpeNote,
        dailyReturns: ws.read(portfolioPtr, nReturns),
        cumulativeReturns,
      },
    };
  });
}
