import {
  Bell,
  CheckCheck,
  CheckSquare,
  Cloud,
  Mail,
  Menu,
  Moon,
  PackagePlus,
  RefreshCw,
  ScanLine,
  Search,
  Sun,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { ThemeMode } from '../lib/firestoreSync';
import {
  AccessProfile,
  CompanyProfile,
  Delivery,
  DeskNotification,
  DeskTask,
  DeskView,
  ScannedDocument,
  Visitor,
} from '../types/frontdesk';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import {
  DeliveryStatusBadge,
  TaskStatusBadge,
  VisitorStatusBadge,
} from './StatusText';

interface TopBarProps {
  activeView: DeskView;
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  visitors: Visitor[];
  deliveries: Delivery[];
  documents: ScannedDocument[];
  tasks: DeskTask[];
  notifications: DeskNotification[];
  theme: ThemeMode;
  isOnline: boolean;
  hasPendingSync: boolean;
  onToggleTheme: () => void;
  onSelectSearchResult: (view: DeskView, filterQuery: string) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onOpenMobileMenu: () => void;
  onOpenCheckIn: () => void;
  onOpenLogDelivery: () => void;
  onShowToast?: (msg: string) => void;
  currentTimeLabel: string;
}

const VIEW_LABELS: Record<DeskView, string> = {
  lobby: 'Live Lobby',
  dashboard: 'Influx Analytics',
  kiosk: 'Self-Check-In Kiosk',
  visitors: 'Visitors',
  deliveries: 'Mail & Deliveries',
  documents: 'Documents Vault',
  tasks: 'Task Manager',
  keys: 'Keys & Assets',
  contractors: 'Contractors',
  muster: 'Emergency Muster',
  facilities: 'Facility Tickets',
  rooms: 'Rooms & Bookings',
  spatial: '3D Lobby Twin',
  staff: 'Staff & Shift Log',
  company: 'Company & Reports',
};

export function TopBar({
  activeView,
  companyProfile,
  activeProfile,
  visitors,
  deliveries,
  documents,
  tasks,
  notifications,
  theme,
  isOnline,
  hasPendingSync,
  onToggleTheme,
  onSelectSearchResult,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenMobileMenu,
  onOpenCheckIn,
  onOpenLogDelivery,
  onShowToast,
  currentTimeLabel,
}: TopBarProps) {
  const { t, tStatus } = useI18n();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifScope, setNotifScope] = useState<'role' | 'all'>('role');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const viewLabels: Record<DeskView, string> = {
    lobby: t('navLobby'),
    dashboard: t('navDashboard'),
    kiosk: t('navKiosk'),
    visitors: t('navVisitors'),
    deliveries: t('navDeliveries'),
    documents: t('navDocuments'),
    tasks: t('navTasks'),
    keys: t('navKeys'),
    contractors: t('navContractors'),
    muster: t('navMuster'),
    facilities: t('navFacilities'),
    rooms: t('navRooms'),
    spatial: t('navSpatial'),
    staff: t('navStaff'),
    company: t('navCompany'),
  };

  const popoverRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === 'Escape' && searchFocused) {
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [searchFocused]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleNotifications = notifications.filter((n) => {
    if (activeProfile.role === 'Manager') return n.recipientRole === 'Manager';
    if (activeProfile.role === 'Department Lead') {
      return (
        n.recipientRole === 'Department Lead' &&
        (!n.department || n.department === activeProfile.department)
      );
    }
    return true;
  });

  const displayedNotifications = notifScope === 'all' ? notifications : roleNotifications;
  const unreadCount = roleNotifications.filter((n) => !n.read).length;
  const canCheckInVisitor = activeProfile.role !== 'Department Lead';

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!trimmedQuery) {
      return { visitors: [], deliveries: [], documents: [], tasks: [], total: 0 };
    }

    const matchedVisitors = visitors
      .filter((v) => {
        const autoLabel = v.autoCheckedOut ? 'auto-checked out' : '';
        return (
          v.fullName.toLowerCase().includes(trimmedQuery) ||
          v.company.toLowerCase().includes(trimmedQuery) ||
          v.badgeCode.toLowerCase().includes(trimmedQuery) ||
          v.id.toLowerCase().includes(trimmedQuery) ||
          v.hostName.toLowerCase().includes(trimmedQuery) ||
          v.status.toLowerCase().includes(trimmedQuery) ||
          autoLabel.includes(trimmedQuery)
        );
      })
      .slice(0, 4);

    const scopedDeliveries =
      activeProfile.role === 'Department Lead'
        ? deliveries.filter((d) => d.department === activeProfile.department)
        : deliveries;

    const matchedDeliveries = scopedDeliveries
      .filter(
        (d) =>
          (d.referenceCode ?? '').toLowerCase().includes(trimmedQuery) ||
          d.subject.toLowerCase().includes(trimmedQuery) ||
          d.sender.toLowerCase().includes(trimmedQuery) ||
          d.recipientName.toLowerCase().includes(trimmedQuery) ||
          d.trackingCode.toLowerCase().includes(trimmedQuery) ||
          d.id.toLowerCase().includes(trimmedQuery) ||
          d.department.toLowerCase().includes(trimmedQuery) ||
          d.status.toLowerCase().includes(trimmedQuery) ||
          (d.direction ?? 'Incoming').toLowerCase().includes(trimmedQuery) ||
          (d.applicantName ?? '').toLowerCase().includes(trimmedQuery) ||
          (d.positionApplied ?? '').toLowerCase().includes(trimmedQuery)
      )
      .slice(0, 4);

    const matchedDocuments = documents
      .filter(
        (docItem) =>
          docItem.title.toLowerCase().includes(trimmedQuery) ||
          docItem.referenceCode.toLowerCase().includes(trimmedQuery) ||
          docItem.category.toLowerCase().includes(trimmedQuery) ||
          docItem.department.toLowerCase().includes(trimmedQuery) ||
          (docItem.linkedRef ?? '').toLowerCase().includes(trimmedQuery)
      )
      .slice(0, 3);

    const scopedTasks =
      activeProfile.role === 'Department Lead'
        ? tasks.filter((t) => t.department === activeProfile.department)
        : tasks;

    const matchedTasks = scopedTasks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(trimmedQuery) ||
          t.id.toLowerCase().includes(trimmedQuery) ||
          t.department.toLowerCase().includes(trimmedQuery) ||
          t.assigneeName.toLowerCase().includes(trimmedQuery) ||
          t.status.toLowerCase().includes(trimmedQuery) ||
          t.priority.toLowerCase().includes(trimmedQuery)
      )
      .slice(0, 4);

    return {
      visitors: matchedVisitors,
      deliveries: matchedDeliveries,
      documents: matchedDocuments,
      tasks: matchedTasks,
      total:
        matchedVisitors.length +
        matchedDeliveries.length +
        matchedDocuments.length +
        matchedTasks.length,
    };
  }, [trimmedQuery, visitors, deliveries, documents, tasks, activeProfile]);

  const showSearchDropdown = searchFocused && trimmedQuery.length > 0;

  const handlePickResult = (view: DeskView, filterText: string) => {
    onSelectSearchResult(view, filterText);
    setSearchFocused(false);
    setSearchQuery('');
  };

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0 transition-colors duration-150">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-400 dark:text-slate-500 hidden xl:inline truncate max-w-[180px]">
            {companyProfile.companyName || t('appName')}
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden xl:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
            {viewLabels[activeView]}
          </h1>
        </div>
      </div>

      {/* Global Search Bar */}
      <div ref={searchContainerRef} className="relative flex-1 max-w-md mx-2">
        <Search
          className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchFocused(true);
          }}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          className="w-full ps-9 pe-14 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-colors"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              searchInputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute end-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="hidden sm:inline-block absolute end-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded"
          >
            /
          </span>
        )}

        {showSearchDropdown && (
          <div
            role="listbox"
            aria-label="Global search results"
            className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-40 overflow-hidden max-h-[420px] overflow-y-auto"
          >
            {searchResults.total === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t('searchNoResults')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {searchResults.visitors.length > 0 && (
                  <div className="py-2">
                    <div className="px-4 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                      <Users className="w-3 h-3" aria-hidden="true" />
                      {t('navVisitors')}
                    </div>
                    {searchResults.visitors.map((visitor) => (
                      <button
                        key={visitor.id}
                        type="button"
                        onClick={() => handlePickResult('visitors', visitor.badgeCode)}
                        className="w-full text-start px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {visitor.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                            <span className="font-mono tabular-nums">{visitor.badgeCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{visitor.company}</span>
                            <span aria-hidden="true">·</span>
                            <span>Host: {visitor.hostName}</span>
                          </div>
                        </div>
                        <VisitorStatusBadge
                          status={visitor.status}
                          autoCheckedOut={visitor.autoCheckedOut}
                        />
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.deliveries.length > 0 && (
                  <div className="py-2">
                    <div className="px-4 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                      <Mail className="w-3 h-3" aria-hidden="true" />
                      {t('navDeliveries')}
                    </div>
                    {searchResults.deliveries.map((delivery) => (
                      <button
                        key={delivery.id}
                        type="button"
                        onClick={() =>
                          handlePickResult(
                            'deliveries',
                            delivery.referenceCode || delivery.trackingCode
                          )
                        }
                        className="w-full text-start px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {delivery.subject}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                            <span className="font-mono tabular-nums">
                              {delivery.referenceCode || delivery.trackingCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{delivery.direction || 'Incoming'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{delivery.recipientName}</span>
                          </div>
                        </div>
                        <DeliveryStatusBadge status={delivery.status} />
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.documents.length > 0 && (
                  <div className="py-2">
                    <div className="px-4 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                      <ScanLine className="w-3 h-3" aria-hidden="true" />
                      {t('navDocuments')}
                    </div>
                    {searchResults.documents.map((docItem) => (
                      <button
                        key={docItem.id}
                        type="button"
                        onClick={() => handlePickResult('documents', docItem.referenceCode)}
                        className="w-full text-start px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {docItem.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                            <span className="font-mono tabular-nums">{docItem.referenceCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{docItem.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{docItem.department}</span>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {docItem.sourceMethod}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.tasks.length > 0 && (
                  <div className="py-2">
                    <div className="px-4 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                      <CheckSquare className="w-3 h-3" aria-hidden="true" />
                      {t('navTasks')}
                    </div>
                    {searchResults.tasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => handlePickResult('tasks', task.title)}
                        className="w-full text-start px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {task.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                            <span className="font-mono tabular-nums">{task.id}</span>
                            <span aria-hidden="true">·</span>
                            <span>{task.department}</span>
                            <span aria-hidden="true">·</span>
                            <span>{task.assigneeName}</span>
                          </div>
                        </div>
                        <TaskStatusBadge status={task.status} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Offline / Auto-Sync Indicator */}
        <div
          title={
            !isOnline
              ? 'Offline mode active — edits are stored locally and auto-sync when online'
              : hasPendingSync
                ? 'Syncing local offline queue to Firestore...'
                : 'Online & synced with Firestore offline persistence'
          }
          className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap ${
            !isOnline
              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
              : hasPendingSync
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          {!isOnline ? (
            <>
              <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              {t('statusOffline')}
            </>
          ) : hasPendingSync ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" aria-hidden="true" />
              {t('statusSyncing')}
            </>
          ) : (
            <>
              <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {t('statusSynced')}
            </>
          )}
        </div>

        <div className="hidden lg:block">
          <LanguageSwitcher />
        </div>

        <div className="hidden xl:block">
          <PWAInstallButton onInstalledToast={onShowToast} />
        </div>

        <span className="hidden 2xl:inline font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums mr-1 whitespace-nowrap">
          {currentTimeLabel}
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? t('lightMode') : t('darkMode')}
          className="p-2 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors shrink-0"
        >
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
          )}
        </button>

        {/* Notification Center */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={`${t('alertsBtn')} (${unreadCount})`}
            aria-expanded={notifOpen}
            className="relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Bell className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">{t('alertsBtn')}</span>
            {unreadCount > 0 && (
              <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute end-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t('dispatchNotifications')}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('viewingAs')} {tStatus(activeProfile.role)}
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md">
                  <button
                    type="button"
                    onClick={() => setNotifScope('role')}
                    className={`px-2 py-1 text-[11px] font-medium rounded ${
                      notifScope === 'role'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t('myFeed')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifScope('all')}
                    className={`px-2 py-1 text-[11px] font-medium rounded ${
                      notifScope === 'all'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t('all')}
                  </button>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {displayedNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    {t('noNotifications')}
                  </div>
                ) : (
                  displayedNotifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onMarkNotificationRead(item.id)}
                      className={`w-full text-start px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${
                        item.read ? 'opacity-65' : 'bg-blue-50/30 dark:bg-blue-950/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-blue-700 dark:text-blue-400">
                          {item.recipientRole}
                          {item.department ? ` · ${item.department}` : ''}
                        </span>
                        <span className="font-mono tabular-nums">{item.createdAt}</span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1">
                        {item.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                        {item.message}
                      </p>
                    </button>
                  ))
                )}
              </div>

              {notifications.some((n) => !n.read) && (
                <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end">
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('markAllRead')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenLogDelivery}
          className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <PackagePlus className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
          {t('logMailBtn')}
        </button>

        {canCheckInVisitor && (
          <button
            type="button"
            onClick={onOpenCheckIn}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('checkInVisitorBtn')}</span>
            <span className="sm:hidden">{t('checkInShort')}</span>
          </button>
        )}
      </div>
    </header>
  );
}
