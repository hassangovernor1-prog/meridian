#ifndef PR_CSV_H
#define PR_CSV_H

/*
 * Price CSV loader for the native command-line tool.
 *
 * This file is part of engine/tools, not the engine: it reads files and
 * allocates memory, which the engine itself never does. It is not compiled
 * into the WebAssembly build. The file format is defined in
 * docs/DATA_SPECIFICATION.md section 6.
 */

#include <stddef.h>

#define PR_MAX_TICKER_LEN 10
#define PR_DATE_LEN 10 /* YYYY-MM-DD */

typedef struct {
    size_t n_assets;
    size_t n_dates;        /* Dates kept after dropping rows with a missing price */
    size_t dropped_dates;  /* Rows dropped because a price was missing */
    int is_fictional;      /* 1 if the file starts with "# FICTIONAL TEST DATA" */
    char (*tickers)[PR_MAX_TICKER_LEN + 1];
    char first_date[PR_DATE_LEN + 1];
    char last_date[PR_DATE_LEN + 1];
    double *prices;        /* n_assets x n_dates, asset-major */
} pr_price_table;

/*
 * Loads a price CSV. Returns 0 on success. On failure returns -1, writes a
 * message that includes the line number into `error`, and leaves `table`
 * empty. Call pr_csv_free on success.
 */
int pr_csv_load(const char *path, pr_price_table *table, char *error, size_t error_size);

void pr_csv_free(pr_price_table *table);

#endif /* PR_CSV_H */
