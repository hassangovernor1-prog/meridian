# Meridian Architecture

**Status:** Phase 1 (foundation and accounts) built. **Last updated:** 2026-12-18.

## 1. Overview

Meridian is a static React app with five sections: Overview, Markets, My Portfolio, Strategy Lab, and Research & Backtesting. Financial statistics are computed by a C engine compiled to WebAssembly (WASM), which runs in the visitor's browser. A small server function in `api/` fetches market data, because a server is the only place an API key can stay secret.

Two kinds of data move through the app:

```
Market data                                  Personal data
───────────                                  ─────────────
Twelve Data                                  Forms (transactions, targets, prices)
   │ HTTPS + API key (server only)              │
   ▼                                            ▼
api/history.js   validate, normalize, cache  state/actions.js   validate every change
   │ normalized JSON, no key                    │                (ledger rules, limits)
   ▼                                            ▼
data/            align dates, check prices   storage/deviceStore.js   localStorage
   │                                            │
   │                                            ▼
   │                                         portfolio/ledger.js + valuation.js
   │                                            │ FIFO accounting, P/L
   ▼                                            ▼
engine/riskEngine.js  ── copies arrays in and out ──  engine/ (C → WASM)
   │                                            returns, statistics, covariance,
   ▼                                            portfolio risk, concentration
pages, components, charts   display, with a data-source label on every figure
```

The server never sees a user's portfolio or weights. The browser sends only ticker symbols and a period to `api/`. The same C files compile natively with gcc, so the native unit tests check the same code the browser runs.

The formats at each step are defined in [DATA_SPECIFICATION.md](DATA_SPECIFICATION.md).

## 2. Boundaries

| Part | May use | Must not |
|---|---|---|
| `engine/include`, `engine/src` | The C standard library | Read files, print, use the network, allocate memory, or know about tickers, dates or JavaScript |
| `engine/tests`, `engine/tools` | Engine headers, `stdio.h`, `stdlib.h` | Be compiled into the WASM build |
| `api/` | The provider's HTTP API, environment variables | Call the engine, receive portfolio data, or send the API key to the browser |
| `frontend/src/data` | `api/` responses, local CSV files | Calculate returns or statistics |
| `frontend/src/engine` | The compiled WASM module | Contain financial math (it only moves data in and out) |
| `frontend/src/portfolio` | Plain transaction records | Touch React, storage or the network |
| `frontend/src/state` | `portfolio/`, `storage/` | Write to storage except through `run()` in `MeridianProvider` |
| `frontend/src/storage` | One storage backend | Know about screens or calculations |
| `pages`, `components`, `charts` | `state`, `data`, `engine` | Call the provider, the WASM module or storage directly |

Changing the data provider means writing a new adapter in `api/`. Changing where personal data is saved means writing a new store in `storage/` (section 5).

## 3. C engine

| Convention | Rule | Reason |
|---|---|---|
| Standard | C11, `-std=c11 -Wall -Wextra -pedantic -Werror` | The compiler catches many mistakes early |
| Number types | `double` for prices, returns and results; `size_t` for counts | `float` loses too much precision in sums of squares |
| Errors | Every function returns a status code and writes results through pointers | C has no exceptions, so every failure is explicit |
| Memory | The caller allocates every array. The engine never calls `malloc`. | The engine can't leak, and the WASM wrapper controls allocation |
| State | No global variables | Each result depends only on the arguments |
| Matrices | Flat, asset-major arrays | The same layout works in C and across the WASM boundary |

Functions: daily and cumulative returns (`returns.c`); mean, sample variance and standard deviation (`stats.c`); covariance and correlation matrices (`covariance.c`); weight validation and normalization, portfolio returns and variance, annualized return and volatility, Sharpe ratio, and position concentration (`portfolio.c`).

`pr_concentration` takes position values and returns each weight, the Herfindahl-Hirschman index (sum of squared weights) and the effective number of holdings (1 / HHI). The portfolio screens use it for allocation weights and concentration.

## 4. Portfolio accounting

