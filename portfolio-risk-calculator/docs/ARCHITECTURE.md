# Architecture

**Status:** Approved and implemented. **Last updated:** 2026-12-18.

## 1. Overview

The website is a static React app. The C engine is compiled to WebAssembly (WASM) and runs inside the visitor's browser. A small server-side function in `api/` fetches market data, because a server is the only place an API key can stay secret.

```
Data provider (for example Twelve Data)
      │  HTTPS request with the API key
      ▼
api/                    Server. Holds the key, validates the request, converts the
                        provider's format into normalized series, caches results.
      │  normalized JSON per ticker, without the key
      ▼
frontend/src/data/      Browser. Aligns dates, builds the price table, checks
                        weights, asks before rescaling weights.
      │  JavaScript arrays
      ▼
frontend/src/engine/    Browser. WASM wrapper: copies arrays into WASM memory,
                        calls the C functions, copies the results back out.
      │  pointers and sizes
      ▼
engine/ (C → .wasm)     Browser. Pure calculations: no files, network or UI.
      │  numbers
      ▼
frontend/src/pages, components, charts      Browser. Display.
```

`frontend/src/data/` and `frontend/src/engine/` don't exist yet. They're created in Milestones 5 and 6.

Running the calculations in the browser means the server never runs C and never sees a user's portfolio. Its only job is fetching data. The same C files also compile natively with gcc, so the native unit tests check the same code the browser runs.

The data formats at each arrow are defined in [DATA_SPECIFICATION.md](DATA_SPECIFICATION.md).

## 2. Boundaries

These rules keep the C engine separate from the rest of the project.

| Part | May use | Must not |
|---|---|---|
| `engine/include`, `engine/src` | The C standard library (`math.h`, `stddef.h`) | Read files, print, use the network, allocate memory, or know about tickers, dates, JSON or JavaScript |
| `engine/tests`, `engine/tools` | Engine headers, `stdio.h`, `stdlib.h` | Be compiled into the WASM build |
| `api/` | The provider's HTTP API, environment variables | Call the engine, or send the API key to the browser |
| `frontend/src/data` | `api/` responses, local CSV files | Calculate returns or statistics (it only aligns and validates) |
| `frontend/src/engine` | The compiled `.wasm` file | Contain financial math (it only moves data in and out) |
| `pages`, `components`, `charts` | The `data` and `engine` wrappers | Call the provider or the WASM module directly |

Changing the data provider means writing a new adapter in `api/`. Nothing else changes, because everything after `api/` uses the normalized format.

## 3. C engine conventions

| Convention | Rule | Reason |
|---|---|---|
| Standard | C11, compiled with `-std=c11 -Wall -Wextra -pedantic` | The compiler catches many mistakes early |
| Number types | `double` for prices, returns and results. `size_t` for counts and indexes. | `float` loses too much precision in sums of squares |
| Errors | Every function returns a status code (an `enum`) and writes its results through pointer arguments | C has no exceptions. A status code makes every failure explicit. |
| Memory | The caller allocates every input and output array. The engine never calls `malloc`. | Memory has one owner, so the engine can't leak, and the WASM wrapper controls all allocation |
| Inputs | Read-only inputs are `const` | The compiler stops a function from changing its inputs by accident |
| State | No global variables | Each result depends only on the arguments, which makes testing simple |
| Matrices | Flat, asset-major arrays | The same layout works in C and across the WASM boundary |

Status codes (`engine/include/status.h`): `PR_OK`, null pointer, invalid argument, too few observations, invalid price, invalid weights, zero variance. The JavaScript wrapper turns any code other than `PR_OK` into an error with the engine's message.

## 4. Files

