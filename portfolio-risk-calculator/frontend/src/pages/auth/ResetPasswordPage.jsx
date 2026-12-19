import { useState } from 'react';

import { Link, navigate } from '../../app/router.jsx';
import { checkPassword } from '../../auth/authErrors.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { PageSkeleton } from '../../components/ui/Skeleton.jsx';
import { useToast } from '../../components/ui/Toasts.jsx';
import { Button, Field, Notice } from '../../components/ui/primitives.jsx';
import { PasswordInput } from './AuthPage.jsx';
import AuthLayout from './AuthLayout.jsx';

/** Where the password-reset email link lands. The link signs the user in for this one purpose. */
export default function ResetPasswordPage() {
  const auth = useAuth();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (auth.status === 'loading') return <PageSkeleton fullScreen />;
  if (auth.status === 'devMode') {
    return (
      <AuthLayout title="Accounts aren’t set up" subtitle="This build runs in development mode, without sign-in.">
        <Link to="/overview" className="text-sm text-link hover:underline">Go to Meridian</Link>
      </AuthLayout>
    );
  }
  if (auth.status !== 'signedIn') {
    return (
      <AuthLayout title="This link has expired" subtitle="Password reset links work once, for a limited time.">
        <Button variant="primary" className="w-full" onClick={() => navigate('/forgot-password')}>Send a new link</Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password" subtitle={auth.user?.email}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const problem = checkPassword(password, confirm);
          if (problem) return setError(problem);
          setBusy(true);
          const result = await auth.updatePassword(password);
          setBusy(false);
          if (!result.ok) return setError(result.error);
          toast.success('Password changed.');
          navigate('/overview', { replace: true });
          return undefined;
        }}
      >
        <Field label="New password" hint="At least 8 characters, with letters and numbers.">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" label="New password" />
        </Field>
        <Field label="Confirm new password">
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" label="Confirm new password" />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</Button>
      </form>
    </AuthLayout>
  );
}