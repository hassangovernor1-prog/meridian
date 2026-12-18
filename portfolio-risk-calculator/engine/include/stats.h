#ifndef PR_STATS_H
#define PR_STATS_H

#include <stddef.h>

#include "status.h"

/* Arithmetic mean of n values. Needs n >= 1. */
pr_status pr_mean(const double *x, size_t n, double *mean);

/* Sample variance with denominator n - 1. Needs n >= 2. */
pr_status pr_sample_variance(const double *x, size_t n, double *variance);

/* Sample standard deviation, the square root of the sample variance. Needs n >= 2. */
pr_status pr_sample_stddev(const double *x, size_t n, double *stddev);

#endif /* PR_STATS_H */
