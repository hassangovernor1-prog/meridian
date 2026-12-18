/*
 * Command-line portfolio risk report.
 *
 *   risk_cli PRICES.csv WEIGHTS [RISK_FREE_RATE] [--json]
 *
 * Native build only. It reads a CSV, calls the engine, and prints the results.
 * tests/wasm_vs_native.test.mjs compares its --json output with the browser
 * (WebAssembly) build of the same engine.
 */
#include <errno.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "covariance.h"
#include "csv.h"
#include "portfolio.h"
#include "returns.h"
#include "stats.h"

#define MIN_PRICES 3
#define MIN_RELIABLE_RETURNS 60

typedef struct {
    double mean;
    double stddev;
    double annual_volatility;
} asset_stats;

typedef struct {
    size_t n_assets;
    size_t n_returns;
    double *weights;
    double *returns;
    double *cov;
    double *corr;
    double *portfolio;
    asset_stats *assets;
    pr_status corr_status;
    double port_mean;
    double port_annual_return;
    double port_variance;
    double port_volatility;
    int has_rf;
    double rf;
    pr_status sharpe_status;
    double sharpe;
} report;

static void usage(const char *prog)
{
    fprintf(stderr,
            "Usage: %s PRICES.csv WEIGHTS [RISK_FREE_RATE] [--json]\n\n"
            "  PRICES.csv      Price file (format: docs/DATA_SPECIFICATION.md section 6)\n"
            "  WEIGHTS         Percentages in the file's column order, for example 40,30,30\n"
            "  RISK_FREE_RATE  Optional annual rate as a decimal, for example 0.04 for 4%%\n"
            "  --json          Machine-readable output with full precision\n\n"
            "Example: %s ../data/sample/fictional_prices.csv 40,30,30 0.04\n",
            prog, prog);
}

static int parse_number(const char *s, double *out)
{
    char *end;
    errno = 0;
    double value = strtod(s, &end);
    if (end == s || *end != '\0' || errno == ERANGE || !isfinite(value)) {
        return -1;
    }
    *out = value;
    return 0;
}

/* Parses "40,30,30" into fractions {0.4, 0.3, 0.3}. Returns the count, or 0 on error. */
static size_t parse_weights(const char *text, double *weights, size_t max)
{
    char buffer[512];
    if (strlen(text) >= sizeof buffer) {
        return 0;
    }
    strcpy(buffer, text);

    size_t count = 0;
    char *start = buffer;
    for (;;) {
        char *comma = strchr(start, ',');
        if (comma != NULL) {
            *comma = '\0';
        }
        double percent;
        if (count == max || parse_number(start, &percent) != 0) {
            return 0;
        }
        weights[count++] = percent / 100.0;
        if (comma == NULL) {
            return count;
        }
        start = comma + 1;
    }
}

static int fail(const char *what, pr_status status)
{
    fprintf(stderr, "error: %s: %s\n", what, pr_status_message(status));
    return 1;
}

static int compute(const pr_price_table *table, report *r)
{
    size_t n = r->n_assets;
    size_t n_returns = r->n_returns;
    pr_status s;

    s = pr_daily_returns(table->prices, n, table->n_dates, r->returns);
    if (s != PR_OK) {
        return fail("daily returns", s);
    }
    for (size_t i = 0; i < n; i++) {
        const double *series = r->returns + i * n_returns;
        double variance;
        if ((s = pr_mean(series, n_returns, &r->assets[i].mean)) != PR_OK ||
            (s = pr_sample_variance(series, n_returns, &variance)) != PR_OK ||
            (s = pr_sample_stddev(series, n_returns, &r->assets[i].stddev)) != PR_OK ||
            (s = pr_annualized_volatility(variance, &r->assets[i].annual_volatility)) != PR_OK) {
            return fail("asset statistics", s);
        }
    }
    if ((s = pr_covariance_matrix(r->returns, n, n_returns, r->cov)) != PR_OK) {
        return fail("covariance matrix", s);
    }
    /* Zero variance makes correlation undefined but doesn't stop the report. */
    r->corr_status = pr_correlation_matrix(r->cov, n, r->corr);

    if ((s = pr_portfolio_returns(r->returns, n, n_returns, r->weights, r->portfolio)) != PR_OK ||
        (s = pr_mean(r->portfolio, n_returns, &r->port_mean)) != PR_OK ||
        (s = pr_annualized_mean_return(r->port_mean, &r->port_annual_return)) != PR_OK ||
        (s = pr_portfolio_variance(r->cov, r->weights, n, &r->port_variance)) != PR_OK ||
        (s = pr_annualized_volatility(r->port_variance, &r->port_volatility)) != PR_OK) {
        return fail("portfolio statistics", s);
    }
    if (r->has_rf) {
        r->sharpe_status = pr_sharpe_ratio(r->port_mean, r->port_volatility, r->rf, &r->sharpe);
    }
    return 0;
}

