# Meridian Roadmap

**Status:** Phase 1 built. Phases 2 to 4 not started. **Last updated:** 2026-12-18.

The original risk calculator (milestones 0 to 8) is complete and lives on as the Risk analysis tool in Research & Backtesting.

## Phase 1: Product redesign (done)

- [x] Renamed to Meridian; dark terminal-style interface with Tailwind CSS
- [x] Five sections with a sidebar (bottom bar on mobile), search (Ctrl+K) and a local profile menu
- [x] My Portfolio: create, rename, delete portfolios; record deposits, withdrawals, buys, sells, dividends and interest
- [x] FIFO cost basis, realized and unrealized P/L, total P/L and simple total return, with an in-app explanation
- [x] Rules enforced on every change: no negative cash, no selling shares not held
- [x] Target allocation, drift, and concentration (Herfindahl index, effective holdings) from a new C function, `pr_concentration`
- [x] Manual prices, labeled as manual, until quotes are connected
- [x] Capital-over-time and gains-vs-losses charts
- [x] Overview dashboard; figures that need price history are shown as unavailable, with the reason
- [x] Saved on this device with validation, unreadable-data protection, JSON export and import, and a documented design for real accounts ([ARCHITECTURE.md section 5](ARCHITECTURE.md#5-saved-data-and-accounts))
- [x] Clearly labeled demo portfolio with fictional tickers
- [x] Risk analyzer kept and restyled; WebAssembly results still match native C within 1e-12

## Phase 2: Historical data

Needs a Twelve Data API key in `api/.env` locally and in Vercel.

- [ ] Verify `/api/history` against the live API with a real key
- [ ] Quote endpoint (latest price, previous close, daily change), labeled live, delayed or end-of-day, cached on the server
- [ ] Symbol search endpoint (ticker or company name)
- [ ] Allow any supported US ticker, not just AAPL, NVDA and MSFT, without exposing the provider quota to abuse
- [ ] Use quotes to value holdings; keep manual prices as a fallback with their label
- [ ] Price charts for 1 day to 5 years where the data allows
- [ ] Daily portfolio value history from transactions and adjusted prices, then time-weighted return, daily P/L, volatility, Sharpe and maximum drawdown on the Overview
- [ ] Comparison with SPY
- [ ] New C functions: drawdown series and maximum drawdown, with reference tests

## Phase 3: Quantitative engine

- [ ] Backtester in C: weights that drift between rebalancing dates, rebalancing frequency, transaction costs, cash earning a yield
- [ ] CAGR, Sortino and Calmar ratios in C, with exact reference values from the Python oracle
- [ ] Invested-versus-cash sweep from 0% to 100% in steps the user chooses
- [ ] Equity curve, drawdown chart and allocation comparison charts
- [ ] No look-ahead: each simulated decision uses only data available on that date

## Phase 4: Intelligence

- [ ] Optimization for each objective (maximum return, minimum volatility, maximum Sharpe, minimum drawdown, growth–risk balance) under user constraints
- [ ] Efficient frontier
- [ ] Walk-forward validation: choose on one period, evaluate on the next
- [ ] Recommendations, each with the finding, the math, the metrics, the historical evidence and the trade-offs
- [ ] Monte Carlo simulation from historical return characteristics, always labeled "Simulated"

## Before a public launch

- [ ] Written confirmation from Twelve Data that the planned public use is allowed ([DATA_PROVIDERS.md](DATA_PROVIDERS.md))
- [ ] Decide whether to build accounts (ARCHITECTURE.md section 5) or stay device-only
- [ ] Deploy on Vercel with `MARKET_DATA_API_KEY` set, and confirm the key never reaches the browser