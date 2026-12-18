# Milestone Checklist

**Status:** Milestones 0 to 8 are built and tested. Milestone 9 needs steps only the project owner can do. **Last updated:** 2026-12-18.

## Milestone 0: Planning (done)

- [x] Folder structure
- [x] Data specification, architecture, provider comparison and this checklist
- [x] Fictional sample CSV

## Milestones 1 to 3: C engine (done)

- [x] Daily returns and cumulative returns (`engine/src/returns.c`)
- [x] Mean, sample variance and sample standard deviation, N − 1 (`stats.c`)
- [x] Covariance and correlation matrices (`covariance.c`)
- [x] Weight validation, and normalization that runs only after the user agrees (`portfolio.c`)
- [x] Portfolio returns, portfolio variance wᵀΣw, annualized volatility (√252), annualized mean return
- [x] Sharpe ratio, only when a risk-free rate is given
- [x] Status codes for every failure (`status.h`)
- [x] Compiles with `-std=c11 -Wall -Wextra -pedantic -Werror`

## Milestone 4: Testing and mathematical validation (done)

- [x] Reference values computed with exact fractions by an independent Python script (`engine/tests/reference/`)
- [x] Hand-checkable cases, such as the variance of {2, 4, 4, 4, 5, 5, 7, 9} being 32/7
- [x] Identities: wᵀΣw equals the variance of the portfolio return series; Σ is symmetric; the correlation diagonal is 1
- [x] A test for every status code
- [x] Confirmed the tests catch bugs: dividing variance by N instead of N − 1 fails 12 checks
- [x] Test approach chosen: our own check macros, no library

## Milestone 5: Data retrieval and CSV processing (done)

- [x] C CSV loader and command-line report (`engine/tools/`)
- [x] Hosting chosen: Vercel
- [x] Confirmed Twelve Data's `adjust=all` returns split- and dividend-adjusted closes
- [x] `api/history.js`: provider adapter, input validation, daily cache, per-visitor rate limit
- [x] `frontend/src/data/`: CSV parser and date alignment, tested with missing dates
- [x] `api/.env` is git-ignored and the key is never sent to the browser (tested)

## Milestone 6: WebAssembly (done)

- [x] Emscripten build (`node engine/build.mjs wasm`)
- [x] JavaScript wrapper with no financial math (`frontend/src/engine/riskEngine.js`)
- [x] WebAssembly results match native gcc results within 1e-12 (`tests/wasm_vs_native.test.mjs`)

## Milestone 7: React frontend (done)

- [x] Stock selection, weights in percent with a running total, optional risk-free rate, period selector
- [x] A prompt before weights are rescaled
- [x] Results tables
- [x] Fictional-data banner, constant-weight assumption, data source and date range

## Milestone 8: Charts and dashboard (done)

- [x] Charting library chosen: Recharts, loaded only when results are shown
- [x] Cumulative return chart for each stock and the portfolio
- [x] Correlation heatmap with the numbers shown in each cell
- [x] Allocation chart
- [x] Colorblind-safe colors (Okabe-Ito palette)

## Milestone 9: Public deployment (your steps)

- [ ] Create a free Twelve Data account and API key
- [ ] Email Twelve Data support and get written confirmation that the planned public use is allowed (see DATA_PROVIDERS.md). The cumulative return chart is derived data, but ask about it specifically.
- [ ] Import the repository in Vercel, with Root Directory set to `portfolio-risk-calculator`
- [ ] Add `MARKET_DATA_API_KEY` as a Vercel environment variable
- [ ] Deploy, then try both the sample data and live data on the public URL
- [ ] Check the browser's developer tools (Network tab) to confirm the key never appears

## Possible later work

- Let users enter any supported ticker (set `ALLOWED_TICKERS` on the server, then add a ticker input to the form)
- Let users upload their own CSV (the parser already exists in `frontend/src/data/csv.js`)
- Buy-and-hold portfolios, where weights drift with prices
- Value at Risk and maximum drawdown
- A shared cache such as Vercel KV, because the in-memory cache resets when the function restarts
