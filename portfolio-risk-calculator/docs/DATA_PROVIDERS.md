# Data Provider Comparison

**Researched:** 2026-11-10. Limits and terms change, so recheck the sources at the end of this document before Milestone 5 and again before public launch in Milestone 9.

## Requirements

A provider must meet all of these:

1. An official, documented API.
2. Daily adjusted close prices (splits and dividends) for US stocks.
3. At least 2 years of daily history on the plan we use, and 5 years later.
4. Terms that allow showing results on a free, public, educational website.
5. Limits a small site can stay within when it caches results on the server.

## Comparison

| | Alpha Vantage | Twelve Data | Yahoo Finance |
|---|---|---|---|
| Official API | Yes. REST API with a free key. | Yes. REST API with a free key (Basic plan). | No. Yahoo shut down its finance API in 2017. Libraries such as yfinance call undocumented endpoints. |
| Free limits | 25 requests per day | 8 API credits per minute, 800 per day | Undocumented. Requests can be throttled or blocked without notice. |
| Adjusted daily close, free | No. `TIME_SERIES_DAILY_ADJUSTED` is a premium function. The free `TIME_SERIES_DAILY` returns raw, unadjusted prices. | Yes. `time_series` with `adjust=all` returns split- and dividend-adjusted closes. Checked 2026-12-18: AAPL's 2025-01-02 close is 241.91130 with `adjust=all` and 243.85001 with `adjust=none`. | Available, but only through unofficial endpoints |
| 2 years of daily history, free | No. Free keys get only `outputsize=compact`, the latest 100 data points (about 5 months). `full` is premium. | Yes | Yes, unofficially |
| Public display | Not confirmed. The Terms of Service are a PDF and weren't reviewed for this comparison. Read them before using the data publicly. | Individual plans are for personal or internal use. Educational projects and student apps are listed as acceptable, but redistribution and commercial display to third parties aren't allowed. Public display requires attribution. The usage article doesn't name the free Basic plan. | The yfinance README says the Yahoo API is intended for personal use only. Yahoo can change or shut off the endpoints at any time. |
| Cheapest paid plan | About $49.99/month (third-party listing) | Grow plan from $29/month | None |
| Educational or non-profit access | "Unlimited API requests for verified open-source or educational projects." It doesn't say whether premium functions are included. | Free access to all plans for eligible non-profit organisations | None |
| Company profiles | Not checked | `/profile` needs the Grow plan or higher (checked 2026-12-18) | Only through unofficial endpoints |

## Recommendation

**Use Twelve Data's free Basic plan for development, and confirm the license in writing before the site goes public.**

It's the only one of the three whose free tier meets requirements 1 to 3. Alpha Vantage's free tier can't provide adjusted prices or 2 years of history. Yahoo has no official API.

Rate limits are workable with a cache. One `time_series` request per ticker covers the 2-year window, and Twelve Data charges 1 credit per symbol for it (verify in Milestone 5). Without a cache, 800 credits per day allows about 266 analyses of a three-stock portfolio per day, and 8 credits per minute allows about 2 per minute. With a cache that stores each ticker's series for a day, AAPL, NVDA and MSFT cost 3 credits per day no matter how many people visit.

Before Milestone 9:

1. Email Twelve Data support. Describe the site as a free, public, non-commercial educational project that shows derived risk figures (volatility, correlation) and may show price charts, caches data on the server for 24 hours, and shows attribution. Ask whether the Basic plan allows this. Price charts may count as displaying raw data, so ask about them separately from the derived figures.
2. If the answer is no, the options are:
   - Ask Alpha Vantage whether its educational program includes adjusted daily data.
   - Pay for a plan that includes public display rights.
   - Launch with user-supplied CSV files only, so the site displays no provider data.

Yahoo Finance isn't recommended. It's fine for personal spot checks, but don't build the adapter on it.

## API key handling

- The key lives in an environment variable on the server, for example `MARKET_DATA_API_KEY`. For local development it goes in `api/.env`, which `.gitignore` excludes.
- The key never appears in frontend code. Anything sent to the browser is readable by every visitor, including build-time variables such as Vite's `VITE_` variables.
- `api/` adds the key to outgoing provider requests only. Responses to the browser never contain it.
- Both Twelve Data and Alpha Vantage accept the key as a URL query parameter, so `api/` must not log full request URLs.
- If a key is ever committed, revoke it at the provider. Deleting the commit isn't enough, because copies of the history may already exist.

## Sources

- Alpha Vantage support FAQ (free limit, educational access, adjustment method): https://www.alphavantage.co/support/
- Alpha Vantage API documentation (`TIME_SERIES_DAILY`, `TIME_SERIES_DAILY_ADJUSTED`, `outputsize`): https://www.alphavantage.co/documentation/
- Alpha Vantage pricing, third-party listing: https://apis.io/plans/alpha-vantage/alpha-vantage-plans-pricing/
- Twelve Data plans and Basic limits: https://support.twelvedata.com/en/articles/5335783-trial
- Twelve Data credits and plan-specific endpoints (`/profile` needs Grow): https://support.twelvedata.com/en/articles/5615854-credits
- Twelve Data commercial and personal usage: https://support.twelvedata.com/en/articles/5332349-commercial-and-personal-usage
- Twelve Data attribution guidelines: https://support.twelvedata.com/en/articles/12647398-attribution-guidelines-for-using-twelve-data
- Twelve Data non-profit access: https://support.twelvedata.com/en/articles/11116616-non-profit-organisation-subscription
- Twelve Data Python client (`adjust` parameter on `time_series`): https://github.com/twelvedata/twelvedata-python
- yfinance README: https://github.com/ranaroussi/yfinance
- Yahoo Finance API shutdown history (Tiingo): https://www.tiingo.com/blog/yahoo-finance-api/
