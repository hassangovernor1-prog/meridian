// Device storage: keeps Meridian's data in this browser's localStorage.
//
// Nothing leaves the device and there are no accounts. The app says so in
// the header and the profile menu. Every store implements the same small
// interface, so a server-backed store with real accounts can replace this
// one without touching the rest of the app (docs/ARCHITECTURE.md section 9):
//
//   kind                 'device' or 'server'
//   label                Short description shown in the header
//   load()               -> Promise<{ state, notice }>
//   save(prev, next)     -> Promise<void>; throws ConflictError if the server copy changed
//   clear()              -> Promise<void>
//   subscribe(onChange)  -> unsubscribe function, for changes made elsewhere

import { emptyState, parseState } from '../state/schema.js';

export const STORAGE_KEY = 'meridian:data:v1';
export const UNREADABLE_KEY = 'meridian:data:unreadable-copy';

export function createDeviceStore(storage = globalThis.localStorage, target = globalThis.window) {
  return {
    kind: 'device',
    label: 'Saved on this device',

    async load() {
      const text = storage.getItem(STORAGE_KEY);
      if (text === null) return { state: emptyState(), notice: null };
      try {
        return { state: parseState(JSON.parse(text)), notice: null };
      } catch (error) {
        // Never discard data silently: keep the unreadable text and say so.
        storage.setItem(UNREADABLE_KEY, text);
        return {
          state: emptyState(),
          notice: `Your saved data couldn’t be read (${error.message}). A copy was kept in this browser under "${UNREADABLE_KEY}".`,
        };
      }
    },

    async save(_previous, next) {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    },

    async clear() {
      storage.removeItem(STORAGE_KEY);
    },

    // Fires when another tab changes the data.
    subscribe(onChange) {
      if (!target?.addEventListener) return () => {};
      const handler = (event) => {
        if (event.key === STORAGE_KEY) onChange();
      };
      target.addEventListener('storage', handler);
      return () => target.removeEventListener('storage', handler);
    },
  };
}