#ifndef PR_PORTFOLIO_H
#define PR_PORTFOLIO_H

#include <stddef.h>

#include "status.h"

/* Trading days per year, used for annualization. */
#define PR_TRADING_DAYS 252

/* Weights must sum to 1 within this tolerance. */
#define PR_WEIGHT_TOLERANCE 1e-6

/*
 * Assumption used by every portfolio function: weights stay constant over
 * the whole period, which means the portfolio is rebalanced to its target
 * weights at every close. See docs/DATA_SPECIFICATION.md section 8.
 */

/*
 * Checks that every weight is finite and >= 0 and that the weights sum
 * to 1 within PR_WEIGHT_TOLERANCE. Weights are fractions (0.4), not percentages (40).
 */
pr_status pr_validate_weights(const double *weights, size_t n_assets);

/*
 * Rescales weights proportionally so they sum to 1. Call this only after
 * the user has agreed to the change. Every weight must be finite and >= 0,
 * and at least one must be greater than 0. `normalized` may be the same
 * array as `weights`.
 */
pr_status pr_normalize_weights(const double *weights, size_t n_assets, double *normalized);

/*
 * Daily portfolio return: rp[t] = sum over i of w[i] * r[i][t].
 *
 * returns:           n_assets x n_returns values, asset-major.
 * portfolio_returns: output, n_returns values.
 */
pr_status pr_portfolio_returns(const double *returns, size_t n_assets, size_t n_returns,
                               const double *weights, double *portfolio_returns);

/* Daily portfolio variance, w' * cov * w. */
pr_status pr_portfolio_variance(const double *cov, const double *weights, size_t n_assets,
                                double *variance);

/* Arithmetic annualized mean return: 252 * mean_daily_return. This is not a
   compound annual growth rate. */
pr_status pr_annualized_mean_return(double mean_daily_return, double *annual_return);

/* Annualized volatility from a daily variance: sqrt(daily_variance) * sqrt(252). */
pr_status pr_annualized_volatility(double daily_variance, double *volatility);

/*
 * Sharpe ratio: (252 * mean_daily_return - rf_annual) / annual_volatility.
 * rf_annual is a decimal (4% is 0.04). Returns PR_ERR_ZERO_VARIANCE if the
 * volatility is 0.
 */
pr_status pr_sharpe_ratio(double mean_daily_return, double annual_volatility, double rf_annual,
                          double *sharpe);

/*
 * Concentration of a portfolio, from the value of each position (for example
 * market values in dollars). Every value must be finite and >= 0, and at
 * least one must be greater than 0.
 *
 * weights:     output, n values: weights[i] = values[i] / sum of values.
 *              May be NULL if not needed, or the same array as `values`.
 * hhi:         Herfindahl-Hirschman index, the sum of squared weights. It is
 *              1/n when all positions are equal and 1 when one position holds
 *              everything.
 * effective_n: 1 / hhi, the number of equal-sized positions that would have
 *              the same concentration.
 */
pr_status pr_concentration(const double *values, size_t n, double *weights, double *hhi,
                           double *effective_n);

#endif /* PR_PORTFOLIO_H */