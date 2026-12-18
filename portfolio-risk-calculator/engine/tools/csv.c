#include "csv.h"

#include <ctype.h>
#include <errno.h>
#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAX_LINE 4096
#define MAX_FIELDS 64

static void set_error(char *error, size_t error_size, const char *fmt, ...)
{
    if (error == NULL || error_size == 0) {
        return;
    }
    va_list args;
    va_start(args, fmt);
    vsnprintf(error, error_size, fmt, args);
    va_end(args);
}

/* Removes a trailing "\n" or "\r\n". Returns 0 if the line had no newline
   and filled the buffer, which means it was too long. */
static int strip_newline(char *line, size_t capacity)
{
    size_t len = strlen(line);
    int had_newline = len > 0 && line[len - 1] == '\n';
    while (len > 0 && (line[len - 1] == '\n' || line[len - 1] == '\r')) {
        line[--len] = '\0';
    }
    return had_newline || len + 1 < capacity;
}

/* Splits `line` in place at commas. Empty fields are kept as "". */
static size_t split_fields(char *line, char **fields, size_t max_fields)
{
    size_t count = 0;
    char *start = line;
    for (;;) {
        if (count == max_fields) {
            return max_fields + 1;
        }
        char *comma = strchr(start, ',');
        fields[count++] = start;
        if (comma == NULL) {
            break;
        }
        *comma = '\0';
        start = comma + 1;
    }
    return count;
}

static int is_valid_ticker(const char *s)
{
    size_t len = strlen(s);
    if (len == 0 || len > PR_MAX_TICKER_LEN) {
        return 0;
    }
    for (size_t k = 0; k < len; k++) {
        unsigned char ch = (unsigned char)s[k];
        if (!(isupper(ch) || isdigit(ch) || ch == '.' || ch == '-')) {
            return 0;
        }
    }
    return 1;
}

static int is_valid_date(const char *s)
{
    if (strlen(s) != PR_DATE_LEN || s[4] != '-' || s[7] != '-') {
        return 0;
    }
    for (size_t k = 0; k < PR_DATE_LEN; k++) {
        if (k != 4 && k != 7 && !isdigit((unsigned char)s[k])) {
            return 0;
        }
    }
    return 1;
}

/* Parses a price. Returns 0 on success, -1 if the text isn't a finite number > 0. */
static int parse_price(const char *s, double *out)
{
    char *end;
    errno = 0;
    double value = strtod(s, &end);
    if (end == s || *end != '\0' || errno == ERANGE || !isfinite(value) || value <= 0.0) {
        return -1;
    }
    *out = value;
    return 0;
}

void pr_csv_free(pr_price_table *table)
{
    if (table == NULL) {
        return;
    }
    free(table->tickers);
    free(table->prices);
    memset(table, 0, sizeof *table);
}

