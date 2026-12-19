#include <math.h>

#include "portfolio.h"

pr_status pr_validate_weights(const double *weights, size_t n_assets)
{
    if (weights == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n_assets == 0) {
        return PR_ERR_INVALID_ARGUMENT;
    }

    double sum = 0.0;
    for (size_t i = 0; i < n_assets; i++) {
        if (!isfinite(weights[i]) || weights[i] < 0.0) {
            return PR_ERR_INVALID_WEIGHTS;
        }
        sum += weights[i];
    }
    if (fabs(sum - 1.0) > PR_WEIGHT_TOLERANCE) {
        return PR_ERR_INVALID_WEIGHTS;
    }
    return PR_OK;
}

pr_status pr_normalize_weights(const double *weights, size_t n_assets, double *normalized)
{
    if (weights == NULL || normalized == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n_assets == 0) {
        return PR_ERR_INVALID_ARGUMENT;
    }

    double sum = 0.0;
    for (size_t i = 0; i < n_assets; i++) {
        if (!isfinite(weights[i]) || weights[i] < 0.0) {
            return PR_ERR_INVALID_WEIGHTS;
        }
        sum += weights[i];
    }
    if (!(sum > 0.0) || !isfinite(sum)) {
        return PR_ERR_INVALID_WEIGHTS;
    }

    for (size_t i = 0; i < n_assets; i++) {
        normalized[i] = weights[i] / sum;
    }
    return PR_OK;
}

pr_status pr_portfolio_returns(const double *returns, size_t n_assets, size_t n_returns,
                               const double *weights, double *portfolio_returns)
{
    if (returns == NULL || weights == NULL || portfolio_returns == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n_returns == 0) {
        return PR_ERR_TOO_FEW_OBSERVATIONS;
    }
    pr_status status = pr_validate_weights(weights, n_assets);
    if (status != PR_OK) {
        return status;
    }

    for (size_t t = 0; t < n_returns; t++) {
        double sum = 0.0;
        for (size_t i = 0; i < n_assets; i++) {
            sum += weights[i] * returns[i * n_returns + t];
        }
        portfolio_returns[t] = sum;
    }
    return PR_OK;
}

pr_status pr_portfolio_variance(const double *cov, const double *weights, size_t n_assets,
                                double *variance)
{
    if (cov == NULL || weights == NULL || variance == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    pr_status status = pr_validate_weights(weights, n_assets);
    if (status != PR_OK) {
        return status;
    }

    double sum = 0.0;
    for (size_t i = 0; i < n_assets; i++) {
        for (size_t j = 0; j < n_assets; j++) {
            sum += weights[i] * weights[j] * cov[i * n_assets + j];
        }
    }
    /* With a real covariance matrix and nonnegative weights the result is
       never negative. A tiny negative value can only come from rounding
       when the true variance is 0. */
    if (sum < 0.0) {
        sum = 0.0;
    }
    *variance = sum;
    return PR_OK;
}

pr_status pr_annualized_mean_return(double mean_daily_return, double *annual_return)
{
    if (annual_return == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (!isfinite(mean_daily_return)) {
        return PR_ERR_INVALID_ARGUMENT;
    }
    *annual_return = (double)PR_TRADING_DAYS * mean_daily_return;
    return PR_OK;
}

pr_status pr_annualized_volatility(double daily_variance, double *volatility)
{
    if (volatility == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (!isfinite(daily_variance) || daily_variance < 0.0) {
        return PR_ERR_INVALID_ARGUMENT;
    }
    *volatility = sqrt(daily_variance) * sqrt((double)PR_TRADING_DAYS);
    return PR_OK;
}

pr_status pr_sharpe_ratio(double mean_daily_return, double annual_volatility, double rf_annual,
                          double *sharpe)
{
    if (sharpe == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (!isfinite(mean_daily_return) || !isfinite(annual_volatility) || !isfinite(rf_annual) ||
        annual_volatility < 0.0) {
        return PR_ERR_INVALID_ARGUMENT;
    }
    if (annual_volatility == 0.0) {
        return PR_ERR_ZERO_VARIANCE;
    }
    *sharpe = ((double)PR_TRADING_DAYS * mean_daily_return - rf_annual) / annual_volatility;
    return PR_OK;
}

pr_status pr_concentration(const double *values, size_t n, double *weights, double *hhi,
                           double *effective_n)
{
    if (values == NULL || hhi == NULL || effective_n == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n == 0) {
        return PR_ERR_INVALID_ARGUMENT;
    }

    double total = 0.0;
    for (size_t i = 0; i < n; i++) {
        if (!isfinite(values[i]) || values[i] < 0.0) {
            return PR_ERR_INVALID_ARGUMENT;
        }
        total += values[i];
    }
    if (!(total > 0.0) || !isfinite(total)) {
        return PR_ERR_INVALID_ARGUMENT;
    }

    double sum_sq = 0.0;
    for (size_t i = 0; i < n; i++) {
        double w = values[i] / total;
        sum_sq += w * w;
        if (weights != NULL) {
            weights[i] = w;
        }
    }
    *hhi = sum_sq;
    *effective_n = 1.0 / sum_sq;
    return PR_OK;
}
