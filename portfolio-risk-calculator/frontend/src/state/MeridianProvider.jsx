// Holds Meridian's data in React and saves every change to the store.
//
// Components change data only through run(action), where action is one of
// the pure functions in actions.js. Changes are applied one at a time, and
// each one appears on screen only after the store has saved it. If a save
// fails, the data is reloaded so the screen always matches what is saved.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import DataUnavailable from '../components/layout/DataUnavailable.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { LedgerError } from '../portfolio/ledger.js';
import { ConflictError } from '../storage/supabaseStore.js';
import { StateError, emptyState } from './schema.js';

const MeridianContext = createContext(null);

function saveFailureMessage(error) {
  if (error instanceof ConflictError) {
    return 'This data was changed in another tab or on another device, so Meridian loaded the latest version. Please make your change again.';
  }
  if (error?.name === 'QuotaExceededError') {
    return 'This browser’s storage is full, so the change wasn’t saved. Export a backup, then delete unused portfolios.';
  }
  return `Your change wasn’t saved: ${error?.message ?? 'unknown error'}`;
}

export function MeridianProvider({ store, children }) {
  const [state, setState] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const stateRef = useRef(null);
  const queue = useRef(Promise.resolve());

  // Runs tasks strictly one after another.
  const enqueue = useCallback((task) => {
    const result = queue.current.then(task);
    queue.current = result.catch(() => {});
    return result;
  }, []);

  const loadNow = useCallback(async () => {
    const result = await store.load();
    stateRef.current = result.state;
    setState(result.state);
    setLoadError(null);
    if (result.notice) setNotice(result.notice);
  }, [store]);

  const reload = useCallback(
    () =>
      enqueue(async () => {
        try {
          await loadNow();
        } catch (error) {
          if (stateRef.current) setNotice(`Couldn’t refresh your data: ${error.message}`);
          else setLoadError(error.message);
        }
      }),
    [enqueue, loadNow],
  );

  useEffect(() => {
    reload();
    return store.subscribe(reload);
  }, [store, reload]);

  /**
   * Applies an action: (state) => newState, or (state) => { state, ...extra }.
   * Resolves to { ok: true, value } or { ok: false, error } with a message for the user.
   */
  const run = useCallback(
    (action) =>
      enqueue(async () => {
        const current = stateRef.current;
        let result;
        try {
          result = action(current);
        } catch (error) {
          if (error instanceof StateError || error instanceof LedgerError) return { ok: false, error: error.message };
          throw error;
        }
        const next = Array.isArray(result?.portfolios) ? result : result.state;
        if (next === current) return { ok: true, value: result };
        setSaving(true);
        try {
          await store.save(current, next);
        } catch (error) {
          const message = saveFailureMessage(error);
          try {
            await loadNow();
          } catch (reloadError) {
            setNotice(`Couldn’t refresh your data: ${reloadError.message}`);
          }
          return { ok: false, error: message };
        } finally {
          setSaving(false);
        }
        stateRef.current = next;
        setState(next);
        return { ok: true, value: result };
      }),
    [enqueue, store, loadNow],
  );

  const value = useMemo(() => {
    if (state === null) return null;
    return {
      state,
      activePortfolio: state.portfolios.find((p) => p.id === state.activePortfolioId) ?? null,
      run,
      reload,
      saving,
      storage: { kind: store.kind, label: store.label },
      notice,
      dismissNotice: () => setNotice(null),
      clearAll: () => run(() => emptyState()),
    };
  }, [state, run, reload, saving, store, notice]);

  if (value === null) {
    return loadError ? <DataUnavailable message={loadError} onRetry={reload} /> : <PageSkeleton fullScreen />;
  }
  return <MeridianContext.Provider value={value}>{children}</MeridianContext.Provider>;
}

export function useMeridian() {
  const context = useContext(MeridianContext);
  if (!context) throw new Error('useMeridian must be used inside MeridianProvider.');
  return context;
}