int pr_csv_load(const char *path, pr_price_table *table, char *error, size_t error_size)
{
    if (path == NULL || table == NULL) {
        set_error(error, error_size, "missing path or table");
        return -1;
    }
    memset(table, 0, sizeof *table);

    FILE *file = fopen(path, "r");
    if (file == NULL) {
        set_error(error, error_size, "cannot open %s", path);
        return -1;
    }

    char line[MAX_LINE];
    char *fields[MAX_FIELDS + 1];
    char prev_date[PR_DATE_LEN + 1] = "";
    double *rows = NULL; /* Row-major while reading: one row of n_assets per date */
    size_t row_capacity = 0;
    size_t line_no = 0;
    int have_header = 0;
    int first_content_line = 1;
    int ok = 0;

    while (fgets(line, sizeof line, file) != NULL) {
        line_no++;
        if (!strip_newline(line, sizeof line)) {
            set_error(error, error_size, "line %zu is longer than %d characters", line_no,
                      MAX_LINE - 2);
            goto done;
        }
        if (line[0] == '\0') {
            continue;
        }
        if (line[0] == '#') {
            if (first_content_line && strncmp(line, "# FICTIONAL TEST DATA", 21) == 0) {
                table->is_fictional = 1;
            }
            first_content_line = 0;
            continue;
        }
        first_content_line = 0;

        size_t n_fields = split_fields(line, fields, MAX_FIELDS);
        if (n_fields > MAX_FIELDS) {
            set_error(error, error_size, "line %zu has more than %d columns", line_no,
                      MAX_FIELDS);
            goto done;
        }

        if (!have_header) {
            if (n_fields < 2 || strcmp(fields[0], "date") != 0) {
                set_error(error, error_size,
                          "line %zu: header must be \"date\" followed by ticker symbols", line_no);
                goto done;
            }
            table->n_assets = n_fields - 1;
            table->tickers = calloc(table->n_assets, sizeof *table->tickers);
            if (table->tickers == NULL) {
                set_error(error, error_size, "out of memory");
                goto done;
            }
            for (size_t i = 0; i < table->n_assets; i++) {
                if (!is_valid_ticker(fields[i + 1])) {
                    set_error(error, error_size, "line %zu: invalid ticker \"%s\"", line_no,
                              fields[i + 1]);
                    goto done;
                }
                for (size_t j = 0; j < i; j++) {
                    if (strcmp(table->tickers[j], fields[i + 1]) == 0) {
                        set_error(error, error_size, "line %zu: ticker %s appears twice",
                                  line_no, fields[i + 1]);
                        goto done;
                    }
                }
                strcpy(table->tickers[i], fields[i + 1]);
            }
            have_header = 1;
            continue;
        }

        if (n_fields != table->n_assets + 1) {
            set_error(error, error_size, "line %zu: expected %zu columns, found %zu", line_no,
                      table->n_assets + 1, n_fields);
            goto done;
        }
        const char *date = fields[0];
        if (!is_valid_date(date)) {
            set_error(error, error_size, "line %zu: date \"%s\" is not YYYY-MM-DD", line_no,
                      date);
            goto done;
        }
        if (prev_date[0] != '\0' && strcmp(date, prev_date) <= 0) {
            set_error(error, error_size, "line %zu: date %s is not after %s", line_no, date,
                      prev_date);
            goto done;
        }
        strcpy(prev_date, date);

        /* An empty field is a missing observation: drop the whole date. */
        int missing = 0;
        for (size_t i = 0; i < table->n_assets; i++) {
            if (fields[i + 1][0] == '\0') {
                missing = 1;
            }
        }
        if (missing) {
            table->dropped_dates++;
            continue;
        }

        if (table->n_dates == row_capacity) {
            size_t new_capacity = row_capacity == 0 ? 256 : row_capacity * 2;
            double *grown = realloc(rows, new_capacity * table->n_assets * sizeof *rows);
            if (grown == NULL) {
                set_error(error, error_size, "out of memory");
                goto done;
            }
            rows = grown;
            row_capacity = new_capacity;
        }
        double *row = rows + table->n_dates * table->n_assets;
        for (size_t i = 0; i < table->n_assets; i++) {
            if (parse_price(fields[i + 1], &row[i]) != 0) {
                set_error(error, error_size, "line %zu: %s price \"%s\" on %s is not a number > 0",
                          line_no, table->tickers[i], fields[i + 1], date);
                goto done;
            }
        }
        if (table->n_dates == 0) {
            strcpy(table->first_date, date);
        }
        strcpy(table->last_date, date);
        table->n_dates++;
    }

    if (ferror(file)) {
        set_error(error, error_size, "error reading %s", path);
        goto done;
    }
    if (!have_header) {
        set_error(error, error_size, "%s has no header line", path);
        goto done;
    }
    if (table->n_dates == 0) {
        set_error(error, error_size, "%s has no complete rows of prices", path);
        goto done;
    }

    /* Transpose from one row per date to the engine's asset-major layout. */
    table->prices = malloc(table->n_assets * table->n_dates * sizeof *table->prices);
    if (table->prices == NULL) {
        set_error(error, error_size, "out of memory");
        goto done;
    }
    for (size_t t = 0; t < table->n_dates; t++) {
        for (size_t i = 0; i < table->n_assets; i++) {
            table->prices[i * table->n_dates + t] = rows[t * table->n_assets + i];
        }
    }
    ok = 1;

done:
    free(rows);
    fclose(file);
    if (!ok) {
        pr_csv_free(table);
        return -1;
    }
    return 0;
}
