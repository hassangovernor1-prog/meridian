#ifndef PR_RETURNS_H
#define PR_RETURNS_H

#include <stddef.h>

#include "status.h"

/*
 * Daily simple returns for every asset: r[i][t] = P[i][t] / P[i][t-1] - 1.
 *
 * prices:  n_assets x n_prices values, asset-major (prices[i * n_prices + t]).
 * returns: output, n_assets x (n_prices - 1) values, asset-major.
 *
 * Every price must be finite and greater than 0. All prices are checked
 * before anything is written, so on error `returns` is left unchanged.
 */
pr_status pr_daily_returns(const double *prices, size_t n_assets, size_t n_prices,
                           double *returns);

/*
 * Cumulative return after each period: c[t] = (1 + r[0]) * ... * (1 + r[t]) - 1.
 * Used for growth charts. `cumulative` has n values and may be the same
 * array as `returns`.
 */
pr_status pr_cumulative_returns(const double *returns, size_t n, double *cumulative);

#endif /* PR_RETURNS_H */
