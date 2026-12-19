// The signed-in person (or the development-mode device user) and their profile.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { StateError } from '../state/schema.js';
import { useAuth } from './AuthProvider.jsx';

const AccountContext = createContext(null);

/**
 * @param {{ mode: 'account' | 'device', profileStore: object, children: any }} props
 */
export function AccountProvider({ mode, profileStore, children }) {
  const auth = useAuth();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setProfile(await profileStore.load());
    } catch (err) {
      setError(err.message);
    }
  }, [profileStore]);

  useEffect(() => {
    load();
  }, [load]);

  const updateProfile = useCallback(
    async (patch) => {
      try {
        const next = await profileStore.update(profile, patch);
        setProfile(next);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof StateError ? err.message : `Couldn’t save your profile: ${err.message}` };
      }
    },
    [profileStore, profile],
  );

  const value = useMemo(
    () => ({
      mode,
      user: mode === 'account' ? auth.user : null,
      email: mode === 'account' ? (auth.user?.email ?? '') : null,
      profile,
      profileError: error,
      reloadProfile: load,
      updateProfile,
    }),
    [mode, auth.user, profile, error, load, updateProfile],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (!context) throw new Error('useAccount must be used inside AccountProvider.');
  return context;
}

/** The name to show for the current user. */
export function displayNameOf(account) {
  if (account.mode === 'device') return 'Local profile';
  return account.profile?.displayName || account.email || 'Account';
}