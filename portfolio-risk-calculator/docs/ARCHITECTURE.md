# Meridian Architecture

**Status:** Phase 1 built. **Last updated:** 2026-12-18.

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

### Now: one browser, no accounts

Portfolios, transactions, targets, manual prices and the watchlist are saved in the browser's `localStorage` under `meridian:data:v1`. The app says "Saved on this device" in the header and the profile menu, and it doesn't pretend to have accounts: the menu is labeled "Local profile" and explains that nothing leaves the browser.

- **Validation.** `state/schema.js` checks everything it reads, from storage or from an imported file: field types, limits, ticker and date formats, and a full ledger replay. Data that fails is never loaded.
- **No silent loss.** If saved data can't be read, the app starts empty, keeps a copy of the unreadable text under `meridian:data:unreadable-copy`, and shows a notice.
- **Backups.** The profile menu exports everything as JSON and imports it again (5 MB limit, same validation).
- **Several tabs.** A change in one tab reloads the data in the others.
- **Limits.** Data is lost if the user clears site data, and it doesn't sync between devices. The export is the only backup.

### The store interface

Every store implements the same small interface (`storage/deviceStore.js`):

| Member | Meaning |
|---|---|
| `kind`, `label` | `'device'` or `'server'`, and the text shown in the header |
| `load()` | Returns `{ state, notice }` |
| `save(state)` | Saves the whole state |
| `clear()` | Deletes everything |
| `subscribe(onChange)` | Calls `onChange` when the data changes elsewhere; returns an unsubscribe function |

`MeridianProvider` is the only code that calls the store. Screens change data only through `run(action)`, which applies a pure function from `state/actions.js`.

### Planned: accounts with a server

Not built. This is the design to follow when multi-device access is needed.

1. **Sign-in** through a managed provider (for example Supabase Auth, Clerk or Auth.js), with the session in an HTTP-only cookie. Meridian never stores passwords.
2. **Database:** Postgres tables `portfolios`, `transactions`, `targets`, `price_marks` and `watchlist`, each row tied to a `user_id`. Row-level security (or a `user_id` filter in every query) makes a user's rows invisible to everyone else.
3. **API:** Vercel functions in `api/` check the session on every request, then run the same `normalizeTransaction` and `buildLedger` checks before writing. Browser checks are for fast feedback; the server's checks are the ones that count.
4. **Concurrency:** each portfolio carries a version number. A write that doesn't match the stored version is rejected, so two devices can't silently overwrite each other.
5. **`serverStore`** implements the interface above with per-action endpoints rather than whole-state saves.
6. **Moving over:** on first sign-in, the app offers to upload the device data, using the same import validation.
7. **Privacy change:** portfolio data would then be stored on a server, which the app must say clearly. Calculations would still run in the browser.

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
| Personal data | Device storage first, accounts later (section 5) | Real accounts need an auth provider and a database; a labeled local store avoids pretending |
| Cost basis | FIFO | The default method US brokers use for stocks |
| Prices before Phase 2 | Typed in by the user, labeled "manual" | Lets holdings be valued without inventing prices |
| Data provider | Twelve Data | Free tier has adjusted closes and long history. License to confirm before a public launch ([DATA_PROVIDERS.md](DATA_PROVIDERS.md)) |
| Charts | Recharts 3, loaded per page | SVG React components; pages load only the charts they use |
| Hosting | Vercel | Static site and `api/` functions in one project |