static void print_json(const pr_price_table *table, const report *r)
{
    size_t n = r->n_assets;
    printf("{\n  \"tickers\": [");
    for (size_t i = 0; i < n; i++) {
        printf("%s\"%s\"", i ? ", " : "", table->tickers[i]);
    }
    printf("],\n");
    printf("  \"is_fictional\": %s,\n", table->is_fictional ? "true" : "false");
    printf("  \"first_date\": \"%s\",\n  \"last_date\": \"%s\",\n", table->first_date,
           table->last_date);
    printf("  \"n_prices\": %zu,\n  \"n_returns\": %zu,\n  \"dropped_dates\": %zu,\n",
           table->n_dates, r->n_returns, table->dropped_dates);
    printf("  \"weights\": [");
    for (size_t i = 0; i < n; i++) {
        printf("%s%.17g", i ? ", " : "", r->weights[i]);
    }
    printf("],\n  \"assets\": [\n");
    for (size_t i = 0; i < n; i++) {
        printf("    {\"ticker\": \"%s\", \"mean_daily_return\": %.17g, \"daily_stddev\": %.17g, "
               "\"annual_volatility\": %.17g}%s\n",
               table->tickers[i], r->assets[i].mean, r->assets[i].stddev,
               r->assets[i].annual_volatility, i + 1 < n ? "," : "");
    }
    printf("  ],\n  \"covariance\": [");
    for (size_t i = 0; i < n * n; i++) {
        printf("%s%.17g", i ? ", " : "", r->cov[i]);
    }
    printf("],\n  \"correlation\": ");
    if (r->corr_status == PR_OK) {
        printf("[");
        for (size_t i = 0; i < n * n; i++) {
            printf("%s%.17g", i ? ", " : "", r->corr[i]);
        }
        printf("]");
    } else {
        printf("null");
    }
    printf(",\n  \"portfolio\": {\n");
    printf("    \"mean_daily_return\": %.17g,\n", r->port_mean);
    printf("    \"annualized_mean_return\": %.17g,\n", r->port_annual_return);
    printf("    \"daily_variance\": %.17g,\n", r->port_variance);
    printf("    \"annual_volatility\": %.17g,\n", r->port_volatility);
    if (r->has_rf && r->sharpe_status == PR_OK) {
        printf("    \"sharpe_ratio\": %.17g\n", r->sharpe);
    } else {
        printf("    \"sharpe_ratio\": null\n");
    }
    printf("  }\n}\n");
}

static void print_text(const char *path, const pr_price_table *table, const report *r)
{
    size_t n = r->n_assets;
    printf("Portfolio risk report\n");
    printf("File:  %s\n", path);
    if (table->is_fictional) {
        printf("NOTE:  FICTIONAL TEST DATA. These are not real market prices.\n");
    }
    printf("Dates: %s to %s (%zu prices, %zu daily returns, %zu dates dropped)\n",
           table->first_date, table->last_date, table->n_dates, r->n_returns,
           table->dropped_dates);
    if (r->n_returns < MIN_RELIABLE_RETURNS) {
        printf("NOTE:  Fewer than %d returns, so these estimates are unreliable.\n",
               MIN_RELIABLE_RETURNS);
    }
    printf("Assumption: weights stay constant (the portfolio is rebalanced every day).\n\n");

    printf("%-8s %9s %12s %11s %12s\n", "Asset", "Weight", "Mean daily", "Daily std",
           "Annual vol");
    for (size_t i = 0; i < n; i++) {
        printf("%-8s %8.2f%% %11.4f%% %10.4f%% %11.2f%%\n", table->tickers[i],
               100.0 * r->weights[i], 100.0 * r->assets[i].mean, 100.0 * r->assets[i].stddev,
               100.0 * r->assets[i].annual_volatility);
    }

    printf("\nCovariance of daily returns\n%-8s", "");
    for (size_t j = 0; j < n; j++) {
        printf(" %12s", table->tickers[j]);
    }
    printf("\n");
    for (size_t i = 0; i < n; i++) {
        printf("%-8s", table->tickers[i]);
        for (size_t j = 0; j < n; j++) {
            printf(" %12.4e", r->cov[i * n + j]);
        }
        printf("\n");
    }

    printf("\nCorrelation\n");
    if (r->corr_status != PR_OK) {
        printf("  Not available: %s\n", pr_status_message(r->corr_status));
    } else {
        printf("%-8s", "");
        for (size_t j = 0; j < n; j++) {
            printf(" %8s", table->tickers[j]);
        }
        printf("\n");
        for (size_t i = 0; i < n; i++) {
            printf("%-8s", table->tickers[i]);
            for (size_t j = 0; j < n; j++) {
                printf(" %8.4f", r->corr[i * n + j]);
            }
            printf("\n");
        }
    }

    printf("\nPortfolio\n");
    printf("  Mean daily return          %10.4f%%\n", 100.0 * r->port_mean);
    printf("  Annualized mean return     %10.2f%%  (252 x daily mean)\n",
           100.0 * r->port_annual_return);
    printf("  Daily variance             %10.4e\n", r->port_variance);
    printf("  Annualized volatility      %10.2f%%\n", 100.0 * r->port_volatility);
    if (!r->has_rf) {
        printf("  Sharpe ratio               not reported (no risk-free rate given)\n");
    } else if (r->sharpe_status != PR_OK) {
        printf("  Sharpe ratio               undefined: %s\n",
               pr_status_message(r->sharpe_status));
    } else {
        printf("  Sharpe ratio (rf %.2f%%)    %10.2f\n", 100.0 * r->rf, r->sharpe);
    }
}

