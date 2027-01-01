import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { LicenseModal, fetchLicenseInfo, getStoredLicenseKey, validateLicense, type LicenseInfo } from './LicenseModal';
import { workbenchStore } from '~/lib/stores/workbench';
import { classNames } from '~/utils/classNames';

export const ExportChatButton = ({ exportChat }: { exportChat?: () => void }) => {
  const [licenseInfo, setLicenseInfo] = useState<LicenseInfo | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const downloadCode = async () => {
    let info = licenseInfo;

    if (!info) {
      info = await fetchLicenseInfo();
      setLicenseInfo(info);
    }

    if (!info.enabled) {
      workbenchStore.downloadZip();

      return;
    }

    const storedKey = getStoredLicenseKey();

    if (storedKey) {
      const result = await validateLicense(storedKey);

      if (result.active) {
        workbenchStore.downloadZip();

        return;
      }
    }

    setModalOpen(true);
  };

  return (
    <div className="flex border border-bolt-elements-borderColor rounded-md overflow-hidden">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="rounded-md items-center justify-center [&:is(:disabled,.disabled)]:cursor-not-allowed [&:is(:disabled,.disabled)]:opacity-60 px-3 py-1.5 text-xs bg-accent-500 text-white hover:text-bolt-elements-item-contentAccent [&:not(:disabled,.disabled)]:hover:bg-bolt-elements-button-primary-backgroundHover outline-accent-500 flex gap-1.7">
          Export
          <span className={classNames('i-ph:caret-down transition-transform')} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          className={classNames(
            'z-[250]',
            'bg-bolt-elements-background-depth-2',
            'rounded-lg shadow-lg',
            'border border-bolt-elements-borderColor',
            'animate-in fade-in-0 zoom-in-95',
            'py-1',
          )}
          sideOffset={5}
          align="end"
        >
          <DropdownMenu.Item
            className={classNames(
              'cursor-pointer flex items-center w-auto px-4 py-2 text-sm text-bolt-elements-textPrimary hover:bg-bolt-elements-item-backgroundActive gap-2 rounded-md group relative',
            )}
            onSelect={(event) => {
              // keep the dropdown's default close behavior, then start the gated download
              event.preventDefault();
              downloadCode();
            }}
          >
            <div className="i-ph:code size-4.5"></div>
            <span>Download Code</span>
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={classNames(
              'cursor-pointer flex items-center w-full px-4 py-2 text-sm text-bolt-elements-textPrimary hover:bg-bolt-elements-item-backgroundActive gap-2 rounded-md group relative',
            )}
            onClick={() => exportChat?.()}
          >
            <div className="i-ph:chat size-4.5"></div>
            <span>Export Chat</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>

      {licenseInfo && (
        <LicenseModal
          info={licenseInfo}
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onUnlocked={() => {
            setModalOpen(false);
            workbenchStore.downloadZip();
          }}
        />
      )}
    </div>
  );
};
