import { BriefcaseBusiness, ChartCandlestick, Database, FlaskConical, LayoutDashboard, Microscope, Settings } from 'lucide-react';
import { lazy } from 'react';

// Each section loads only when it is opened. `nav: false` routes are reached
// from the profile menu rather than the sidebar.
export const ROUTES = [
  { path: '/overview', label: 'Overview', short: 'Overview', icon: LayoutDashboard, page: lazy(() => import('../pages/OverviewPage.jsx')) },
  { path: '/markets', label: 'Markets', short: 'Markets', icon: ChartCandlestick, page: lazy(() => import('../pages/MarketsPage.jsx')) },
  { path: '/portfolio', label: 'My Portfolio', short: 'Portfolio', icon: BriefcaseBusiness, page: lazy(() => import('../pages/PortfolioPage.jsx')) },
  { path: '/strategy-lab', label: 'Strategy Lab', short: 'Lab', icon: FlaskConical, page: lazy(() => import('../pages/StrategyLabPage.jsx')) },
  { path: '/data', label: 'Data Explorer', short: 'Data', icon: Database, page: lazy(() => import('../pages/DataExplorerPage.jsx')) },
  { path: '/research', label: 'Research & Backtesting', short: 'Research', icon: Microscope, page: lazy(() => import('../pages/ResearchPage.jsx')) },
  { path: '/settings', label: 'Settings', short: 'Settings', icon: Settings, nav: false, page: lazy(() => import('../pages/SettingsPage.jsx')) },
];

export const NAV_ROUTES = ROUTES.filter((r) => r.nav !== false);

export const DEFAULT_PATH = '/overview';

/** Paths that belong to signing in. A signed-in user who lands on one goes to the default page. */
export const AUTH_PATHS = ['/login', '/signup', '/forgot-password'];

export const findRoute = (path) => ROUTES.find((r) => r.path === path.replace(/\/+$/, '')) ?? null;