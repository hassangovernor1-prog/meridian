#ifndef PR_STATUS_H
#define PR_STATUS_H

/*
 * Status codes returned by every engine function.
 *
 * The numbers are fixed because the JavaScript wrapper compares them
 * directly. Add new codes at the end; never renumber existing ones.
 */
typedef enum {
    PR_OK = 0,
    PR_ERR_NULL_POINTER = 1,         /* A required pointer argument was NULL */
    PR_ERR_INVALID_ARGUMENT = 2,     /* A count was 0, or a scalar was NaN, infinite or out of range */
    PR_ERR_TOO_FEW_OBSERVATIONS = 3, /* Not enough data points for the calculation */
    PR_ERR_INVALID_PRICE = 4,        /* A price was <= 0, NaN or infinite */
    PR_ERR_INVALID_WEIGHTS = 5,      /* A weight was negative or not finite, or the sum was wrong */
    PR_ERR_ZERO_VARIANCE = 6         /* A series had zero variance, so the result is undefined */
} pr_status;

/* Returns a short English description of a status code. Never returns NULL. */
const char *pr_status_message(pr_status status);

#endif /* PR_STATUS_H */
