// A small client-side router: the five sections are plain URL paths
// (/overview, /markets, ...) using the browser History API.

import { useSyncExternalStore } from 'react';

const NAVIGATE_EVENT = 'meridian:navigate';

function subscribe(callback) {
  window.addEventListener('popstate', callback);
  window.addEventListener(NAVIGATE_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(NAVIGATE_EVENT, callback);
  };
}

export function navigate(to, { replace = false } = {}) {
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (to === current) return;
  if (replace) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
  if (!to.includes('#')) window.scrollTo(0, 0);
}

export function usePath() {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

/** An <a> that changes section without reloading the page. */
export function Link({ to, onClick, ...props }) {
  return (
    <a
      href={to}
      onClick={(event) => {
        onClick?.(event);
        const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
        if (event.defaultPrevented || modified) return;
        event.preventDefault();
        navigate(to);
      }}
      {...props}
    />
  );
}