int main(int argc, char **argv)
{
    const char *positional[3];
    size_t n_positional = 0;
    int json = 0;

    for (int k = 1; k < argc; k++) {
        if (strcmp(argv[k], "--json") == 0) {
            json = 1;
        } else if (strcmp(argv[k], "--help") == 0 || strcmp(argv[k], "-h") == 0) {
            usage(argv[0]);
            return 0;
        } else if (n_positional < 3) {
            positional[n_positional++] = argv[k];
        } else {
            usage(argv[0]);
            return 2;
        }
    }
    if (n_positional < 2) {
        usage(argv[0]);
        return 2;
    }

    pr_price_table table;
    char error[256];
    if (pr_csv_load(positional[0], &table, error, sizeof error) != 0) {
        fprintf(stderr, "error: %s\n", error);
        return 1;
    }

    int exit_code = 1;
    report r;
    memset(&r, 0, sizeof r);
    r.n_assets = table.n_assets;

    if (table.n_dates < MIN_PRICES) {
        fprintf(stderr, "error: need at least %d dates with prices for every asset, found %zu\n",
                MIN_PRICES, table.n_dates);
        goto cleanup;
    }
    r.n_returns = table.n_dates - 1;

    if (n_positional == 3) {
        if (parse_number(positional[2], &r.rf) != 0) {
            fprintf(stderr, "error: risk-free rate \"%s\" is not a number\n", positional[2]);
            goto cleanup;
        }
        r.has_rf = 1;
    }

    size_t n = r.n_assets;
    r.weights = malloc(n * sizeof *r.weights);
    r.returns = malloc(n * r.n_returns * sizeof *r.returns);
    r.cov = malloc(n * n * sizeof *r.cov);
    r.corr = malloc(n * n * sizeof *r.corr);
    r.portfolio = malloc(r.n_returns * sizeof *r.portfolio);
    r.assets = malloc(n * sizeof *r.assets);
    if (!r.weights || !r.returns || !r.cov || !r.corr || !r.portfolio || !r.assets) {
        fprintf(stderr, "error: out of memory\n");
        goto cleanup;
    }

    if (parse_weights(positional[1], r.weights, n) != n) {
        fprintf(stderr, "error: give %zu weights in percent, separated by commas, in the order ",
                n);
        for (size_t i = 0; i < n; i++) {
            fprintf(stderr, "%s%s", i ? "," : "", table.tickers[i]);
        }
        fprintf(stderr, "\n");
        goto cleanup;
    }
    pr_status ws = pr_validate_weights(r.weights, n);
    if (ws != PR_OK) {
        double sum = 0.0;
        for (size_t i = 0; i < n; i++) {
            sum += r.weights[i];
        }
        fprintf(stderr, "error: %s (they add up to %.4f%%)\n", pr_status_message(ws),
                100.0 * sum);
        goto cleanup;
    }

    if (compute(&table, &r) != 0) {
        goto cleanup;
    }
    if (json) {
        print_json(&table, &r);
    } else {
        print_text(positional[0], &table, &r);
    }
    exit_code = 0;

cleanup:
    free(r.weights);
    free(r.returns);
    free(r.cov);
    free(r.corr);
    free(r.portfolio);
    free(r.assets);
    pr_csv_free(&table);
    return exit_code;
}
