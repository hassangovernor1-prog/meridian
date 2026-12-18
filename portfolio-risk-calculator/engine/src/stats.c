#include <math.h>

#include "stats.h"

pr_status pr_mean(const double *x, size_t n, double *mean)
{
    if (x == NULL || mean == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n == 0) {
        return PR_ERR_TOO_FEW_OBSERVATIONS;
    }

    double sum = 0.0;
    for (size_t t = 0; t < n; t++) {
        sum += x[t];
    }
    *mean = sum / (double)n;
    return PR_OK;
}

pr_status pr_sample_variance(const double *x, size_t n, double *variance)
{
    if (x == NULL || variance == NULL) {
        return PR_ERR_NULL_POINTER;
    }
    if (n < 2) {
        return PR_ERR_TOO_FEW_OBSERVATIONS;
    }

    /* Two passes: the mean first, then squared deviations from it. This is
       more accurate than the one-pass formula sum(x^2) - n * mean^2. */
    double mean;
    pr_status status = pr_mean(x, n, &mean);
    if (status != PR_OK) {
        return status;
    }

    double sum_sq = 0.0;
    for (size_t t = 0; t < n; t++) {
        double d = x[t] - mean;
        sum_sq += d * d;
    }
    *variance = sum_sq / (double)(n - 1);
    return PR_OK;
}

pr_status pr_sample_stddev(const double *x, size_t n, double *stddev)
{
    if (stddev == NULL) {
        return PR_ERR_NULL_POINTER;
    }

    double variance;
    pr_status status = pr_sample_variance(x, n, &variance);
    if (status != PR_OK) {
        return status;
    }
    *stddev = sqrt(variance);
    return PR_OK;
}
