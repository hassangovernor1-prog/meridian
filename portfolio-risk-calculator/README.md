# Meridian

Portfolio tracking, risk analysis and strategy research. Financial statistics are calculated by a C engine compiled to WebAssembly, so they run in your browser. The interface is React with Tailwind CSS.

**Not investment advice.** Historical results describe the past and don't predict future returns.

**Status:** Phase 1 (foundation and accounts) is built. See [docs/MILESTONES.md](docs/MILESTONES.md).

## What works today

| Section | What it does |
|---|---|
| Overview | Total value, invested capital, cash, total P/L and return, allocation, capital over time, recent transactions, watchlist |
| Markets | Watchlist. Quotes and price charts arrive in Phase 2. |
| My Portfolio | Several portfolios; record deposits, withdrawals, buys, sells, dividends and interest; FIFO cost basis; realized and unrealized P/L; targets and drift; concentration |
| Strategy Lab | Your current invested-versus-cash split. Backtests and optimization arrive in Phases 3 and 4. |
| Research & Backtesting | Historical risk analysis: returns, volatility, covariance, correlation, Sharpe ratio |

Every figure says where its data came from: manual price, demo, fictional sample, or (from Phase 2) live, delayed or historical market data. Figures that need data Meridian doesn't have yet are shown as unavailable, with the reason. Nothing is filled in with made-up numbers.

**Accounts.** With Supabase configured, everyone signs in and their data is stored in Postgres, where row level security lets each user see only their own rows. Without it, Meridian runs in a labeled development mode that saves to the browser. Setup: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

## How the numbers are calculated

- Portfolio accounting (FIFO, P/L, returns): [DATA_SPECIFICATION.md section 10](docs/DATA_SPECIFICATION.md#10-portfolio-accounting), also explained inside the app.
- Risk statistics (returns, variance N − 1, covariance, √252 annualization, Sharpe): [section 7](docs/DATA_SPECIFICATION.md#7-calculation-definitions).
- Concentration: the C function `pr_concentration` returns each holding's weight, the Herfindahl index and the effective number of holdings.

## Run it locally

Needs Node.js 22 or newer.

```
cd portfolio-risk-calculator/frontend
npm install
npm run dev
```

Open the address Vite prints, usually http://localhost:5173. To try it without entering anything, open **Local profile → Add demo portfolio**. Its tickers (DEMO-A to DEMO-D), transactions and prices are fictional.

To enable accounts, copy `frontend/.env.example` to `frontend/.env.local` and fill in the Supabase URL and publishable key. Without it the app runs in development mode.

For historical market data in the risk analyzer, copy `api/.env.example` to `api/.env`, add a Twelve Data key, and restart `npm run dev`. `api/.env` is git-ignored.

## Test

From `portfolio-risk-calculator/`:

```
npm test
```

| Suite | What it checks |
|---|---|
| `npm run test:engine` | C engine: hand-checkable cases, exact-fraction reference values, identities, every error code (gcc required) |
| `npm run test:data` | FIFO accounting and valuation, saved-data validation and actions, CSV parsing and date alignment |
| `npm run test:integration` | Data API with a fake provider; WebAssembly matches native C within 1e-12 |

## After changing C code

```
node engine/build.mjs test     # C unit tests (gcc)
node engine/build.mjs wasm     # rebuild the browser engine (Emscripten)
npm test                       # confirm WebAssembly still matches native
```

Commit the rebuilt `frontend/src/engine/generated/pr_engine.mjs` with the C change. If the sample data changes, regenerate the reference values with `python engine/tests/reference/expected_values.py`.

## Deploy (Vercel)

1. Import the repository in Vercel and set **Root Directory** to `portfolio-risk-calculator`. Build settings, the page-route rewrite and security headers come from `vercel.json`.
2. Add `MARKET_DATA_API_KEY`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **Environment Variables**. Never put the market data key or any Supabase secret key in code.
3. Before making the site public, get written confirmation from Twelve Data that the planned use is allowed ([docs/DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md)).

## Documents

| Document | Contents |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the parts connect, boundaries, saved data and the accounts design, decisions |
| [DATA_SPECIFICATION.md](docs/DATA_SPECIFICATION.md) | Data formats, missing-data rules, calculation and accounting definitions |
| [DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md) | Market data provider comparison |
| [SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) | Creating the Supabase project, security rules, auth settings |
| [MILESTONES.md](docs/MILESTONES.md) | Roadmap: what's done and what's next |

The folder is still named `portfolio-risk-calculator` so existing paths and the Vercel setup instructions keep working.