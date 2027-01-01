import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { classNames } from '~/utils/classNames';

export type LicenseInfo = {
  enabled: boolean;
  mode: 'off' | 'keys' | 'stripe';
  upgradeUrl: string;
};

const STORAGE_KEY = 'bolt_diy_download_license';

export function getStoredLicenseKey(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeLicenseKey(key: string) {
  try {
    localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // storage unavailable: keep the key in memory for this session only
  }
}

export function clearStoredLicenseKey() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function fetchLicenseInfo(): Promise<LicenseInfo> {
  const res = await fetch('/api/license');

  if (!res.ok) {
    return { enabled: false, mode: 'off', upgradeUrl: '' };
  }

  return (await res.json()) as LicenseInfo;
}

export async function validateLicense(key: string): Promise<{ active: boolean; error?: string }> {
  const res = await fetch('/api/license', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { active: false, error: body.error || 'Could not check your license. Try again.' };
  }

  return (await res.json()) as { active: boolean; error?: string };
}

type Props = {
  info: LicenseInfo;
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
};

export const LicenseModal = ({ info, open, onClose, onUnlocked }: Props) => {
  const [value, setValue] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const placeholder = info.mode === 'stripe' ? 'the email you subscribed with' : 'license key';

  const handleUnlock = async () => {
    setChecking(true);
    setError(undefined);

    const result = await validateLicense(value.trim());
    setChecking(false);

    if (result.active) {
      storeLicenseKey(value.trim());
      onUnlocked();

      return;
    }

    setError(result.error || 'That license is not active.');
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[301] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-bolt-elements-borderColor bg-bolt-elements-background-depth-2 p-5 shadow-2xl">
          <Dialog.Title className="text-lg font-semibold text-bolt-elements-textPrimary">
            Unlock code download
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-bolt-elements-textSecondary">
            Downloading your app's code is part of a paid plan.
          </Dialog.Description>

          <div className="mt-4 flex flex-col gap-2">
            <input
              className="w-full rounded-md border border-bolt-elements-borderColor bg-bolt-elements-background-depth-1 px-3 py-2 text-sm text-bolt-elements-textPrimary outline-none focus:border-accent-500"
              placeholder={placeholder}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !checking) {
                  handleUnlock();
                }
              }}
              autoFocus
            />
            {error && <p className="text-xs text-red-400">{error}</p>}
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            {info.upgradeUrl && (
              <a
                href={info.upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-md px-3 py-2 text-sm text-bolt-elements-textSecondary hover:text-bolt-elements-textPrimary hover:bg-bolt-elements-item-backgroundActive"
              >
                Get a subscription
              </a>
            )}
            <button
              type="button"
              onClick={handleUnlock}
              disabled={checking || !value.trim()}
              className={classNames(
                'rounded-md bg-accent-500 px-4 py-2 text-sm font-medium text-white',
                'hover:bg-bolt-elements-button-primary-backgroundHover',
                '[&:is(:disabled,.disabled)]:cursor-not-allowed [&:is(:disabled,.disabled)]:opacity-60',
              )}
            >
              {checking ? 'Checking...' : 'Unlock'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
