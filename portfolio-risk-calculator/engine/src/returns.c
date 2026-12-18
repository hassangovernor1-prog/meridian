#include <math.h>

#include "returns.h"

pr_status pr_daily_returns(const double *prices, size_t n_assets, size_t n_prices,
                           double *returns)
{
    if (prices == NULL || returns == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n_assets == 0) {
        return PR_ERR_INVALID_ARGUMENT;
    }
    if (n_prices < 2) {
        return PR_ERR_TOO_FEW_OBSERVATIONS;
    }

    /* Check every price first so nothing is written if one is bad. */
    size_t total = n_assets * n_prices;
    for (size_t k = 0; k < total; k++) {
        if (!isfinite(prices[k]) || prices[k] <= 0.0) {
            return PR_ERR_INVALID_PRICE;
        }
    }

    size_t n_returns = n_prices - 1;
    for (size_t i = 0; i < n_assets; i++) {
        const double *p = prices + i * n_prices;
        double *r = returns + i * n_returns;
        for (size_t t = 1; t < n_prices; t++) {
            r[t - 1] = p[t] / p[t - 1] - 1.0;
        }
    }
    return PR_OK;
}

pr_status pr_cumulative_returns(const double *returns, size_t n, double *cumulative)
{
    if (returns == NULL || cumulative == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n == 0) {
        return PR_ERR_TOO_FEW_OBSERVATIONS;
    }

    double growth = 1.0;
    for (size_t t = 0; t < n; t++) {
        growth *= 1.0 + returns[t];
        cumulative[t] = growth - 1.0;
    }
    return PR_OK;
}
