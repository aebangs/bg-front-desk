import {
  BarChart3,
  Box,
  Building2,
  CheckSquare,
  ClipboardList,
  DoorOpen,
  Flame,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Moon,
  RotateCcw,
  ScanLine,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ACCESS_PROFILES } from '../data/seedData';
import { useI18n } from '../i18n/I18nContext';
import { ThemeMode } from '../lib/firestoreSync';
import { AccessProfile, AccessRole, CompanyProfile, DeskView } from '../types/frontdesk';
import { BgLogo } from './BgLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeView: DeskView;
  onSelectView: (view: DeskView) => void;
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  isSuperAdmin: boolean;
  onChangeRole: (role: AccessRole) => void;
  counts: {
    onSiteVisitors: number;
    expectedVisitors: number;
    pendingDeliveries: number;
    scannedDocuments: number;
    openTasks: number;
    availableRooms: number;
    openShiftNotes: number;
    activeKeys?: number;
    overdueKeys?: number;
    activeMusterMissing?: number;
  };
  theme: ThemeMode;
  onToggleTheme: () => void;
  userEmail?: string | null;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onResetData: () => void;
  onShowToast?: (msg: string) => void;
}

export function Sidebar({
  activeView,
  onSelectView,
  companyProfile,
  activeProfile,
  isSuperAdmin,
  onChangeRole,
  counts,
  theme,
  onToggleTheme,
  userEmail,
  onSignOut,
  mobileOpen,
  onCloseMobile,
  onResetData,
  onShowToast,
}: SidebarProps) {
  const { t, tStatus } = useI18n();

  const navItems: {
    id: DeskView;
    label: string;
    icon: typeof LayoutDashboard;
    metric?: number;
    alertMetric?: number;
  }[] = [
    {
      id: 'lobby',
      label: t('navLobby'),
      icon: LayoutDashboard,
      metric: counts.onSiteVisitors + counts.expectedVisitors,
    },
    {
      id: 'dashboard',
      label: t('navDashboard'),
      icon: BarChart3,
    },
    {
      id: 'visitors',
      label: t('navVisitors'),
      icon: Users,
      metric: counts.onSiteVisitors,
    },
    {
      id: 'deliveries',
      label: t('navDeliveries'),
      icon: Mail,
      metric: counts.pendingDeliveries,
    },
    {
      id: 'documents',
      label: t('navDocuments'),
      icon: ScanLine,
      metric: counts.scannedDocuments,
    },
    {
      id: 'tasks',
      label: t('navTasks'),
      icon: CheckSquare,
      metric: counts.openTasks,
    },
    {
      id: 'keys',
      label: t('navKeys'),
      icon: KeyRound,
      metric: counts.activeKeys,
      alertMetric: counts.overdueKeys,
    },
    {
      id: 'muster',
      label: t('navMuster'),
      icon: Flame,
      alertMetric: counts.activeMusterMissing,
    },
    {
      id: 'rooms',
      label: t('navRooms'),
      icon: DoorOpen,
      metric: counts.availableRooms,
    },
    {
      id: 'spatial',
      label: t('navSpatial'),
      icon: Box,
    },
    {
      id: 'staff',
      label: t('navStaff'),
      icon: ClipboardList,
      metric: counts.openShiftNotes,
    },
    {
      id: 'company',
      label: t('navCompany'),
      icon: Building2,
    },
  ];

  const availableProfiles = ACCESS_PROFILES.filter(
    (profile) => profile.role !== 'Super Admin' || isSuperAdmin
  );

  const brandName = companyProfile.companyName || t('appName');

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 w-64 transition-colors duration-150">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('lobby');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <BgLogo
            className="w-8 h-8 shrink-0"
            logoDataUrl={companyProfile.logoDataUrl}
            alt={brandName}
          />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {brandName}
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-slate-900 dark:bg-blue-700 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-slate-200 dark:text-white' : 'text-slate-400 dark:text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap truncate">{item.label}</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                {Boolean(item.alertMetric && item.alertMetric > 0) && (
                  <span
                    className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-red-600 text-white animate-pulse"
                    title={`${item.alertMetric} overdue`}
                  >
                    {item.alertMetric}
                  </span>
                )}
                {typeof item.metric === 'number' && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.metric}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 shrink-0 bg-slate-50/60 dark:bg-slate-950/60">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="access-level-select"
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              <Shield className="w-3 h-3 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              {t('accessLevel')}
            </label>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
              {activeProfile.department}
            </span>
          </div>

          <select
            id="access-level-select"
            value={activeProfile.role}
            onChange={(e) => onChangeRole(e.target.value as AccessRole)}
            className="w-full px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {availableProfiles.map((profile) => (
              <option key={profile.role} value={profile.role}>
                {tStatus(profile.role)} ({profile.userName})
              </option>
            ))}
          </select>

          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            {activeProfile.permissionsSummary}
          </p>
        </div>

        <LanguageSwitcher compact />

        <PWAInstallButton compact onInstalledToast={onShowToast} />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                {t('lightShort')}
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                {t('darkShort')}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onResetData}
            className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {t('resetShort')}
          </button>
        </div>

        {userEmail && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {userEmail}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              aria-label={t('signOut')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 shrink-0"
            >
              <LogOut className="w-3 h-3" aria-hidden="true" />
              {t('signOut')}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{sidebarBody}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
