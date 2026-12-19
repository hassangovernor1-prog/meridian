import { useEffect, useState } from 'react';

import CapitalChart from '../charts/CapitalChart.jsx';
import GainsLossChart from '../charts/GainsLossChart.jsx';
import AllocationPanel from '../components/portfolio/AllocationPanel.jsx';
import GetStarted from '../components/portfolio/GetStarted.jsx';
import HoldingsTable from '../components/portfolio/HoldingsTable.jsx';
import PortfolioBadges from '../components/portfolio/PortfolioBadges.jsx';
import PortfolioKpis from '../components/portfolio/PortfolioKpis.jsx';
import PortfolioManager from '../components/portfolio/PortfolioManager.jsx';
import PriceDialog from '../components/portfolio/PriceDialog.jsx';
import ReturnsExplainer from '../components/portfolio/ReturnsExplainer.jsx';
import TransactionForm from '../components/portfolio/TransactionForm.jsx';
import TransactionTable from '../components/portfolio/TransactionTable.jsx';
import { EmptyState, Notice, PageHeader, Panel, Tabs } from '../components/ui/primitives.jsx';
import { useMeridian } from '../state/MeridianProvider.jsx';
import { usePortfolioView } from '../state/usePortfolioView.js';

const TABS = [
  { id: 'holdings', label: 'Holdings' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'allocation', label: 'Allocation & targets' },
  { id: 'performance', label: 'Gains & capital' },
];

export default function PortfolioPage() {
  const { activePortfolio: portfolio } = useMeridian();
  const view = usePortfolioView(portfolio);
  const [tab, setTab] = useState('holdings');
  const [prefill, setPrefill] = useState(null);
  const [priceTicker, setPriceTicker] = useState(null);

  useEffect(() => {
    if (window.location.hash === '#record') document.getElementById('record')?.scrollIntoView({ block: 'start' });
  }, []);

  if (!portfolio) {
    return (
      <>
        <PageHeader title="My Portfolio" description="Track holdings, cash and transactions, with cost basis and profit and loss worked out for you." />
        <GetStarted />
      </>
    );
  }

  const { valuation, ledger } = view;
  const gains = [...valuation.holdings, ...valuation.closed]
    .filter((h) => h.totalPnL !== null)
    .map((h) => ({ ticker: h.ticker, value: h.totalPnL }))
    .sort((a, b) => b.value - a.value);
  const trade = (type, ticker) => {
    setPrefill({ type, ticker, nonce: Date.now() });
    document.getElementById('record')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <PageHeader title="My Portfolio" badges={<PortfolioBadges portfolio={portfolio} valuation={valuation} />} actions={<PortfolioManager />} />
      {portfolio.isDemo && (
        <Notice tone="warn" className="mb-4">
          Demo portfolio: the tickers, transactions and prices are fictional and exist only to show how Meridian works.
        </Notice>
      )}
      <PortfolioKpis valuation={valuation} />

      <div className="mt-4 grid gap-4 2xl:grid-cols-[1fr_340px]">
        <Panel bodyClassName="p-0">
          <div className="px-4 pt-2">
            <Tabs tabs={TABS} value={tab} onChange={setTab} label="Portfolio views" />
          </div>
          <div className="p-4">
            {tab === 'holdings' &&
              (valuation.holdings.length + valuation.closed.length === 0 ? (
                <EmptyState title="No holdings yet">Record a deposit, then a purchase, using the form.</EmptyState>
              ) : (
                <HoldingsTable valuation={valuation} weights={view.allocation?.investedWeights} onTrade={trade} onEditPrice={setPriceTicker} />
              ))}
            {tab === 'transactions' && <TransactionTable portfolio={portfolio} />}
            {tab === 'allocation' && <AllocationPanel portfolio={portfolio} view={view} />}
            {tab === 'performance' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-medium">Gains vs losses by holding</h3>
                  <p className="mb-2 text-xs text-muted">Unrealized + realized P/L + dividends. Holdings without a price aren’t shown.</p>
                  {gains.length > 0 ? <GainsLossChart rows={gains} /> : <p className="py-6 text-center text-sm text-muted">Nothing to show yet.</p>}
                </div>
                <div>
                  <h3 className="text-sm font-medium">Capital over time</h3>
                  <p className="mb-2 text-xs text-muted">From your transactions: money put in, and how much sat in cash or in shares (at cost). A market-value history needs daily prices.</p>
                  {ledger.timeline.length > 1 ? <CapitalChart timeline={ledger.timeline} /> : <p className="py-6 text-center text-sm text-muted">{ledger.timeline.length === 0 ? 'No transactions yet.' : 'The chart appears once transactions span more than one date.'}</p>}
                </div>
              </div>
            )}
          </div>
        </Panel>

        <Panel id="record" title="Record a transaction" className="scroll-mt-20 self-start 2xl:sticky 2xl:top-20">
          <TransactionForm portfolio={portfolio} heldTickers={valuation.holdings.map((h) => h.ticker)} prefill={prefill} />
        </Panel>
      </div>

      <div className="mt-4">
        <ReturnsExplainer />
      </div>
      <PriceDialog portfolio={portfolio} ticker={priceTicker} onClose={() => setPriceTicker(null)} />
    </>
  );
}