#include "status.h"

const char *pr_status_message(pr_status status)
{
    switch (status) {
    case PR_OK:
        return "OK";
    case PR_ERR_NULL_POINTER:
        return "A required input was missing";
    case PR_ERR_INVALID_ARGUMENT:
        return "An input count or value was out of range";
    case PR_ERR_TOO_FEW_OBSERVATIONS:
        return "Not enough observations for this calculation";
    case PR_ERR_INVALID_PRICE:
        return "A price was zero, negative or not a number";
    case PR_ERR_INVALID_WEIGHTS:
        return "Weights must be zero or positive and add up to 100%";
    case PR_ERR_ZERO_VARIANCE:
        return "A series has zero variance, so the result is undefined";
    }
    return "Unknown status code";
}
