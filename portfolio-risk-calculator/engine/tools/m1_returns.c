/*
 * Milestone 1 learning exercise (assignment 1.2): store the fictional AAPL
 * prices in an array and print them. The real engine is in engine/src.
 *
 *   gcc -std=c11 -Wall -Wextra -pedantic m1_returns.c -o m1_returns.exe
 */
#include <stdio.h>

int main(void)
{
    printf("Portfolio risk calculator\n");

    double prices[] = {100.00, 101.00, 100.50, 102.00, 101.20, 99.80,
                       100.60, 101.90, 101.30, 102.50, 103.00};
    size_t n = sizeof(prices) / sizeof(prices[0]);

    for (size_t t = 0; t < n; t++) {
        printf("t=%zu price=%.2f\n", t, prices[t]);
    }

    return 0;
}
