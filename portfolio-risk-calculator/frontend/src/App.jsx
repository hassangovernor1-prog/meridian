// Chooses what to show: sign-in, password reset, onboarding, or the app.
//
// With Supabase configured, every section requires sign-in and each user's
// data comes from their own account. Without it, Meridian runs in a clearly
// labeled development mode that saves to this browser.

import { MotionConfig } from 'motion/react';
import { useMemo } from 'react';

import { usePath } from './app/router.jsx';
import { AccountProvider, useAccount } from './auth/AccountProvider.jsx';
import { AuthProvider, useAuth } from './auth/AuthProvider.jsx';
import { createAccountProfileStore, createDeviceProfileStore } from './auth/profile.js';
import AppShell from './components/layout/AppShell.jsx';
import DataUnavailable from './components/layout/DataUnavailable.jsx';
import { PageSkeleton } from './components/ui/Skeleton.jsx';
import { ToastProvider } from './components/ui/Toasts.jsx';
import { supabase } from './lib/supabase.js';
import OnboardingFlow from './pages/OnboardingFlow.jsx';
import AuthPage from './pages/auth/AuthPage.jsx';
import ResetPasswordPage from './pages/auth/ResetPasswordPage.jsx';
import { MeridianProvider, useMeridian } from './state/MeridianProvider.jsx';
import { createDeviceStore } from './storage/deviceStore.js';
import { createSupabaseStore } from './storage/supabaseStore.js';

function OnboardingGate() {
  const account = useAccount();
  const { state } = useMeridian();
  if (account.profileError) return <DataUnavailable message={account.profileError} onRetry={account.reloadProfile} />;
  if (!account.profile) return <PageSkeleton fullScreen />;
  // Development-mode users who already have data skip the first-run setup.
  const needsSetup = !account.profile.onboardedAt && !(account.mode === 'device' && state.portfolios.length > 0);
  return needsSetup ? <OnboardingFlow /> : <AppShell />;
}

function Workspace({ mode, userId }) {
  const stores = useMemo(
    () =>
      mode === 'account'
        ? { data: createSupabaseStore(supabase, userId), profile: createAccountProfileStore(supabase, userId) }
        : { data: createDeviceStore(), profile: createDeviceProfileStore() },
    [mode, userId],
  );
  return (
    <AccountProvider mode={mode} profileStore={stores.profile}>
      <MeridianProvider store={stores.data}>
        <OnboardingGate />
      </MeridianProvider>
    </AccountProvider>
  );
}

function Gate() {
  const auth = useAuth();
  const path = usePath();
  if (auth.configError) return <DataUnavailable message={auth.configError} onRetry={() => window.location.reload()} />;
  if (auth.status === 'loading') return <PageSkeleton fullScreen />;
  if (path === '/reset-password') return <ResetPasswordPage />;
  if (auth.status === 'signedOut') return <AuthPage path={path} />;
  if (auth.status === 'devMode') return <Workspace key="device" mode="device" />;
  return <Workspace key={auth.user.id} mode="account" userId={auth.user.id} />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}