```
portfolio-risk-calculator/
├── README.md                    Project overview
├── .gitignore                   Excludes dependencies, build output and secrets
├── docs/
│   ├── ARCHITECTURE.md          This document
│   ├── DATA_SPECIFICATION.md    Data formats, data rules, calculation definitions
│   ├── DATA_PROVIDERS.md        Provider comparison and recommendation
│   └── MILESTONES.md            Milestone checklist
├── data/sample/
│   └── fictional_prices.csv     Fictional AAPL, NVDA and MSFT prices
├── engine/
│   ├── include/                 Headers: status, returns, stats, covariance, portfolio   (M1–M3)
│   ├── src/                     One .c file per header                                    (M1–M3)
│   ├── tests/                   Unit tests with known expected values                     (M4)
│   ├── tools/                   CSV loader, command-line report, Milestone 1 exercise (native only)
│   └── build.mjs                Builds tests, the CLI and WebAssembly (Node, works on any OS)
├── api/
│   ├── history.js               Vercel function: Twelve Data adapter, validation, cache, rate limit
│   └── .env.example             Template for the git-ignored api/.env
├── frontend/
│   ├── vite.config.js           Also serves api/history.js during `npm run dev`
│   └── src/
│       ├── data/                CSV parser, series validation, date alignment, data sources
│       ├── engine/              WASM wrapper, plus generated/pr_engine.mjs (the compiled C engine)
│       ├── components/          Form, rescale prompt, tables, data notice
│       ├── pages/               AnalyzerPage, which connects everything
│       └── charts/              Cumulative returns, allocation, correlation heatmap
├── tests/                       API tests with a fake provider; WASM vs native comparison
├── package.json                 `npm test` runs every test suite
└── vercel.json                  Build settings and security headers
```

The Makefile from the plan was replaced by `engine/build.mjs`, because `make` isn't installed by default on Windows and Node is already required for the frontend.

## 5. Builds

| Build | Compiler | Source files | Output | Used by |
|---|---|---|---|---|
| Native | gcc (MSYS2 UCRT64) | `engine/src` plus `engine/tests` or `engine/tools` | `.exe` | Unit tests, command-line tool |
| WASM | emcc (Emscripten) | `engine/src` only | One ES module with the `.wasm` embedded (`-sSINGLE_FILE`) | Browser |

The WASM output is committed, so building the website doesn't need Emscripten. Rebuild it with `node engine/build.mjs wasm` after changing C code. `tests/wasm_vs_native.test.mjs` fails if it falls out of step with the C source in a way that changes results.

## 6. Testing

| Level | Location | What it checks | Milestone |
|---|---|---|---|
| Unit | `engine/tests/` | Each C function against hand-checkable cases and against reference values computed with exact fractions by `engine/tests/reference/expected_values.py` | M4 |
| Identities | `engine/tests/` | $w^\top \Sigma w$ equals the sample variance of the portfolio return series; Σ is symmetric; correlation diagonal is 1; every correlation is between −1 and 1 | M4 |
| Edge cases | `engine/tests/` | Each status code is returned for the input that should trigger it | M4 |
| Data layer | `frontend/src/data/` | Alignment drops the right dates; bad prices are rejected | M5 |
| API | `tests/api.test.mjs` | Validation, caching, rate limiting, provider errors, and that the key is never returned | M5 |
| Integration | `tests/wasm_vs_native.test.mjs` | WASM output equals native output on the sample CSV within 1e-12 | M6 |

Floating-point results are compared with a tolerance, never with `==`.

## 7. Security

- The API key exists only in a server environment variable, and locally in the git-ignored `api/.env`. It's never in the frontend bundle.
- `api/` validates every request: the ticker format from the data specification, and a period from the allowed list (1, 2, 3 or 5 years).
- `api/` limits requests per visitor and caches each ticker's series for a day, so visitors can't use up the provider quota.
- `api/` doesn't log full request URLs, because they contain the key.
- If a key is ever committed, it gets revoked at the provider.
- `vercel.json` sets a Content Security Policy that allows scripts and network requests only from the site itself. `'wasm-unsafe-eval'` is included because browsers require it to compile WebAssembly.
- The in-memory cache and rate limit belong to one function instance and reset when it restarts. Vercel's CDN cache (`s-maxage=86400`) does most of the work. A shared store such as Vercel KV would make both exact.

## 8. Decisions

| Decision | Choice | Reason |
|---|---|---|
| Data provider | Twelve Data | The only free tier with adjusted closes and 2+ years of history. License still to be confirmed before launch. See [DATA_PROVIDERS.md](DATA_PROVIDERS.md). |
| Hosting | Vercel | Serves the static site and runs `api/history.js` from one project |
| C tests | Own check macros | No dependency, and the whole test framework is about 40 readable lines |
| Charts | Recharts 3 | React components, SVG output. Loaded only when results are shown, to keep the first page load small. |
