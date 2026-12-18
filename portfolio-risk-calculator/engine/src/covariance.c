#include <math.h>

#include "covariance.h"
#include "stats.h"

pr_status pr_sample_covariance(const double *x, const double *y, size_t n, double *covariance)
{
    if (x == NULL || y == NULL || covariance == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n < 2) {
        return PR_ERR_TOO_FEW_OBSERVATIONS;
    }

    double mean_x;
    double mean_y;
    pr_status status = pr_mean(x, n, &mean_x);
    if (status != PR_OK) {
        return status;
    }
    status = pr_mean(y, n, &mean_y);
    if (status != PR_OK) {
        return status;
    }

    double sum = 0.0;
    for (size_t t = 0; t < n; t++) {
        sum += (x[t] - mean_x) * (y[t] - mean_y);
    }
    *covariance = sum / (double)(n - 1);
    return PR_OK;
}

pr_status pr_covariance_matrix(const double *returns, size_t n_assets, size_t n_returns,
                               double *cov)
{
    if (returns == NULL || cov == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n_assets == 0) {
        return PR_ERR_INVALID_ARGUMENT;
    }
    if (n_returns < 2) {
        return PR_ERR_TOO_FEW_OBSERVATIONS;
    }

    /* The matrix is symmetric, so compute the upper triangle and mirror it. */
    for (size_t i = 0; i < n_assets; i++) {
        for (size_t j = i; j < n_assets; j++) {
            double c;
            pr_status status = pr_sample_covariance(returns + i * n_returns,
                                                    returns + j * n_returns, n_returns, &c);
            if (status != PR_OK) {
                return status;
            }
            cov[i * n_assets + j] = c;
            cov[j * n_assets + i] = c;
        }
    }
    return PR_OK;
}

pr_status pr_correlation_matrix(const double *cov, size_t n_assets, double *corr)
{
    if (cov == NULL || corr == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n_assets == 0) {
        return PR_ERR_INVALID_ARGUMENT;
    }

    /* Check every variance before writing anything. `!(v > 0)` also catches NaN. */
    for (size_t i = 0; i < n_assets; i++) {
        if (!(cov[i * n_assets + i] > 0.0)) {
            return PR_ERR_ZERO_VARIANCE;
        }
    }

    for (size_t i = 0; i < n_assets; i++) {
        double s_i = sqrt(cov[i * n_assets + i]);
        for (size_t j = 0; j < n_assets; j++) {
            if (i == j) {
                corr[i * n_assets + j] = 1.0;
                continue;
            }
            double s_j = sqrt(cov[j * n_assets + j]);
            double r = cov[i * n_assets + j] / (s_i * s_j);
            if (r > 1.0) {
                r = 1.0;
            } else if (r < -1.0) {
                r = -1.0;
            }
            corr[i * n_assets + j] = r;
        }
    }
    return PR_OK;
}
