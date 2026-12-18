#ifndef PR_COVARIANCE_H
#define PR_COVARIANCE_H

#include <stddef.h>

#include "status.h"

/* Sample covariance of two series of length n, denominator n - 1. Needs n >= 2. */
pr_status pr_sample_covariance(const double *x, const double *y, size_t n, double *covariance);

/*
 * Sample covariance matrix of all assets.
 *
 * returns: n_assets x n_returns values, asset-major.
 * cov:     output, n_assets x n_assets values. Entry (i, j) is cov[i * n_assets + j].
 *          Must not overlap `returns`.
 */
pr_status pr_covariance_matrix(const double *returns, size_t n_assets, size_t n_returns,
                               double *cov);

/*
 * Correlation matrix from a covariance matrix: corr(i, j) = cov(i, j) / (s_i * s_j).
 *
 * Returns PR_ERR_ZERO_VARIANCE if any asset's variance is 0, because its
 * correlation is undefined. The diagonal is set to exactly 1, and other
 * entries are clamped to [-1, 1] to remove rounding error.
 * `corr` must not overlap `cov`.
 */
pr_status pr_correlation_matrix(const double *cov, size_t n_assets, double *corr);

#endif /* PR_COVARIANCE_H */
