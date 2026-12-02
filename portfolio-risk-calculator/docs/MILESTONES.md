# Milestone Checklist

**Status:** Milestone 1 in progress. **Last updated:** 2026-11-10.

Each milestone works the same way:

1. I explain the new concepts before you use them.
2. You get small assignments with hints, not complete solutions.
3. You write the code and I review it.
4. When the "done when" items pass, you commit, push and approve the next milestone.

## Milestone 0: Planning (done)

- [x] Folder structure
- [x] `docs/DATA_SPECIFICATION.md`
- [x] `docs/ARCHITECTURE.md`
- [x] `docs/DATA_PROVIDERS.md`
- [x] `docs/MILESTONES.md`
- [x] `data/sample/fictional_prices.csv`
- [x] You review and approve the documents

## Milestone 1: C fundamentals and sample portfolio returns

**C concepts:** compiling with gcc and warning flags; `main` and exit codes; `double` vs `int` and integer division; arrays and zero-based indexing; `for` loops; functions and parameters; passing an array to a function together with its length; `printf` formats such as `%.10f`.

- [ ] 1.1 Compile and run a "hello" program with `gcc -std=c11 -Wall -Wextra -pedantic`
- [ ] 1.2 Store AAPL's 11 sample prices in an array and print them
- [ ] 1.3 Calculate and print AAPL's 10 daily returns
- [ ] 1.4 Move the return calculation into a function that takes the prices, their count and an output array
- [ ] 1.5 Repeat for NVDA and MSFT, then calculate daily portfolio returns with weights of 40% AAPL, 30% NVDA, 30% MSFT

**Done when:**
- [ ] The program compiles with no warnings
- [ ] Every return agrees with a spreadsheet you build from the sample CSV to at least 10 decimal places

## Milestone 2: Statistical calculations in C

**C concepts:** splitting code into `.h` and `.c` files; header guards; `#include "..."` vs `#include <...>`; compiling and linking several files; `math.h`; `size_t`; `const` parameters; `enum` status codes; returning results through pointer arguments; a first Makefile.

- [ ] `status.h` with the engine's status codes
- [ ] `returns.h` / `returns.c`, moved from Milestone 1
- [ ] `stats.h` / `stats.c`: mean, sample variance (N−1), sample standard deviation
- [ ] Error codes for fewer than 2 observations and for null pointers
- [ ] A Makefile that builds the program

**Done when:**
- [ ] No compiler warnings
- [ ] Results match the spreadsheet's `AVERAGE`, `VAR.S` and `STDEV.S`

## Milestone 3: Covariance, correlation and portfolio risk

**C concepts:** storing a matrix in a flat array; index arithmetic (`i * n + j`); nested loops; symmetric matrices; comparing floating-point numbers with a tolerance.

- [ ] Covariance matrix (N−1)
- [ ] Correlation matrix, with an error for zero variance
- [ ] Weight validation: every weight ≥ 0, sum equal to 1 within `1e-6`
- [ ] Weight normalization function, which the UI calls only after the user agrees
- [ ] Portfolio variance, wᵀΣw
- [ ] Annualized portfolio volatility, using √252
- [ ] Sharpe ratio when a risk-free rate is supplied

**Done when:**
- [ ] Results match the spreadsheet's `COVARIANCE.S`, `CORREL` and `MMULT`

## Milestone 4: Testing and mathematical validation

**C concepts:** writing a test program; check macros with `#define`; absolute and relative tolerances; using exit codes so a failing test fails the build.

- [ ] A table of expected values from the spreadsheet, stored in `engine/tests/` with a note on how each was calculated
- [ ] A unit test for every engine function
- [ ] Identity tests from ARCHITECTURE.md section 6
- [ ] An edge-case test for every status code
- [ ] A `make test` target
- [ ] Decide: your own check macros, or a library such as Unity

**Done when:**
- [ ] All tests pass
- [ ] Breaking a function on purpose makes at least one test fail

## Milestone 5: Historical stock data retrieval and CSV processing

**C concepts:** file input with `fopen`, `fgets` and `fclose`; C strings and the null terminator; parsing numbers with `strtod` and checking for errors; `malloc` and `free` (in `engine/tools` only, never in the engine); transposing rows into the asset-major layout.

- [ ] CSV loader and command-line program in `engine/tools/` that prints risk results for the sample CSV
- [ ] Choose hosting, which sets the format for `api/`
- [ ] Recheck the provider limits and terms in DATA_PROVIDERS.md
- [ ] Get an API key and store it in `api/.env`
- [ ] `api/` adapter that converts the provider response into normalized series
- [ ] `api/` input validation, cache and rate limit
- [ ] `frontend/src/data/` alignment, tested with a fixture that has missing dates

**Done when:**
- [ ] The command-line results equal the Milestone 4 expected values
- [ ] `git check-ignore api/.env` confirms the key file is ignored, and the key appears in no tracked file

## Milestone 6: WebAssembly integration

**Concepts:** what WebAssembly is; installing Emscripten (emsdk); compiling with `emcc`; exporting C functions; WebAssembly memory, including `_malloc`, `_free` and `HEAPF64` from JavaScript; why the engine leaves all allocation to its caller.

- [ ] Install emsdk
- [ ] A `wasm` Makefile target that compiles `engine/src` only
- [ ] `frontend/src/engine/` wrapper
- [ ] Test in `tests/` comparing WebAssembly output with native output on the sample CSV

**Done when:**
- [ ] WebAssembly and native results agree within `1e-12`

## Milestone 7: React frontend and portfolio input form

**Concepts:** React components, props and state; controlled form inputs; the Vite development server.

- [ ] Create the React app with Vite in `frontend/`
- [ ] Ticker selection for AAPL, NVDA and MSFT
- [ ] Weight inputs in percent, with a running total and validation messages
- [ ] A prompt asking the user before weights are rescaled
- [ ] Optional risk-free rate input
- [ ] Period selector: 2 years by default, others added when data supports them
- [ ] Results table
- [ ] Fictional-data banner, constant-weight assumption note, data source and date range

**Done when:**
- [ ] Invalid weights never reach the engine
- [ ] The app produces the Milestone 4 expected values from the sample data

## Milestone 8: Interactive financial charts and dashboard

- [ ] Compare charting libraries and choose one
- [ ] Cumulative return chart for each asset and the portfolio
- [ ] Correlation heatmap
- [ ] Allocation chart
- [ ] Charts have labels and colorblind-safe colors
- [ ] Confirm the provider license allows any chart that shows raw prices

## Milestone 9: Public deployment and GitHub documentation

- [ ] Written confirmation from the provider that the planned use is allowed (DATA_PROVIDERS.md)
- [ ] API key set as a host environment variable, and confirmed absent from the built frontend files
- [ ] Deploy the site
- [ ] Provider attribution shown on the site
- [ ] "Not investment advice" notice on the site
- [ ] README with build, run and test instructions, an architecture summary and the assumptions

**Done when:**
- [ ] The public URL works
- [ ] A fresh clone builds by following the README
