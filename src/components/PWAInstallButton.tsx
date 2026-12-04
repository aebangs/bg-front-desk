import { CheckCircle2, Download, Laptop, Monitor, Smartphone, TabletSmartphone, X } from 'lucide-react';
import { useState } from 'react';
import { ClientPlatform, usePWAInstall } from '../hooks/usePWA';
import { useI18n } from '../i18n/I18nContext';

interface PWAInstallButtonProps {
  compact?: boolean;
  onInstalledToast?: (msg: string) => void;
}

const PLATFORM_TABS: Array<{
  id: Exclude<ClientPlatform, 'other'>;
  label: string;
  icon: typeof Smartphone;
  browser: string;
  steps: string[];
}> = [
  {
    id: 'android',
    label: 'Android',
    icon: Smartphone,
    browser: 'Chrome / Edge / Samsung Internet',
    steps: [
      'Open bg Front Desk in Chrome or tap "Install Now" if the browser prompt is active.',
      'Or tap the three-dot menu (⋮) in the top-right corner and choose "Install app" or "Add to Home screen".',
      'Confirm "Install" — the app launches fullscreen with offline IndexedDB sync.',
    ],
  },
  {
    id: 'ios',
    label: 'iOS (iPhone / iPad)',
    icon: TabletSmartphone,
    browser: 'Safari (iOS 16.4+)',
    steps: [
      'Open bg Front Desk in Apple Safari.',
      'Tap the Share icon (square with upward arrow) in the bottom or top toolbar.',
      'Scroll down, tap "Add to Home Screen", and tap "Add" to install as a standalone app.',
    ],
  },
  {
    id: 'windows',
    label: 'Windows',
    icon: Monitor,
    browser: 'Microsoft Edge / Google Chrome',
    steps: [
      'Click "Install Now" below, or click the App Install icon in the right side of the address bar.',
      'Alternatively open browser menu (⋯ / ⋮) -> Apps -> "Install bg Front Desk".',
      'Pin to Windows Start Menu or Taskbar for native desktop startup and offline caching.',
    ],
  },
  {
    id: 'debian',
    label: 'Debian Linux',
    icon: Laptop,
    browser: 'Chromium / Google Chrome / Brave',
    steps: [
      'Click "Install Now" below, or click the Install (+) icon in the Chromium/Chrome address bar.',
      'Or open Menu (⋮) -> Save and Share -> "Install page as app..." (creates a .desktop launcher in Debian GNOME/KDE).',
      'Launch from your Debian application menu; offline edits auto-sync to Firestore once online.',
    ],
  },
];

export function PWAInstallButton({ compact = false, onInstalledToast }: PWAInstallButtonProps) {
  const { t } = useI18n();
  const { canNativePrompt, isInstalled, platform, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState<Exclude<ClientPlatform, 'other'>>(
    platform === 'other' ? 'windows' : platform
  );

  const handlePrimaryClick = async () => {
    if (canNativePrompt) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        onInstalledToast?.('bg Front Desk installed for offline desktop & mobile use.');
        return;
      }
    }
    setGuideOpen(true);
  };

  const activePlatform =
    PLATFORM_TABS.find((t) => t.id === selectedTab) ?? PLATFORM_TABS[0];

  return (
    <>
      <button
        type="button"
        onClick={handlePrimaryClick}
        title="Install bg Front Desk on Android, iOS, Windows, or Debian Linux"
        className={
          compact
            ? 'w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition-colors whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors whitespace-nowrap shrink-0'
        }
      >
        {isInstalled ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{isInstalled ? t('appInstalled') : t('installApp')}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2
                  id="pwa-guide-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  {t('installGuideTitle')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('installGuideSubtitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label={t('close')}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {canNativePrompt && (
                <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center justify-between gap-3">
                  <div className="text-xs text-blue-900 dark:text-blue-200">
                    {t('installGuideSubtitle')}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await promptInstall();
                      if (res === 'accepted') {
                        setGuideOpen(false);
                        onInstalledToast?.(t('appInstalled'));
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md shrink-0"
                  >
                    {t('installNow')}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {PLATFORM_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = selectedTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedTab(tab.id)}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {activePlatform.label} Setup
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {activePlatform.browser}
                  </span>
                </div>

                <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  {activePlatform.steps.map((step, i) => (
                    <li key={i} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>
                  Offline IndexedDB persistence is active — visitors, mail, tasks &amp; scanned documents work offline and auto-sync when online.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
