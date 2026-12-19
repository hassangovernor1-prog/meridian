# Data Specification

**Status:** Approved and implemented; section 10 added for Meridian Phase 1. **Last updated:** 2026-12-18.

This document defines the data the project uses, its format at each stage, and the rules for missing or invalid data. Section 7 defines every calculation. The C engine and its tests must match those definitions.

## 1. Scope

| Item | First version | Later |
|---|---|---|
| Tickers | AAPL, NVDA, MSFT | Any US stock ticker the data provider supports |
| Frequency | Daily | Daily only |
| Lookback period | 2 years | 1, 3 or 5 years |
| Price | Adjusted close (splits and cash dividends) | Same |
| Currency | USD | USD only. Mixed currencies are out of scope. |
| Positions | Long only (every weight ≥ 0) | Same |

## 2. Data stages

Data passes through four stages. Each stage has one producer, and only stage 4 reaches C.

| Stage | Producer | Format | Defined in |
|---|---|---|---|
| 1. Raw provider response | Data provider | Provider-specific | Not defined here. Only `api/` reads it. |
| 2. Normalized asset series | `api/` provider adapter | JSON, one object per ticker | Section 3 |
| 3. Aligned dataset | Frontend data layer (JavaScript) | Common dates and a price table | Section 4 |
| 4. Engine input | WebAssembly wrapper (JavaScript) | C arrays | Section 5 |

Local CSV files (section 6) are stage 3 data stored on disk.

## 3. Normalized asset series (stage 2)

One object per ticker. It holds the provider's values with only the format changed: no rounding, filling or smoothing. The example below uses the fictional sample data.

```json
{
  "ticker": "AAPL",
  "currency": "USD",
  "price_type": "adjusted_close",
  "source": "sample",
  "is_fictional": true,
  "retrieved_at": "2026-11-10T21:30:00Z",
  "dates": ["2025-03-03", "2025-03-04", "2025-03-05"],
  "adj_close": [100.00, 101.00, 100.50]
}
```

| Field | Rule |
|---|---|
| `ticker` | Uppercase, 1 to 10 characters from A–Z, 0–9, `.` and `-` (for example `BRK.B`). `api/` rejects anything else. |
| `currency` | `"USD"` |
| `price_type` | `"adjusted_close"` |
| `source` | Provider identifier, for example `"twelvedata"`, or `"sample"` for fictional files |
| `is_fictional` | `true` only for files in `data/sample/` |
| `retrieved_at` | UTC time the provider was called, ISO 8601 |
| `dates` | `YYYY-MM-DD` exchange trading days, strictly ascending, no duplicates |
| `adj_close` | Finite numbers greater than 0, same length as `dates`. `adj_close[k]` is the price on `dates[k]`. |

## 4. Aligned dataset (stage 3)

The data layer combines the selected assets into one table in which every asset has a price on every date.

| Field | Meaning |
|---|---|
| `tickers` | Asset order. Position `i` in this list is asset `i` everywhere else, including weights and matrix rows. |
| `dates` | Common trading dates, ascending |
| `prices` | `prices[i][t]` is the adjusted close of asset `i` on `dates[t]` |
| `report` | Requested period, effective start and end dates, number of dropped dates, sources and retrieval times |

### Alignment rules

1. **End date:** the latest date that every asset has.
2. **Start date:** the end date minus the requested number of calendar years (2 by default).
3. **Common dates:** keep a date only if every asset has a price on it (an inner join). Drop the others.
4. **No filling:** never forward-fill, interpolate, average or zero-fill a missing price.
5. **Report:** show the effective date range and how many dates were dropped.

A return computed across a dropped date covers more than one trading day. That's acceptable when few dates are dropped, which is why the count is reported.

### Missing and invalid data

| Situation | Action |
|---|---|
| A date is missing for some assets | Drop that date for all assets and count it |
| An asset's history starts after the start date (for example, a recent listing) | Start the window at that asset's first date and show the effective start date |
| A price is ≤ 0, not a number, or infinite | Reject that asset's series with an error naming the ticker and date. Don't drop it silently, because a bad price usually means the feed is wrong. |
| A date appears twice in one series | Reject the series |
| Dates are out of order | The adapter sorts them ascending, then checks for duplicates |
| Fewer than 3 common dates | Reject. Sample variance needs at least 2 returns. |
| Fewer than 61 common dates (60 returns) | Allow, with a warning that the estimates are unreliable |
| Provider error or rate limit | Show the error. Never substitute fictional data or invented values. |

## 5. Engine input (stage 4)

The engine works in two steps, both written in C:

1. **Returns step** (calculation 1): prices in, daily returns out.
2. **Risk step** (calculations 2 to 10): number of assets, number of observations, weights and the returns matrix in; statistics out.

