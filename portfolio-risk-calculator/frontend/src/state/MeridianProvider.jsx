// Holds Meridian's saved data in React and writes every change to the store.
// Components read it with useMeridian() and change it only through run(),
// which applies one of the functions in actions.js.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { LedgerError } from '../portfolio/ledger.js';
import { createDeviceStore } from '../storage/deviceStore.js';
import { StateError, emptyState } from './schema.js';

const MeridianContext = createContext(null);
const defaultStore = createDeviceStore();

export function MeridianProvider({ store = defaultStore, children }) {
  const [state, setState] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const stateRef = useRef(null);
  const skipSave = useRef(true); // Don't write back data that was just read

  const reload = useCallback(async () => {
    const result = await store.load();
    skipSave.current = true;
    stateRef.current = result.state;
    setState(result.state);
    if (result.notice) setNotice(result.notice);
  }, [store]);

  useEffect(() => {
    reload();
    return store.subscribe(reload);
  }, [store, reload]);

  useEffect(() => {
    if (state === null) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    store
      .save(state)
      .then(() => setSaveError(null))
      .catch((error) =>
        setSaveError(
          error?.name === 'QuotaExceededError'
            ? 'This browser’s storage is full, so the last change wasn’t saved. Export a backup, then delete unused portfolios.'
            : 'The last change couldn’t be saved in this browser.',
        ),
      );
  }, [state, store]);

  /**
   * Applies an action: (state) => newState, or (state) => { state, ...extra }.
   * Returns { ok: true, value } or { ok: false, error } with a message for the user.
   */
  const run = useCallback((action) => {
    try {
      const result = action(stateRef.current);
      const next = Array.isArray(result?.portfolios) ? result : result.state;
      stateRef.current = next;
      setState(next);
      return { ok: true, value: result };
    } catch (error) {
      if (error instanceof StateError || error instanceof LedgerError) return { ok: false, error: error.message };
      throw error;
    }
  }, []);

  const value = useMemo(() => {
    if (state === null) return null;
    const activePortfolio = state.portfolios.find((p) => p.id === state.activePortfolioId) ?? null;
    return {
      state,
      activePortfolio,
      run,
      storage: { kind: store.kind, label: store.label },
      notice,
      dismissNotice: () => setNotice(null),
      saveError,
      clearAll: () => run(() => emptyState()),
    };
  }, [state, run, store, notice, saveError]);

  if (value === null) {
    return <div className="p-8 text-sm text-muted">Loading your data…</div>;
  }
  return <MeridianContext.Provider value={value}>{children}</MeridianContext.Provider>;
}

export function useMeridian() {
  const context = useContext(MeridianContext);
  if (!context) throw new Error('useMeridian must be used inside MeridianProvider.');
  return context;
}