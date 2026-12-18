# Portfolio Risk Calculator

An educational website that measures the historical risk of a stock portfolio. All financial calculations are written in C and compiled to WebAssembly, so they run in the visitor's browser. The interface is built with React.

**Not investment advice.** Results describe past data only.

## What it calculates

For the selected stocks and weights, using daily split- and dividend-adjusted closing prices:

- Daily simple returns and cumulative returns
- Mean daily return, sample variance and sample standard deviation (N − 1) for each stock
- Covariance and correlation matrices
- Daily portfolio returns, portfolio variance (wᵀΣw) and annualized volatility (√252)
- Annualized mean return (252 × daily mean)
- Sharpe ratio, when a risk-free rate is given

The formulas are in [docs/DATA_SPECIFICATION.md](docs/DATA_SPECIFICATION.md#7-calculation-definitions). The main assumption is that weights stay constant, which means the portfolio is rebalanced every day.

## How it works

```
Twelve Data ──► api/history.js ──► frontend/src/data ──► frontend/src/engine ──► C engine (WebAssembly)
               (server, holds      (aligns dates,        (copies arrays in       (all the math)
                the API key)        checks prices)        and out)
```

The browser sends only ticker symbols to the server. The portfolio weights and results never leave the browser. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requirements

| Tool | Needed for | Version used |
|---|---|---|
| Node.js | Everything | 22 or newer (tested on 24) |
| gcc | C unit tests and the command-line tool | 16.2 (MSYS2 UCRT64 on Windows) |
| Python | Only to regenerate the test reference values | 3.10 or newer |
| Emscripten (emsdk) | Only to rebuild the WebAssembly engine after changing C code | latest |

The compiled engine, `frontend/src/engine/generated/pr_engine.mjs`, is committed. You only need Emscripten if you change the C code.

## Run it locally

```
cd portfolio-risk-calculator/frontend
npm install
npm run dev
```

Open the address Vite prints, usually http://localhost:5173. The fictional sample data works straight away.

To use live data, copy `api/.env.example` to `api/.env`, put your Twelve Data key in it, and restart `npm run dev`. `api/.env` is git-ignored.

## Test

From `portfolio-risk-calculator/`:

```
npm test
```

This runs four groups of tests:

| Command | What it checks |
|---|---|
| `npm run test:engine` | The C engine against hand-calculated values, exact-fraction reference values, mathematical identities and every error code |
| `npm run test:data` | CSV parsing, date alignment and missing-data rules |
| `npm run test:integration` | The data API with a fake provider, and that the WebAssembly engine matches the native gcc build to 1e-12 |

## Command-line report

```
node engine/build.mjs cli
engine/build/risk_cli data/sample/fictional_prices.csv 40,30,30 0.04
```

Weights are percentages in the CSV's column order. The last argument is an optional risk-free rate as a decimal. Add `--json` for machine-readable output.

## After changing C code

```
node engine/build.mjs test     # unit tests
node engine/build.mjs wasm     # rebuild the browser engine (needs emsdk)
npm test                       # confirm WebAssembly still matches native
```

Commit the rebuilt `frontend/src/engine/generated/pr_engine.mjs` together with the C change.

If you change the sample data, regenerate the test reference values with `python engine/tests/reference/expected_values.py`.

## Deploy (Vercel)

1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `portfolio-risk-calculator`. The build settings come from `vercel.json`.
3. Under **Environment Variables**, add `MARKET_DATA_API_KEY` with your Twelve Data key. Never put the key in code.
4. Deploy.

Before making the site public, get written confirmation from Twelve Data that the planned use is allowed. See [docs/DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md).

## Layout

```
engine/
  include/      Public C headers
  src/          C engine (no I/O, no allocation; compiled to WebAssembly)
  tests/        C unit tests and generated reference values
  tools/        Native-only CSV loader and command-line report
  build.mjs     Build script for tests, CLI and WebAssembly
api/            Serverless function that fetches market data
frontend/src/
  data/         CSV parsing, validation and date alignment
  engine/       WebAssembly wrapper (and the compiled engine)
  components/   Form, tables and notices
  charts/       Charts
  pages/        The analyzer page
tests/          API and WebAssembly-vs-native tests
data/sample/    Fictional test prices
docs/           Specification, architecture, provider comparison, milestones
```

## Documents

| Document | Contents |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the parts connect, and the rules that keep the C engine separate |
| [DATA_SPECIFICATION.md](docs/DATA_SPECIFICATION.md) | Data formats, missing-data rules, calculation definitions, assumptions |
| [DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md) | Market data provider comparison and recommendation |
| [MILESTONES.md](docs/MILESTONES.md) | What's done and what's left |

## Data

The only data in this repository is `data/sample/fictional_prices.csv`. Its prices are invented for testing and are labeled as fictional inside the file and on the website.