The JavaScript wrapper calls step 1 and passes its output to step 2. The engine never receives tickers, dates or JSON.

| Name | C type | Meaning |
|---|---|---|
| `n_assets` | `size_t` | Number of assets, at least 1 |
| `n_prices` | `size_t` | Number of common dates, at least 3 |
| `n_returns` | `size_t` | Number of return observations, equal to `n_prices − 1` |
| `prices` | `const double *` | `n_assets × n_prices` values |
| `returns` | `double *` | `n_assets × n_returns` values, written by step 1 and read by step 2 |
| `weights` | `const double *` | `n_assets` values, as fractions rather than percentages |
| `rf_annual` | `double` | Annual risk-free rate as a decimal (4% is `0.04`). Used only for the Sharpe ratio. |

### Matrix layout

Each matrix is stored as one flat array in **asset-major** order: all of asset 0's values, then all of asset 1's, and so on.

```
prices [i * n_prices  + t]   price of asset i on date t
returns[i * n_returns + t]   return of asset i at time t
```

Asset-major order keeps each asset's series contiguous. A function that works on one series, such as a mean, can be given the address of asset `i`'s first value and the length `n_returns`.

CSV files store one row per date, so loading one means transposing it into this layout.

Covariance and correlation outputs are flat `n_assets × n_assets` arrays. Entry `(i, j)` is at `[i * n_assets + j]`.

### Weights

- The UI accepts percentages and divides them by 100 before calling the engine.
- Each weight must be ≥ 0.
- The weights must sum to 1 within `1e-6`.
- If they don't (for example, 33.33% × 3 = 99.99%), the UI asks the user whether to rescale them proportionally to 100%. The engine's normalization function runs only after the user agrees. Weights are never changed silently.
- If every weight is 0, the input is rejected.

### Risk-free rate

Optional. If the user doesn't supply one, the Sharpe ratio isn't reported. The engine never assumes 0%.

## 6. Local CSV format

Used for fictional sample data now and for test fixtures later.

- UTF-8 text, comma-separated, `\n` or `\r\n` line endings.
- Lines starting with `#` are comments. Fictional files must start with `# FICTIONAL TEST DATA`.
- The first non-comment line is the header: `date` followed by the ticker symbols.
- One row per trading date, in ascending order.
- Prices use `.` as the decimal point, with no thousands separators or currency symbols.
- An empty field means a missing observation. Only alignment test fixtures may contain empty fields. The sample file has none.

Example from `data/sample/fictional_prices.csv`:

```
# FICTIONAL TEST DATA - NOT REAL MARKET PRICES
date,AAPL,NVDA,MSFT
2025-03-03,100.00,50.00,200.00
2025-03-04,101.00,51.50,201.00
```

## 7. Calculation definitions

Notation: $P_{i,t}$ is the adjusted close of asset $i$ on date $t$, for $t = 0, \dots, T$. $T$ is the number of returns (`n_returns`), $n$ is the number of assets, and $w_i$ is the weight of asset $i$.

**1. Daily simple return**

$$r_{i,t} = \frac{P_{i,t}}{P_{i,t-1}} - 1 \qquad t = 1, \dots, T$$

The project uses simple returns rather than log returns because a portfolio's simple return is exactly the weighted sum of its assets' simple returns (definition 3). That isn't true for log returns.

**2. Mean daily return**

$$\bar{r}_i = \frac{1}{T} \sum_{t=1}^{T} r_{i,t}$$

**3. Portfolio daily return**

$$r_{p,t} = \sum_{i=1}^{n} w_i \, r_{i,t}$$

**4. Sample variance** (denominator $T - 1$)

$$s_i^2 = \frac{1}{T-1} \sum_{t=1}^{T} \left( r_{i,t} - \bar{r}_i \right)^2$$

**5. Sample standard deviation**

$$s_i = \sqrt{s_i^2}$$

**6. Sample covariance** (denominator $T - 1$)

$$\Sigma_{ij} = \frac{1}{T-1} \sum_{t=1}^{T} \left( r_{i,t} - \bar{r}_i \right) \left( r_{j,t} - \bar{r}_j \right)$$

$\Sigma_{ii} = s_i^2$, and $\Sigma_{ij} = \Sigma_{ji}$.

**7. Correlation**

$$\rho_{ij} = \frac{\Sigma_{ij}}{s_i \, s_j}$$

Undefined when $s_i = 0$ (a constant price). The engine returns an error in that case.

**8. Portfolio variance** (daily)

$$\sigma_p^2 = \sum_{i=1}^{n} \sum_{j=1}^{n} w_i \, w_j \, \Sigma_{ij} = w^\top \Sigma \, w$$

This equals the sample variance of the portfolio return series $r_{p,t}$, which gives the tests an independent cross-check.

