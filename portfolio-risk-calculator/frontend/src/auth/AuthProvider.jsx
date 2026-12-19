// Sign-in state for the whole app.
//
// status: 'loading' | 'signedOut' | 'signedIn' | 'devMode'
// In development mode (no Supabase settings) there are no accounts; the app
// says so and saves to this browser.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { configError, isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { authMessage } from './authErrors.js';

const AuthContext = createContext(null);

const fail = (error) => ({ ok: false, error: authMessage(error) });

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState(isSupabaseConfigured ? 'loading' : 'devMode');
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setStatus(data.session ? 'signedIn' : 'signedOut');
    });
    // Keep this callback synchronous: Supabase warns against awaiting other
    // Supabase calls inside it.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(next);
      setStatus(next ? 'signedIn' : 'signedOut');
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    if (error) return fail(error);
    return { ok: true, needsConfirmation: !data.session };
  }, []);

  const signIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? fail(error) : { ok: true };
  }, []);

  const signOut = useCallback(async ({ everywhere = false } = {}) => {
    const { error } = await supabase.auth.signOut({ scope: everywhere ? 'global' : 'local' });
    return error ? fail(error) : { ok: true };
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    return error ? fail(error) : { ok: true };
  }, []);

  const updatePassword = useCallback(async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return fail(error);
    setRecovery(false);
    return { ok: true };
  }, []);

  const value = useMemo(
    () => ({
      status,
      session,
      user: session?.user ?? null,
      recovery,
      configError,
      signUp,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [status, session, recovery, signUp, signIn, signOut, requestPasswordReset, updatePassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}