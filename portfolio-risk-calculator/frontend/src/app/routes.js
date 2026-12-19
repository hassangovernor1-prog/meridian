import { BriefcaseBusiness, ChartCandlestick, FlaskConical, LayoutDashboard, Microscope } from 'lucide-react';
import { lazy } from 'react';

// Each section loads only when it is opened.
export const ROUTES = [
  { path: '/overview', label: 'Overview', short: 'Overview', icon: LayoutDashboard, page: lazy(() => import('../pages/OverviewPage.jsx')) },
  { path: '/markets', label: 'Markets', short: 'Markets', icon: ChartCandlestick, page: lazy(() => import('../pages/MarketsPage.jsx')) },
  { path: '/portfolio', label: 'My Portfolio', short: 'Portfolio', icon: BriefcaseBusiness, page: lazy(() => import('../pages/PortfolioPage.jsx')) },
  { path: '/strategy-lab', label: 'Strategy Lab', short: 'Lab', icon: FlaskConical, page: lazy(() => import('../pages/StrategyLabPage.jsx')) },
  { path: '/research', label: 'Research & Backtesting', short: 'Research', icon: Microscope, page: lazy(() => import('../pages/ResearchPage.jsx')) },
];

export const DEFAULT_PATH = '/overview';

export const findRoute = (path) => ROUTES.find((r) => r.path === path.replace(/\/+$/, '')) ?? null;