**9. Annualized portfolio volatility**

$$\sigma_{p,\text{annual}} = \sqrt{\sigma_p^2} \cdot \sqrt{252}$$

**10. Sharpe ratio** (only when a risk-free rate is supplied)

$$\text{Sharpe} = \frac{252 \, \bar{r}_p - r_f}{\sigma_{p,\text{annual}}}$$

$\bar{r}_p$ is the mean of $r_{p,t}$, and $r_f$ is `rf_annual`. Undefined when $\sigma_{p,\text{annual}} = 0$.

**Constants:** 252 trading days per year. Variance and covariance use the sample denominator $T - 1$.

## 8. Assumptions

- **Constant weights (daily rebalancing).** Definition 3 applies the same weights every day. That describes a portfolio rebalanced back to its target weights at every close, with no trading costs or taxes. A buy-and-hold portfolio's weights drift as prices move, so its real risk would differ. The UI states this assumption next to the results.
- **History isn't a forecast.** Every result describes the chosen period only.
- **Square-root-of-time scaling.** Annualizing by $\sqrt{252}$ assumes daily returns are independent with constant variance. Real returns only approximate this.
- **Arithmetic annual mean.** $252 \, \bar{r}_p$ is not the compound annual growth rate.
- **The provider's adjustment method.** The engine uses adjusted closes as delivered.

## 9. Data integrity

- Never fabricate, fill or smooth historical prices.
- Fictional data lives only in `data/sample/`, is labeled inside each file, and sets `is_fictional: true`. The UI shows a "Fictional sample data" banner whenever it's in use.
- Every result shows its data source, retrieval time and effective date range.

## 10. Portfolio accounting

Implemented in `frontend/src/portfolio/ledger.js` and `valuation.js`, and tested in `portfolio.test.js`.

### Transactions

| Type | Fields | Cash change |
|---|---|---|
| Deposit | amount | + amount |
| Withdrawal | amount | − amount |
| Buy | ticker, shares, price, fee | − (shares × price + fee) |
| Sell | ticker, shares, price, fee | + (shares × price − fee) |
| Dividend | ticker, amount | + amount |
| Interest | amount | + amount |

Every transaction has a date (`YYYY-MM-DD`, not in the future) and an entry number. Transactions apply in date order, and those on the same date apply in the order they were entered. Amounts, shares and prices must be greater than 0; fees must be 0 or more.

### Rules

- Cash can never be negative. A buy or withdrawal that would need more cash than was available on its date is rejected. The form can optionally record a deposit for exactly the shortfall, rounded up to the cent, dated the same day and applied just before the buy.
- A sale can't be larger than the shares held on its date.
- A sell fee can't be larger than the sale value.
- Deleting a transaction is refused if a later transaction would then break a rule.

### Cost basis (FIFO)

Each buy creates a lot with cost per share = (shares × price + fee) / shares. A sale removes shares from the oldest lots first.

- Cost removed = Σ (shares taken from lot × lot cost per share)
- Realized P/L of the sale = (shares × price − fee) − cost removed
- Cost basis of a position = Σ over remaining lots of shares × cost per share
- Average cost = cost basis / shares held (display only)

### Valuation

With a price P for each open position:

- Market value = shares × P
- Unrealized P/L = market value − cost basis, and unrealized return = unrealized P/L / cost basis
- Net contributions = deposits − withdrawals
- Total value = cash + Σ market values
- Total P/L = total value − net contributions = unrealized P/L + realized P/L + dividends + interest
- Total return = total P/L / net contributions (only when net contributions > 0)

Total return is a simple return. It ignores when money was added, so a large recent deposit lowers it. A time-weighted return needs a daily value history and is added with market data.

If any open position has no price, total value, unrealized P/L, total P/L and total return are not shown, rather than treating the missing price as zero. Allocation weights then use cost basis instead of market value, and the screen says so.

### Allocation and concentration

Computed by `pr_concentration` in the C engine from position values (market values when every holding has a price, cost basis otherwise):

- Weight of holding i: wᵢ = valueᵢ / Σ values
- Herfindahl-Hirschman index: HHI = Σ wᵢ², over invested holdings only (cash excluded)
- Effective number of holdings = 1 / HHI

Cash share = cash / (cash + Σ values). Target weights are percentages per ticker that add up to at most 100%; the rest is the cash target. Drift = actual weight − target weight, in percentage points.

### Prices

| Source | Meaning | Label |
|---|---|---|
| `manual` | Typed in by the user, with the date it applies to | "Manual price" |
| `demo` | Invented for the demo portfolio | "Demo · fictional" |

The demo portfolio uses tickers that don't exist (`DEMO-A` to `DEMO-D`), so its prices can't be confused with real market data.
