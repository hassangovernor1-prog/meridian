import { motion } from 'motion/react';
import { Suspense, useEffect, useState } from 'react';

import { navigate, usePath } from '../../app/router.jsx';
import { AUTH_PATHS, DEFAULT_PATH, findRoute, preloadRoutes } from '../../app/routes.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { PageSkeleton } from '../ui/Skeleton.jsx';
import { Button, EmptyState, Notice } from '../ui/primitives.jsx';
import DeviceImportBanner from './DeviceImportBanner.jsx';
import PageErrorBoundary from './PageErrorBoundary.jsx';
import SearchPalette from './SearchPalette.jsx';
import { MobileNav, Sidebar } from './Sidebar.jsx';
import TopBar from './TopBar.jsx';

export default function AppShell() {
  const path = usePath();
  const { notice, dismissNotice } = useMeridian();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    if (path === '/' || path === '' || AUTH_PATHS.includes(path)) navigate(DEFAULT_PATH, { replace: true });
  }, [path]);

  // Download every section once the browser is idle.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1200));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(preloadRoutes, { timeout: 3000 });
    return () => cancel(handle);
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
      if ((event.key === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const route = findRoute(path);
  const Page = route?.page;
  const title = route ? `${route.label} · Meridian` : 'Meridian';
  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <div className="flex min-h-dvh">
      <Sidebar path={route?.path ?? path} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onSearch={() => setSearchOpen(true)} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-24 pt-5 lg:px-6 lg:pb-10">
          {notice && (
            <Notice tone="warn" className="mb-4 flex items-start justify-between gap-3">
              <span>{notice}</span>
              <Button size="sm" variant="ghost" onClick={dismissNotice}>Dismiss</Button>
            </Notice>
          )}
          <DeviceImportBanner />
          <PageErrorBoundary resetKey={route?.path ?? path}>
          <Suspense fallback={<PageSkeleton />}>
          {/* Entrance-only: a new page fades in without waiting for the old one to animate out. */}
            <motion.div
              key={route?.path ?? path}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
                {Page ? (
                  <Page />
                ) : (
                  path !== '/' &&
                  !AUTH_PATHS.includes(path) && (
                    <EmptyState title="Page not found" actions={<Button onClick={() => navigate(DEFAULT_PATH)}>Go to Overview</Button>}>
                      There’s no section at {path}.
                    </EmptyState>
                  )
                )}
            </motion.div>
          </Suspense>
          </PageErrorBoundary>
        </main>
        <footer className="hidden border-t border-line px-6 py-3 text-[11px] text-faint lg:block">
          Not investment advice. Historical results describe the past and don’t predict future returns.
        </footer>
      </div>
      <MobileNav path={route?.path ?? path} />
      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}