import { DatabaseZap } from 'lucide-react';
import { useState } from 'react';

import { useAuth } from '../../auth/AuthProvider.jsx';
import { Button } from '../ui/primitives.jsx';

/** Shown when saved data can't be loaded. Never falls back to empty data silently. */
export default function DataUnavailable({ message, onRetry }) {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-md rounded-lg border border-line-strong bg-surface p-6 text-center">
        <DatabaseZap className="mx-auto size-7 text-warn" aria-hidden="true" />
        <h1 className="mt-3 text-base font-semibold">Your data couldn’t be loaded</h1>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <p className="mt-2 text-xs text-faint">Nothing has been changed or deleted. Meridian won’t show your portfolios until it can load them correctly.</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button
            variant="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onRetry();
              setBusy(false);
            }}
          >
            {busy ? 'Trying…' : 'Try again'}
          </Button>
          {auth.status === 'signedIn' && <Button onClick={() => auth.signOut()}>Sign out</Button>}
        </div>
      </div>
    </div>
  );
}