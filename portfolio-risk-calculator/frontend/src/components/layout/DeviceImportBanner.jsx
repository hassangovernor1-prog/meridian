// Offers to copy portfolios saved in this browser (from before the user had
// an account, or from development mode) into the signed-in account.

import { HardDriveUpload } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useAccount } from '../../auth/AccountProvider.jsx';
import { importPortfolios } from '../../state/actions.js';
import { useMeridian } from '../../state/MeridianProvider.jsx';
import { createDeviceStore } from '../../storage/deviceStore.js';
import { useToast } from '../ui/Toasts.jsx';
import { Button } from '../ui/primitives.jsx';

const dismissedKey = (userId) => `meridian:device-import-dismissed:${userId}`;

export default function DeviceImportBanner() {
  const account = useAccount();
  const { run } = useMeridian();
  const toast = useToast();
  const [device, setDevice] = useState(null);
  const [busy, setBusy] = useState(false);
  const userId = account.user?.id;

  useEffect(() => {
    if (account.mode !== 'account' || !userId || localStorage.getItem(dismissedKey(userId))) return;
    createDeviceStore(localStorage, null)
      .load()
      .then(({ state }) => setDevice(state.portfolios.length > 0 ? state : null))
      .catch(() => setDevice(null));
  }, [account.mode, userId]);

  if (!device) return null;
  const dismiss = () => {
    localStorage.setItem(dismissedKey(userId), new Date().toISOString());
    setDevice(null);
  };
  const n = device.portfolios.length;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-accent/40 bg-accent/10 px-3 py-2.5 text-sm">
      <HardDriveUpload className="size-4 shrink-0 text-link" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        {n} portfolio{n > 1 ? 's are' : ' is'} saved in this browser from before you signed in. Copy {n > 1 ? 'them' : 'it'} into your account?
        {device.portfolios.some((p) => p.isDemo) && <span className="text-muted"> Demo portfolios stay labeled as demo.</span>}
      </p>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const result = await run((s) => importPortfolios(s, device.portfolios, device.watchlist));
            setBusy(false);
            if (result.ok) {
              toast.success(`Copied ${result.value.count} portfolio${result.value.count > 1 ? 's' : ''} into your account.`);
              dismiss();
            } else toast.error(result.error);
          }}
        >
          {busy ? 'Copying…' : 'Copy into account'}
        </Button>
        <Button size="sm" variant="ghost" onClick={dismiss}>Not now</Button>
      </div>
    </div>
  );
}