import { Eye, EyeOff, MailCheck } from 'lucide-react';
import { useState } from 'react';

import { Link } from '../../app/router.jsx';
import { EMAIL_PATTERN, checkPassword } from '../../auth/authErrors.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { Button, Field, Notice, TextInput } from '../../components/ui/primitives.jsx';
import AuthLayout from './AuthLayout.jsx';

const link = 'font-medium text-link hover:underline';

function PasswordInput({ value, onChange, autoComplete, label = 'Password' }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <TextInput type={shown ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} aria-label={label} className="pr-10 font-sans" required />
      <button type="button" onClick={() => setShown((s) => !s)} className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-faint hover:text-ink" aria-label={shown ? 'Hide password' : 'Show password'}>
        {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      const message = await fn();
      if (message) setError(message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, submit };
}

function SignIn() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit();
  return (
    <AuthLayout title="Sign in" subtitle="Welcome back to Meridian.">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(async () => {
            const result = await auth.signIn(email.trim(), password);
            return result.ok ? null : result.error;
          });
        }}
      >
        <Field label="Email">
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="font-sans" required autoFocus />
        </Field>
        <Field label={<span className="flex justify-between"><span>Password</span><Link to="/forgot-password" className={`${link} font-normal`}>Forgot password?</Link></span>}>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        New to Meridian? <Link to="/signup" className={link}>Create an account</Link>
      </p>
    </AuthLayout>
  );
}

function SignUp() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [sentTo, setSentTo] = useState(null);
  const { busy, error, submit } = useSubmit();

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" subtitle={`We sent a confirmation link to ${sentTo}.`}>
        <Notice tone="info" className="flex gap-2.5">
          <MailCheck className="mt-0.5 size-4 shrink-0 text-link" aria-hidden="true" />
          <span>Open the link to finish creating your account, then sign in. It can take a minute to arrive; check your spam folder too.</span>
        </Notice>
        <p className="mt-6 text-center text-sm text-muted"><Link to="/login" className={link}>Back to sign in</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Your portfolios and research are saved privately to your account.">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(async () => {
            const clean = email.trim();
            if (!EMAIL_PATTERN.test(clean)) return 'Enter a valid email address.';
            const problem = checkPassword(password, confirm);
            if (problem) return problem;
            const result = await auth.signUp(clean, password);
            if (!result.ok) return result.error;
            if (result.needsConfirmation) setSentTo(clean);
            return null;
          });
        }}
      >
        <Field label="Email">
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="font-sans" required autoFocus />
        </Field>
        <Field label="Password" hint="At least 8 characters, with letters and numbers.">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password">
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" label="Confirm password" />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account? <Link to="/login" className={link}>Sign in</Link>
      </p>
    </AuthLayout>
  );
}

function ForgotPassword() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, submit } = useSubmit();
  return (
    <AuthLayout title="Reset your password" subtitle="We’ll email you a link to choose a new password.">
      {sent ? (
        <Notice tone="success">If an account exists for {email.trim()}, a reset link is on its way. Open it on this device to choose a new password.</Notice>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit(async () => {
              const clean = email.trim();
              if (!EMAIL_PATTERN.test(clean)) return 'Enter a valid email address.';
              const result = await auth.requestPasswordReset(clean);
              if (!result.ok) return result.error;
              setSent(true);
              return null;
            });
          }}
        >
          <Field label="Email">
            <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="font-sans" required autoFocus />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted"><Link to="/login" className={link}>Back to sign in</Link></p>
    </AuthLayout>
  );
}

/** Sign-in, sign-up and password reset, chosen by the URL. Any other path shows sign-in. */
export default function AuthPage({ path }) {
  if (path === '/signup') return <SignUp />;
  if (path === '/forgot-password') return <ForgotPassword />;
  return <SignIn />;
}

export { PasswordInput };