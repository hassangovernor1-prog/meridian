# Meridian Roadmap

**Status:** Phase 1 complete and tested against the live Supabase project. **Last updated:** 2026-12-19.

Earlier work, kept and still working: the C risk engine and its WebAssembly build, the risk analyzer, FIFO portfolio accounting, targets and concentration.

## Phase 1: Foundation and user experience

- [x] Six-section sidebar (Overview, Markets, My Portfolio, Strategy Lab, Data Explorer, Research & Backtesting), search, profile menu, portfolio selector, Settings
- [x] TradingView-style dark theme; page, dialog, menu, tab and step transitions; loading skeletons; success and error messages; reduced-motion support
- [x] Sign-up, sign-in, sign-out (this device or everywhere), password reset and change, persistent sessions, protected routes
- [x] Database: tables, row level security, composite foreign keys, check constraints, versioned `save_portfolio`
- [x] Account store with paged loading, change-only saves and conflict detection (tested against an in-memory Supabase stand-in)
- [x] Onboarding: profile, starting capital, risk preference, first portfolio, optional real starting deposit
- [x] Copy browser-saved portfolios into an account; backups import without replacing anything
- [x] Labeled development mode when accounts aren't configured
- [x] Database security tested against the live project (`npm run test:rls`, 7 checks): two accounts can't read, change or delete each other's data; signed-out visitors get nothing; stale saves are rejected; invalid transactions are refused by the database
- [x] Browser walkthrough on the live project: sign-up, onboarding, a recorded purchase that survives a reload, Settings, sign-out, a second account that sees none of the first account's data, and signing back in
- [x] Sections are downloaded in the background once the app is idle, and a section that fails to load shows a reload option instead of a blank page
- [ ] Turn **Confirm email** back on and set up custom SMTP before launch

## Phase 2: Personal finance and markets

- [ ] Live quote and symbol-search endpoints in `api/`, cached, labeled live, delayed or end-of-day
- [ ] TradingView Lightweight Charts: candlesticks, line, area, volume, crosshair, zoom, 1D to max where data allows
- [ ] SMA, EMA, RSI, MACD and Bollinger Bands from real observations, configurable
- [ ] Multiple watchlists (tables exist), prices and daily change, open a chart from a watchlist
- [ ] Holdings valued from quotes, manual prices kept as a labeled fallback
- [ ] Daily portfolio value history: time-weighted return, daily P/L, volatility, Sharpe, drawdown, SPY comparison

## Phase 3: Data Explorer

- [ ] Dataset discovery, coverage, columns, missing observations, provider and freshness
- [ ] Interactive table of actual observations; returns and gaps
- [ ] "Use in Backtest", with selections kept across sections

## Phase 4: Quantitative research

- [ ] Backtester in C: drifting weights, rebalancing schedules, transaction costs, cash yield; CAGR, Sortino, Calmar, drawdown
- [ ] Capital allocation sweep from 0% to 100% invested, with comparison charts
- [ ] Weight optimization: efficient frontier, minimum variance, maximum Sharpe, constraints
- [ ] Results saved to `saved_strategies` and `backtest_results`

## Phase 5: Advanced intelligence

- [ ] Monte Carlo simulation, labeled simulated
- [ ] Recommendations with the finding, math, metrics, evidence and trade-offs
- [ ] Walk-forward and out-of-sample validation, sensitivity analysis

## Phase 6: Quality and deployment

- [ ] Account deletion through a server function
- [ ] Twelve Data written permission for public use; Vercel deployment with environment variables
- [ ] Full regression, security and responsive checks; remove remaining placeholders