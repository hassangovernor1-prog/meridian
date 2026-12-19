import { BriefcaseBusiness, ChartCandlestick, Database, FlaskConical, LayoutDashboard, Microscope, Settings } from 'lucide-react';
import { lazy } from 'react';

// Each section is its own chunk. `load` fetches it; AppShell calls every
// `load` once the app is idle, so moving between sections never waits on a
// download. `nav: false` routes are reached from the profile menu.
const route = (path, label, short, icon, load, extra = {}) => ({ path, label, short, icon, load, page: lazy(load), ...extra });

export const ROUTES = [
  route('/overview', 'Overview', 'Overview', LayoutDashboard, () => import('../pages/OverviewPage.jsx')),
  route('/markets', 'Markets', 'Markets', ChartCandlestick, () => import('../pages/MarketsPage.jsx')),
  route('/portfolio', 'My Portfolio', 'Portfolio', BriefcaseBusiness, () => import('../pages/PortfolioPage.jsx')),
  route('/strategy-lab', 'Strategy Lab', 'Lab', FlaskConical, () => import('../pages/StrategyLabPage.jsx')),
  route('/data', 'Data Explorer', 'Data', Database, () => import('../pages/DataExplorerPage.jsx')),
  route('/research', 'Research & Backtesting', 'Research', Microscope, () => import('../pages/ResearchPage.jsx')),
  route('/settings', 'Settings', 'Settings', Settings, () => import('../pages/SettingsPage.jsx'), { nav: false }),
];

export const NAV_ROUTES = ROUTES.filter((r) => r.nav !== false);

export const DEFAULT_PATH = '/overview';

/** Paths that belong to signing in. A signed-in user who lands on one goes to the default page. */
export const AUTH_PATHS = ['/login', '/signup', '/forgot-password'];

export const findRoute = (path) => ROUTES.find((r) => r.path === path.replace(/\/+$/, '')) ?? null;

/** Starts downloading every section in the background. */
export function preloadRoutes() {
  for (const r of ROUTES) r.load().catch(() => {});
}