// Everything the screens show about one portfolio: the ledger (JavaScript
// accounting), its valuation, and allocation weights and concentration
// from the C engine.

import { useEffect, useMemo, useState } from 'react';

import { concentration } from '../engine/riskEngine.js';
import { buildLedger } from '../portfolio/ledger.js';
import { allocationInputs, valuePortfolio } from '../portfolio/valuation.js';

export function usePortfolioView(portfolio) {
  const base = useMemo(() => {
    if (!portfolio) return null;
    const ledger = buildLedger(portfolio.transactions);
    const valuation = valuePortfolio(ledger, portfolio.priceMarks);
    return { ledger, valuation, inputs: allocationInputs(valuation) };
  }, [portfolio]);

  const [allocation, setAllocation] = useState(null);
  const key = base ? JSON.stringify([base.inputs.holdings, base.inputs.cash]) : '';

  useEffect(() => {
    if (!base) {
      setAllocation(null);
      return undefined;
    }
    const { holdings, cash, basis } = base.inputs;
    const positive = holdings.filter((h) => h.value > 0);
    let cancelled = false;
    (async () => {
      // Weights of every slice including cash, then concentration of the
      // invested holdings alone. Both come from pr_concentration in C.
      const all = [...positive.map((h) => h.value), cash];
      const total = all.reduce((s, x) => s + x, 0);
      const withCash = total > 0 ? await concentration(all) : null;
      const invested = positive.length > 0 ? await concentration(positive.map((h) => h.value)) : null;
      if (cancelled) return;
      setAllocation({
        basis,
        slices: withCash
          ? [
              ...positive.map((h, i) => ({ name: h.ticker, value: h.value, weight: withCash.weights[i] })),
              ...(cash > 0 ? [{ name: 'Cash', value: cash, weight: withCash.weights.at(-1), isCash: true }] : []),
            ]
          : [],
        cashWeight: withCash ? withCash.weights.at(-1) : null,
        investedWeights: invested ? Object.fromEntries(positive.map((h, i) => [h.ticker, invested.weights[i]])) : {},
        hhi: invested?.hhi ?? null,
        effectiveN: invested?.effectiveN ?? null,
        largest: invested
          ? positive.map((h, i) => ({ ticker: h.ticker, weight: invested.weights[i] })).sort((a, b) => b.weight - a.weight)[0]
          : null,
      });
    })().catch(() => {
      if (!cancelled) setAllocation(null);
    });
    return () => {
      cancelled = true;
    };
    // `key` captures every input that changes the result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return base ? { ...base, allocation } : null;
}