`portfolio/ledger.js` turns dated transactions (deposit, withdrawal, buy, sell, dividend, interest) into cash, positions, FIFO cost basis and realized profit or loss. `portfolio/valuation.js` values the result at a set of prices. The definitions are in [DATA_SPECIFICATION.md section 10](DATA_SPECIFICATION.md#10-portfolio-accounting).

This part is JavaScript rather than C because it is record-keeping over dated, typed records (strings, lots, ordering rules), not arithmetic over numeric series. The C engine stays a pure numeric library.

The ledger enforces two rules on every change: cash can't go below zero, and you can't sell shares you didn't hold on that date. Every action that changes transactions re-runs the whole ledger, so saved records always describe a possible history.

Prices come from one of two sources today: values the user types in (`manual`) and fictional values in the demo portfolio (`demo`). Live quotes are added in Phase 2 with their own source label. Any total that needs prices stays empty until every open holding has a price, so a missing price never looks like a loss.
## 5. Saved data and accounts

### Modes

| Mode | When | Where data lives | Label in the app |
|---|---|---|---|
| Account | `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set | Supabase Postgres, one set of rows per user | "Private to your account" |
| Development | Either setting is missing | This browser's `localStorage` | "Development mode · saved in this browser only" |

In account mode every section requires sign-in (`App.jsx`). Sign-up, sign-in, sign-out (this device or all devices), password reset and password change use Supabase Auth; the session persists in the browser and refreshes automatically. Setup steps are in [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

### Database (`supabase/migrations/20261218000000_meridian_accounts.sql`)

- Tables: `profiles`, `portfolios`, `transactions`, `watchlists`, `watchlist_items`, and for later phases `saved_strategies`, `backtest_results`, `research_history`.
- **Row level security** on every table: a row is visible and changeable only when its `user_id` is the signed-in user's id.
- **Composite foreign keys** on `(parent_id, user_id)`, so a row can never point at another user's portfolio or list.
- **Grants** to `authenticated` only; signed-out visitors (`anon`) get no table access.
- **Check constraints** repeat the app's rules: ticker format, positive amounts, and each transaction type storing exactly its own fields.
- **`save_portfolio`** writes a portfolio and its transaction changes in one database transaction. It runs with the caller's permissions, so the policies still apply, and it rejects a save whose expected version doesn't match, so two tabs or devices can't overwrite each other.
- A trigger creates the `profiles` row at sign-up.

### The store interface

Both modes implement the same interface, and `MeridianProvider` is the only code that calls it:

| Member | Meaning |
|---|---|
| `kind`, `label` | `'account'` or `'device'`, and a short description |
| `load()` | Returns `{ state, notice }`; throws if the data can't be read |
| `save(prev, next)` | Saves the difference; throws `ConflictError` if the server copy changed |
| `subscribe(onChange)` | Calls `onChange` when data changed elsewhere; returns an unsubscribe function |

`storage/supabaseStore.js` works out which rows changed (`supabaseRows.js`), sends only those, reads every row in pages of 1000 so nothing is cut off, splits large inserts, and validates what it loads with the same `parseState` checks as backups.

### How changes are saved

Screens change data only through `run(action)`. Actions run one at a time. Each change is saved first and appears on screen only after the save succeeds. If a save fails, the data is reloaded so the screen always matches what is stored, and the user sees why. If loading fails, Meridian shows an error screen rather than empty data.

### Profile and onboarding

`auth/profile.js` holds the display name, starting capital, risk preference and onboarding date. New users go through a three-step setup: profile, first portfolio (optionally recording the starting capital as a real, dated deposit), and next steps. Nothing creates holdings or prices for them.

Portfolios saved in the browser before signing in can be copied into the account. Copies get new ids, and nothing existing is replaced. Imported backups work the same way.

### Not built yet

- Deleting the account itself needs a server function with admin rights. Users can delete all their portfolio data in Settings.
- Notifications are limited to short on-screen messages (toasts); there's no notification inbox.
## 6. Files

```
portfolio-risk-calculator/          (folder name kept; the app is Meridian)
├── engine/
│   ├── include/, src/        C engine
│   ├── tests/                C unit tests and exact-fraction reference values (Python)
│   ├── tools/                Native-only CSV loader and command-line report
│   └── build.mjs             Builds tests, CLI and WebAssembly
├── api/history.js            Twelve Data adapter: validation, cache, rate limit
├── frontend/src/
│   ├── app/                  Routes and a small History-API router
│   ├── state/                Saved-data schema, actions, demo portfolio, React provider
│   ├── storage/              Device store (localStorage)
│   ├── portfolio/            FIFO ledger and valuation
│   ├── data/                 CSV parsing, series validation, date alignment
│   ├── engine/               WASM wrapper and generated/pr_engine.mjs
│   ├── components/
│   │   ├── layout/           Sidebar, top bar, search, profile menu
│   │   ├── ui/               Panels, figures, badges, dialogs, tables
│   │   ├── portfolio/        Holdings, transactions, allocation, forms
│   │   └── analyzer/         Historical risk analysis
│   ├── charts/               Recharts components and dark theme
│   └── pages/                The five sections
├── tests/                    API tests and WASM-vs-native tests
├── data/sample/              Fictional test prices
└── vercel.json               Build, SPA rewrite and security headers
```

## 7. Builds

| Build | Compiler | Sources | Output | Used by |
|---|---|---|---|---|
| Native | gcc (MSYS2 UCRT64) | `engine/src` + `tests` or `tools` | `.exe` | Unit tests, CLI |
| WASM | emcc (Emscripten) | `engine/src` only | One ES module with the WASM embedded | Browser |

The WASM output is committed, so building the site doesn't need Emscripten. Rebuild it with `node engine/build.mjs wasm` after changing C code.

## 8. Testing

| Level | Location | What it checks |
|---|---|---|
| C unit | `engine/tests/` | Every function against hand-checkable cases and exact-fraction reference values; identities such as wᵀΣw = variance of the portfolio series; every status code |
| Accounting | `frontend/src/portfolio/` | FIFO lots, fees, dividends, realized and unrealized P/L, the identity total P/L = unrealized + realized + income, rule violations |
| Saved data | `frontend/src/state/` | Actions, the funding-deposit option, refused deletions, import of tampered files, unreadable storage |
| Data layer | `frontend/src/data/` | CSV parsing and date alignment |
| API | `tests/api.test.mjs` | Validation, caching, rate limiting, provider errors, key never returned |
| Integration | `tests/wasm_vs_native.test.mjs` | WASM equals native output within 1e-12; concentration matches hand-worked values |

## 9. Security

- The API key exists only in a server environment variable (locally, the git-ignored `api/.env`).
- `api/` accepts only listed tickers and periods, rate-limits each visitor and caches each series for a day.
- `vercel.json` sets a Content Security Policy that allows scripts and requests only from the site itself. `'wasm-unsafe-eval'` is needed to compile WebAssembly.
- Imported backups are size-limited and fully validated. React escapes all text, and the app never inserts raw HTML.

## 10. Decisions

| Decision | Choice | Reason |
|---|---|---|
| Framework | Vite + React, not Next.js | The existing build, WASM loading and Vercel functions already work; Next.js would mean rewriting them without new capability for a client-side app |
| Styling | Tailwind CSS 4 | Design tokens in one CSS file; no component library to fight |
| Accounts | Supabase Auth and Postgres with row level security | Managed sign-in and per-user data without running a server; the database enforces privacy, not just the app |
| Animation | Motion (motion/react) | Small, works with React 19, respects reduced-motion settings |
| Cost basis | FIFO | The default method US brokers use for stocks |
| Prices before Phase 2 | Typed in by the user, labeled "manual" | Lets holdings be valued without inventing prices |
| Data provider | Twelve Data | Free tier has adjusted closes and long history. License to confirm before a public launch ([DATA_PROVIDERS.md](DATA_PROVIDERS.md)) |
| Charts | Recharts 3, loaded per page | SVG React components; pages load only the charts they use |
| Hosting | Vercel | Static site and `api/` functions in one project |