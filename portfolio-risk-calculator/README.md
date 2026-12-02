# Portfolio Risk Calculator

An educational website that measures the historical risk of a stock portfolio. All financial calculations are written in C and compiled to WebAssembly, so they run in the browser. The interface is built with React.

**Status:** Milestone 1 (C fundamentals). The calculation engine isn't written yet.

**Not investment advice.** Results describe past data only.

## Planned calculations

Daily returns, mean daily return, portfolio returns, sample variance and standard deviation, covariance and correlation matrices, portfolio variance, annualized volatility (252 trading days) and the Sharpe ratio when a risk-free rate is supplied. Formulas are in [docs/DATA_SPECIFICATION.md](docs/DATA_SPECIFICATION.md#7-calculation-definitions).

## Documents

| Document | Contents |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the parts connect, and the rules that keep the C engine separate |
| [DATA_SPECIFICATION.md](docs/DATA_SPECIFICATION.md) | Data formats, missing-data rules, calculation definitions, assumptions |
| [DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md) | Market data provider comparison and recommendation |
| [MILESTONES.md](docs/MILESTONES.md) | Development checklist |

## Layout

```
engine/     C calculation engine
api/        Server-side market data retrieval (holds the API key)
frontend/   React app
tests/      End-to-end tests
data/       Fictional sample data
docs/       Project documents
```

## Data

The only data in this repository is `data/sample/fictional_prices.csv`. Its prices are invented for testing and are labeled as fictional inside the file.

## Building

Build instructions will be added as each part is built: the C engine in Milestone 2, WebAssembly in Milestone 6 and the frontend in Milestone 7.
