/*
 * Unit tests for the C engine.
 *
 * Expected values come from two independent sources:
 *   1. Small cases you can check by hand (written inline below).
 *   2. expected_values.h, generated from the sample CSV with exact fraction
 *      arithmetic by reference/expected_values.py.
 *
 * Exit code 0 means every check passed; 1 means at least one failed.
 */
#include <math.h>
#include <stdio.h>

#include "covariance.h"
#include "expected_values.h"
#include "portfolio.h"
#include "returns.h"
#include "stats.h"
#include "status.h"

/* ---- Check helpers ---------------------------------------------------- */

static int g_checks = 0;
static int g_failures = 0;

/* Doubles are never compared with ==. A value passes when
   |actual - expected| <= ABS_TOL + REL_TOL * |expected|. */
#define REL_TOL 1e-12
#define ABS_TOL 1e-15

#define N_ELEMS(a) (sizeof(a) / sizeof((a)[0]))

#define CHECK(cond)                                                       \
    do {                                                                  \
        g_checks++;                                                       \
        if (!(cond)) {                                                    \
            g_failures++;                                                 \
            printf("  FAIL %s:%d: %s\n", __FILE__, __LINE__, #cond);      \
        }                                                                 \
    } while (0)

#define CHECK_STATUS(call, expected)                                      \
    do {                                                                  \
        pr_status got_ = (call);                                          \
        g_checks++;                                                       \
        if (got_ != (expected)) {                                         \
            g_failures++;                                                 \
            printf("  FAIL %s:%d: %s returned %d, expected %d\n",         \
                   __FILE__, __LINE__, #call, (int)got_, (int)(expected)); \
        }                                                                 \
    } while (0)

#define CHECK_CLOSE(actual, expected)                                     \
    check_close((actual), (expected), #actual, __FILE__, __LINE__)

static void check_close(double actual, double expected, const char *expr, const char *file,
                        int line)
{
    g_checks++;
    double diff = fabs(actual - expected);
    if (!(diff <= ABS_TOL + REL_TOL * fabs(expected))) {
        g_failures++;
        printf("  FAIL %s:%d: %s = %.17g, expected %.17g (diff %.3g)\n", file, line, expr,
               actual, expected, diff);
    }
}

static void check_array_close(const double *actual, const double *expected, size_t n,
                              const char *name, int line)
{
    for (size_t k = 0; k < n; k++) {
        char label[64];
        snprintf(label, sizeof label, "%s[%zu]", name, k);
        check_close(actual[k], expected[k], label, __FILE__, line);
    }
}

/* Sample prices, asset-major: AAPL, NVDA, MSFT from data/sample/fictional_prices.csv. */
#define N_ASSETS 3
#define N_PRICES 11
#define N_RETURNS (N_PRICES - 1)

static const double SAMPLE_PRICES[N_ASSETS * N_PRICES] = {
    100.00, 101.00, 100.50, 102.00, 101.20, 99.80, 100.60, 101.90, 101.30, 102.50, 103.00,
    50.00,  51.50,  50.75,  52.40,  51.10,  49.60, 50.90,  52.80,  51.70,  53.20,  53.90,
    200.00, 201.00, 200.40, 202.20, 201.50, 199.80, 200.90, 202.60, 201.70, 203.10, 204.00,
};

static const double SAMPLE_WEIGHTS[N_ASSETS] = {0.40, 0.30, 0.30};

/* ---- Hand-checkable cases --------------------------------------------- */

static void test_hand_cases(void)
{
    printf("hand-checkable cases\n");

    /* Prices 100 -> 110 -> 99 give returns +10% and -10%. */
    double prices[3] = {100.0, 110.0, 99.0};
    double r[2];
    CHECK_STATUS(pr_daily_returns(prices, 1, 3, r), PR_OK);
    CHECK_CLOSE(r[0], 0.10);
    CHECK_CLOSE(r[1], -0.10);

    /* Classic data set: mean 5, sample variance 32 / 7. */
    double x[8] = {2, 4, 4, 4, 5, 5, 7, 9};
    double m, v, s;
    CHECK_STATUS(pr_mean(x, 8, &m), PR_OK);
    CHECK_STATUS(pr_sample_variance(x, 8, &v), PR_OK);
    CHECK_STATUS(pr_sample_stddev(x, 8, &s), PR_OK);
    CHECK_CLOSE(m, 5.0);
    CHECK_CLOSE(v, 32.0 / 7.0);
    CHECK_CLOSE(s, sqrt(32.0 / 7.0));

    /* y = 2x has covariance 2 * var(x) and correlation 1. */
    double y[8];
    for (size_t t = 0; t < 8; t++) {
        y[t] = 2.0 * x[t];
    }
    double c;
    CHECK_STATUS(pr_sample_covariance(x, y, 8, &c), PR_OK);
    CHECK_CLOSE(c, 64.0 / 7.0);

    /* Variance 0.0004 per day -> 0.02 * sqrt(252) per year. */
    double vol;
    CHECK_STATUS(pr_annualized_volatility(0.0004, &vol), PR_OK);
    CHECK_CLOSE(vol, 0.02 * sqrt(252.0));

    /* Mean 0.001 per day -> 0.252 per year (arithmetic). */
    double annual;
    CHECK_STATUS(pr_annualized_mean_return(0.001, &annual), PR_OK);
    CHECK_CLOSE(annual, 0.252);

    /* Mean 0.001 per day, rf 4%, vol 20%: (0.252 - 0.04) / 0.2 = 1.06. */
    double sharpe;
    CHECK_STATUS(pr_sharpe_ratio(0.001, 0.20, 0.04, &sharpe), PR_OK);
    CHECK_CLOSE(sharpe, 1.06);

    /* Returns +10% then -10% compound to -1%. */
    double cum[2];
    CHECK_STATUS(pr_cumulative_returns(r, 2, cum), PR_OK);
    CHECK_CLOSE(cum[0], 0.10);
    CHECK_CLOSE(cum[1], -0.01);
}

/* ---- Sample CSV against the reference values -------------------------- */

static void test_sample_data(void)
{
    printf("sample data vs reference values\n");

    double returns[N_ASSETS * N_RETURNS];
    CHECK_STATUS(pr_daily_returns(SAMPLE_PRICES, N_ASSETS, N_PRICES, returns), PR_OK);
    check_array_close(returns, EXPECTED_RETURNS, N_ELEMS(EXPECTED_RETURNS), "returns", __LINE__);

    for (size_t i = 0; i < N_ASSETS; i++) {
        const double *series = returns + i * N_RETURNS;
        double m, v, s;
        CHECK_STATUS(pr_mean(series, N_RETURNS, &m), PR_OK);
        CHECK_STATUS(pr_sample_variance(series, N_RETURNS, &v), PR_OK);
        CHECK_STATUS(pr_sample_stddev(series, N_RETURNS, &s), PR_OK);
        CHECK_CLOSE(m, EXPECTED_MEANS[i]);
        CHECK_CLOSE(v, EXPECTED_VARIANCES[i]);
        CHECK_CLOSE(s, EXPECTED_STDDEVS[i]);
    }

    double cov[N_ASSETS * N_ASSETS];
    double corr[N_ASSETS * N_ASSETS];
    CHECK_STATUS(pr_covariance_matrix(returns, N_ASSETS, N_RETURNS, cov), PR_OK);
    CHECK_STATUS(pr_correlation_matrix(cov, N_ASSETS, corr), PR_OK);
    check_array_close(cov, EXPECTED_COV, N_ELEMS(EXPECTED_COV), "cov", __LINE__);
    check_array_close(corr, EXPECTED_CORR, N_ELEMS(EXPECTED_CORR), "corr", __LINE__);

    double port[N_RETURNS];
    CHECK_STATUS(pr_portfolio_returns(returns, N_ASSETS, N_RETURNS, SAMPLE_WEIGHTS, port), PR_OK);
    check_array_close(port, EXPECTED_PORTFOLIO_RETURNS, N_RETURNS, "portfolio_returns",
                      __LINE__);

    double cum[N_RETURNS];
    CHECK_STATUS(pr_cumulative_returns(returns, N_RETURNS, cum), PR_OK);
    check_array_close(cum, EXPECTED_CUMULATIVE_ASSET0, N_RETURNS, "cumulative", __LINE__);

    double pvar, pmean, pvol, sharpe;
    CHECK_STATUS(pr_portfolio_variance(cov, SAMPLE_WEIGHTS, N_ASSETS, &pvar), PR_OK);
    CHECK_STATUS(pr_mean(port, N_RETURNS, &pmean), PR_OK);
    CHECK_STATUS(pr_annualized_volatility(pvar, &pvol), PR_OK);
    CHECK_STATUS(pr_sharpe_ratio(pmean, pvol, 0.04, &sharpe), PR_OK);
    CHECK_CLOSE(pvar, EXPECTED_PORTFOLIO_VARIANCE);
    CHECK_CLOSE(pmean, EXPECTED_PORTFOLIO_MEAN);
    CHECK_CLOSE(pvol, EXPECTED_ANNUAL_VOLATILITY);
    CHECK_CLOSE(sharpe, EXPECTED_SHARPE);
}

/* ---- Mathematical identities ------------------------------------------ */

static void test_identities(void)
{
    printf("identities\n");

    double returns[N_ASSETS * N_RETURNS];
    double cov[N_ASSETS * N_ASSETS];
    double corr[N_ASSETS * N_ASSETS];
    double port[N_RETURNS];
    CHECK_STATUS(pr_daily_returns(SAMPLE_PRICES, N_ASSETS, N_PRICES, returns), PR_OK);
    CHECK_STATUS(pr_covariance_matrix(returns, N_ASSETS, N_RETURNS, cov), PR_OK);
    CHECK_STATUS(pr_correlation_matrix(cov, N_ASSETS, corr), PR_OK);
    CHECK_STATUS(pr_portfolio_returns(returns, N_ASSETS, N_RETURNS, SAMPLE_WEIGHTS, port), PR_OK);

    /* w' * cov * w equals the sample variance of the portfolio return series. */
    double pvar_matrix, pvar_series;
    CHECK_STATUS(pr_portfolio_variance(cov, SAMPLE_WEIGHTS, N_ASSETS, &pvar_matrix), PR_OK);
    CHECK_STATUS(pr_sample_variance(port, N_RETURNS, &pvar_series), PR_OK);
    CHECK_CLOSE(pvar_matrix, pvar_series);

    for (size_t i = 0; i < N_ASSETS; i++) {
        /* The covariance diagonal equals each asset's variance. */
        double v;
        CHECK_STATUS(pr_sample_variance(returns + i * N_RETURNS, N_RETURNS, &v), PR_OK);
        CHECK_CLOSE(cov[i * N_ASSETS + i], v);
        CHECK(corr[i * N_ASSETS + i] == 1.0);

        for (size_t j = 0; j < N_ASSETS; j++) {
            CHECK(cov[i * N_ASSETS + j] == cov[j * N_ASSETS + i]);
            CHECK(corr[i * N_ASSETS + j] == corr[j * N_ASSETS + i]);
            CHECK(corr[i * N_ASSETS + j] >= -1.0 && corr[i * N_ASSETS + j] <= 1.0);
        }
    }

    /* A single asset with weight 1 has the asset's own variance. */
    double one = 1.0;
    double pvar_single;
    CHECK_STATUS(pr_portfolio_variance(cov, &one, 1, &pvar_single), PR_OK);
    CHECK_CLOSE(pvar_single, cov[0]);

    /* Normalized weights sum to 1 and keep their proportions. */
    double raw[3] = {33.33, 33.33, 33.33};
    double norm[3];
    CHECK_STATUS(pr_normalize_weights(raw, 3, norm), PR_OK);
    CHECK_CLOSE(norm[0] + norm[1] + norm[2], 1.0);
    CHECK_CLOSE(norm[0], 1.0 / 3.0);
    CHECK_STATUS(pr_validate_weights(norm, 3), PR_OK);
}

/* ---- Every status code ------------------------------------------------ */

static void test_errors(void)
{
    printf("error handling\n");

    double out[4];
    double value;
    double prices[4] = {100.0, 101.0, 102.0, 103.0};
    double x[3] = {0.01, 0.02, 0.03};

    /* Null pointers */
    CHECK_STATUS(pr_daily_returns(NULL, 1, 4, out), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_daily_returns(prices, 1, 4, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_mean(NULL, 3, &value), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_mean(x, 3, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_sample_stddev(x, 3, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_sample_covariance(x, NULL, 3, &value), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_covariance_matrix(NULL, 1, 3, out), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_correlation_matrix(NULL, 1, out), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_validate_weights(NULL, 1), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_normalize_weights(x, 3, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_portfolio_returns(x, 1, 3, NULL, out), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_portfolio_variance(x, NULL, 1, &value), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_annualized_volatility(0.01, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_annualized_mean_return(0.001, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_sharpe_ratio(0.001, 0.2, 0.04, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_cumulative_returns(NULL, 3, out), PR_ERR_NULL_POINTER);

    /* Invalid arguments */
    CHECK_STATUS(pr_daily_returns(prices, 0, 4, out), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_covariance_matrix(x, 0, 3, out), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_correlation_matrix(x, 0, out), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_validate_weights(x, 0), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_annualized_volatility(-0.01, &value), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_annualized_volatility(NAN, &value), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_annualized_mean_return(INFINITY, &value), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_sharpe_ratio(0.001, 0.2, NAN, &value), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_sharpe_ratio(0.001, -0.2, 0.04, &value), PR_ERR_INVALID_ARGUMENT);

    /* Too few observations */
    CHECK_STATUS(pr_daily_returns(prices, 1, 1, out), PR_ERR_TOO_FEW_OBSERVATIONS);
    CHECK_STATUS(pr_mean(x, 0, &value), PR_ERR_TOO_FEW_OBSERVATIONS);
    CHECK_STATUS(pr_sample_variance(x, 1, &value), PR_ERR_TOO_FEW_OBSERVATIONS);
    CHECK_STATUS(pr_sample_covariance(x, x, 1, &value), PR_ERR_TOO_FEW_OBSERVATIONS);
    CHECK_STATUS(pr_covariance_matrix(x, 1, 1, out), PR_ERR_TOO_FEW_OBSERVATIONS);
    CHECK_STATUS(pr_cumulative_returns(x, 0, out), PR_ERR_TOO_FEW_OBSERVATIONS);

    /* Invalid prices, and nothing is written when one is found */
    double bad_zero[3] = {100.0, 0.0, 101.0};
    double bad_negative[3] = {100.0, -5.0, 101.0};
    double bad_nan[3] = {100.0, NAN, 101.0};
    double bad_inf[3] = {100.0, INFINITY, 101.0};
    double untouched[2] = {42.0, 42.0};
    CHECK_STATUS(pr_daily_returns(bad_zero, 1, 3, untouched), PR_ERR_INVALID_PRICE);
    CHECK_STATUS(pr_daily_returns(bad_negative, 1, 3, out), PR_ERR_INVALID_PRICE);
    CHECK_STATUS(pr_daily_returns(bad_nan, 1, 3, out), PR_ERR_INVALID_PRICE);
    CHECK_STATUS(pr_daily_returns(bad_inf, 1, 3, out), PR_ERR_INVALID_PRICE);
    CHECK(untouched[0] == 42.0 && untouched[1] == 42.0);

    /* Invalid weights */
    double w_negative[3] = {0.6, 0.6, -0.2};
    double w_short[3] = {0.3333, 0.3333, 0.3333};
    double w_nan[2] = {0.5, NAN};
    double w_zero[3] = {0.0, 0.0, 0.0};
    double w_ok[3] = {0.5, 0.25, 0.25};
    CHECK_STATUS(pr_validate_weights(w_negative, 3), PR_ERR_INVALID_WEIGHTS);
    CHECK_STATUS(pr_validate_weights(w_short, 3), PR_ERR_INVALID_WEIGHTS);
    CHECK_STATUS(pr_validate_weights(w_nan, 2), PR_ERR_INVALID_WEIGHTS);
    CHECK_STATUS(pr_validate_weights(w_ok, 3), PR_OK);
    CHECK_STATUS(pr_normalize_weights(w_zero, 3, out), PR_ERR_INVALID_WEIGHTS);
    CHECK_STATUS(pr_normalize_weights(w_negative, 3, out), PR_ERR_INVALID_WEIGHTS);
    CHECK_STATUS(pr_portfolio_returns(x, 3, 1, w_short, out), PR_ERR_INVALID_WEIGHTS);
    CHECK_STATUS(pr_portfolio_variance(x, w_short, 3, &value), PR_ERR_INVALID_WEIGHTS);

    /* Zero variance: a constant price gives returns of exactly 0. */
    double flat_prices[4] = {50.0, 50.0, 50.0, 50.0};
    double flat_returns[3];
    double flat_cov[1];
    double flat_corr[1];
    CHECK_STATUS(pr_daily_returns(flat_prices, 1, 4, flat_returns), PR_OK);
    CHECK_STATUS(pr_covariance_matrix(flat_returns, 1, 3, flat_cov), PR_OK);
    CHECK(flat_cov[0] == 0.0);
    CHECK_STATUS(pr_correlation_matrix(flat_cov, 1, flat_corr), PR_ERR_ZERO_VARIANCE);
    CHECK_STATUS(pr_sharpe_ratio(0.0, 0.0, 0.04, &value), PR_ERR_ZERO_VARIANCE);

    /* Every status code has a message. */
    for (int code = PR_OK; code <= PR_ERR_ZERO_VARIANCE; code++) {
        CHECK(pr_status_message((pr_status)code) != NULL);
    }
}

/* ---- Concentration ---------------------------------------------------- */

static void test_concentration(void)
{
    printf("concentration\n");

    /* Values 50 / 30 / 20: weights 0.5, 0.3, 0.2; HHI = 0.25 + 0.09 + 0.04 = 0.38. */
    double values[3] = {50.0, 30.0, 20.0};
    double weights[3];
    double hhi, eff;
    CHECK_STATUS(pr_concentration(values, 3, weights, &hhi, &eff), PR_OK);
    CHECK_CLOSE(weights[0], 0.5);
    CHECK_CLOSE(weights[1], 0.3);
    CHECK_CLOSE(weights[2], 0.2);
    CHECK_CLOSE(hhi, 0.38);
    CHECK_CLOSE(eff, 1.0 / 0.38);

    /* Four equal positions: HHI 1/4, effective number 4. */
    double equal[4] = {7.0, 7.0, 7.0, 7.0};
    CHECK_STATUS(pr_concentration(equal, 4, NULL, &hhi, &eff), PR_OK);
    CHECK_CLOSE(hhi, 0.25);
    CHECK_CLOSE(eff, 4.0);

    /* Everything in one position, including when the others are zero. */
    double single[3] = {0.0, 125.0, 0.0};
    CHECK_STATUS(pr_concentration(single, 3, weights, &hhi, &eff), PR_OK);
    CHECK_CLOSE(hhi, 1.0);
    CHECK_CLOSE(eff, 1.0);
    CHECK(weights[0] == 0.0 && weights[1] == 1.0);

    /* Weights may be written over the input. */
    double in_place[2] = {1.0, 3.0};
    CHECK_STATUS(pr_concentration(in_place, 2, in_place, &hhi, &eff), PR_OK);
    CHECK_CLOSE(in_place[0], 0.25);
    CHECK_CLOSE(in_place[1], 0.75);
    CHECK_CLOSE(hhi, 0.625);

    /* Errors */
    double negative[2] = {10.0, -1.0};
    double zeros[2] = {0.0, 0.0};
    double not_finite[2] = {10.0, NAN};
    CHECK_STATUS(pr_concentration(NULL, 2, NULL, &hhi, &eff), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_concentration(values, 3, NULL, NULL, &eff), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_concentration(values, 3, NULL, &hhi, NULL), PR_ERR_NULL_POINTER);
    CHECK_STATUS(pr_concentration(values, 0, NULL, &hhi, &eff), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_concentration(negative, 2, NULL, &hhi, &eff), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_concentration(zeros, 2, NULL, &hhi, &eff), PR_ERR_INVALID_ARGUMENT);
    CHECK_STATUS(pr_concentration(not_finite, 2, NULL, &hhi, &eff), PR_ERR_INVALID_ARGUMENT);
}

int main(void)
{
    test_hand_cases();
    test_sample_data();
    test_identities();
    test_concentration();
    test_errors();

    printf("\n%d checks, %d failed\n", g_checks, g_failures);
    return g_failures == 0 ? 0 : 1;
}
