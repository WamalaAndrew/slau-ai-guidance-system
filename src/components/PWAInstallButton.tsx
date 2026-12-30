import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();
  const [installing, setInstalling] = useState(false);

  if (!canInstall || isInstalled) return null;

  const handleInstall = async () => {
    setInstalling(true);
    try {
      await promptInstall();
    } finally {
      setInstalling(false);
    }
  };

  return (
    <button
      type="button"
      data-testid="pwa-install-btn"
      onClick={handleInstall}
      disabled={installing}
      title="Install SLAU Career Guidance on your device for offline access"
      className="inline-flex items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="hidden sm:inline">{installing ? 'Installing...' : 'Install App'}</span>
      <span className="sm:hidden">Install</span>
    </button>
  );
}
