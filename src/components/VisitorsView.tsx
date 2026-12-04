import {
  Bell,
  Clock,
  Download,
  IdCard,
  LogIn,
  LogOut,
  Mail,
  Printer,
  Search,
  ShieldCheck,
  TimerReset,
  UserPlus,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { buildCompanyCsvBanner, downloadCsv } from '../lib/csvExport';
import {
  AccessProfile,
  AutoCheckoutConfig,
  CompanyProfile,
  ReportKind,
  StaffMember,
  Visitor,
  VisitorStatus,
} from '../types/frontdesk';
import { Avatar } from './Avatar';
import { VisitorStatusBadge } from './StatusText';

interface VisitorsViewProps {
  visitors: Visitor[];
  staff: StaffMember[];
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  autoCheckoutConfig: AutoCheckoutConfig;
  nowMs: number;
  initialSearchQuery?: string;
  onUpdateAutoCheckout: (config: AutoCheckoutConfig) => void;
  onRunAutoCheckoutNow: () => void;
  onCheckInVisitor: (id: string) => void;
  onCheckOutVisitor: (id: string) => void;
  onNotifyHost: (visitor: Visitor) => void;
  onEmailHost?: (visitor: Visitor) => void;
  onToggleNda: (id: string) => void;
  onViewPass: (visitor: Visitor) => void;
  onOpenNewVisitor: () => void;
  onOpenReport: (kind: ReportKind) => void;
  onExportComplete?: (message: string) => void;
}

type FilterTab = 'All' | VisitorStatus;

function formatRemainingDuration(visitor: Visitor, nowMs: number, fallbackMins: number): string {
  const durationMins = visitor.expectedDurationMins || fallbackMins;
  if (!visitor.checkInTimestamp) return `${durationMins}m limit`;
  const expiresAt = visitor.checkInTimestamp + durationMins * 60_000;
  const diffMins = Math.ceil((expiresAt - nowMs) / 60_000);
  if (diffMins <= 0) return 'Due for checkout';
  return `${diffMins}m left`;
}

export function VisitorsView({
  visitors,
  staff,
  companyProfile,
  activeProfile,
  autoCheckoutConfig,
  nowMs,
  initialSearchQuery = '',
  onUpdateAutoCheckout,
  onRunAutoCheckoutNow,
  onCheckInVisitor,
  onCheckOutVisitor,
  onNotifyHost,
  onEmailHost,
  onToggleNda,
  onViewPass,
  onOpenNewVisitor,
  onOpenReport,
  onExportComplete,
}: VisitorsViewProps) {
  const { t, tStatus } = useI18n();
  const [filter, setFilter] = useState<FilterTab>('All');
  const [query, setQuery] = useState(initialSearchQuery);

  useEffect(() => {
    if (initialSearchQuery) {
      setFilter('All');
      setQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  const canConfigureAutoCheckout =
    activeProfile.role === 'Admin Assistant' || activeProfile.role === 'Manager';
  const canCheckInOut = activeProfile.role !== 'Department Lead';

  const filteredVisitors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visitors.filter((v) => {
      if (filter !== 'All' && v.status !== filter) return false;
      if (!q) return true;
      const autoLabel = v.autoCheckedOut ? 'auto-checked out' : '';
      return (
        v.fullName.toLowerCase().includes(q) ||
        v.company.toLowerCase().includes(q) ||
        v.hostName.toLowerCase().includes(q) ||
        v.badgeCode.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        v.status.toLowerCase().includes(q) ||
        autoLabel.includes(q)
      );
    });
  }, [visitors, filter, query]);

  const counts = useMemo(
    () => ({
      All: visitors.length,
      'Checked In': visitors.filter((v) => v.status === 'Checked In').length,
      Expected: visitors.filter((v) => v.status === 'Expected').length,
      'Checked Out': visitors.filter((v) => v.status === 'Checked Out').length,
    }),
    [visitors]
  );

  const exportCsv = () => {
    const headers = [
      'Record ID',
      'Badge Code',
      'Visitor Name',
      'Company',
      'Email',
      'Phone',
      'Purpose',
      'Host',
      'Status',
      'Auto-Checked Out',
      'Duration (mins)',
      'NDA Signed',
      'Expected Time',
      'Check-In Time',
      'Check-Out Time',
      'Notes',
    ];
    const rows = filteredVisitors.map((v) => [
      v.id,
      v.badgeCode,
      v.fullName,
      v.company,
      v.email,
      v.phone,
      v.purpose,
      v.hostName,
      v.status,
      v.autoCheckedOut ? 'Yes' : 'No',
      v.expectedDurationMins,
      v.ndaSigned ? 'Yes' : 'No',
      v.expectedTime,
      v.checkInTime ?? '',
      v.checkOutTime ?? '',
      v.notes ?? '',
    ]);
    const preamble = buildCompanyCsvBanner(companyProfile, 'Visitor Log Report');
    downloadCsv('bg-front-desk-visitors.csv', headers, rows, preamble);
    onExportComplete?.(
      `Exported ${filteredVisitors.length} visitor record${filteredVisitors.length === 1 ? '' : 's'} to CSV.`
    );
  };

  const getHostAvatar = (hostId: string) =>
    staff.find((member) => member.id === hostId)?.avatarUrl;

  const tabs: FilterTab[] = ['All', 'Checked In', 'Expected', 'Checked Out'];

  return (
    <div className="space-y-5">
      {/* Auto-Checkout Policy Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Clock className="w-4 h-4 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('autoCheckoutPolicy')}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('autoCheckoutDesc')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={autoCheckoutConfig.enabled}
              disabled={!canConfigureAutoCheckout}
              onChange={(e) =>
                onUpdateAutoCheckout({
                  ...autoCheckoutConfig,
                  enabled: e.target.checked,
                })
              }
              className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600 disabled:opacity-50"
            />
            {autoCheckoutConfig.enabled ? 'Enabled' : 'Paused'}
          </label>

          <div className="flex items-center gap-1.5">
            <label htmlFor="default-duration" className="text-xs text-slate-500 dark:text-slate-400">
              Default period:
            </label>
            <select
              id="default-duration"
              value={autoCheckoutConfig.defaultDurationMins}
              disabled={!canConfigureAutoCheckout}
              onChange={(e) =>
                onUpdateAutoCheckout({
                  ...autoCheckoutConfig,
                  defaultDurationMins: Number(e.target.value),
                })
              }
              className="px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value={30}>30 mins</option>
              <option value={60}>60 mins</option>
              <option value={90}>90 mins</option>
              <option value={120}>120 mins</option>
              <option value={180}>180 mins</option>
              <option value={240}>240 mins</option>
            </select>
          </div>

          {canConfigureAutoCheckout && (
            <button
              type="button"
              onClick={onRunAutoCheckoutNow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              <TimerReset className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              {t('runSweepNow')}
            </button>
          )}
        </div>
      </section>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Filter visitors by status"
        >
          {tabs.map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab === 'All' ? t('all') : tStatus(tab)}{' '}
                <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 ms-1">
                  {counts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchVisitorsPlaceholder')}
              aria-label={t('searchVisitorsPlaceholder')}
              className="w-full ps-9 pe-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
            />
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredVisitors.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            {t('exportCsv')}
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('visitors')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            {t('printReport')}
          </button>
        </div>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {filteredVisitors.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t('searchNoResults')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t('activeLobbyDesc')}
            </p>
            {canCheckInOut && (
              <button
                type="button"
                onClick={onOpenNewVisitor}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                {t('checkInVisitorBtn')}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Badge</th>
                  <th className="py-2.5 px-4">{t('visitorCol')}</th>
                  <th className="py-2.5 px-4">Purpose</th>
                  <th className="py-2.5 px-4">{t('hostCol')}</th>
                  <th className="py-2.5 px-4">NDA</th>
                  <th className="py-2.5 px-4">{t('timeLimitCol')}</th>
                  <th className="py-2.5 px-4">{t('status')}</th>
                  <th className="py-2.5 px-5 text-end">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredVisitors.map((visitor) => (
                  <tr
                    key={visitor.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors duration-100"
                  >
                    <td className="py-3 px-5 font-mono text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {visitor.badgeCode}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{visitor.fullName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <span>{visitor.company}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[180px]">{visitor.email}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {visitor.purpose}
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={visitor.hostName}
                          src={getHostAvatar(visitor.hostId)}
                          size="sm"
                        />
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {visitor.hostName}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <button
                        type="button"
                        disabled={!canCheckInOut || visitor.status === 'Checked Out'}
                        onClick={() => onToggleNda(visitor.id)}
                        className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap hover:underline disabled:no-underline disabled:opacity-60 ${
                          visitor.ndaSigned
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {visitor.ndaSigned ? 'Signed' : 'Pending'}
                      </button>
                    </td>

                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {visitor.status === 'Expected' && (
                        <span>
                          ETA {visitor.expectedTime} · {visitor.expectedDurationMins}m
                        </span>
                      )}
                      {visitor.status === 'Checked In' && (
                        <span>
                          In {visitor.checkInTime} ·{' '}
                          <span className="text-slate-800 dark:text-slate-200">
                            {formatRemainingDuration(
                              visitor,
                              nowMs,
                              autoCheckoutConfig.defaultDurationMins
                            )}
                          </span>
                        </span>
                      )}
                      {visitor.status === 'Checked Out' &&
                        `${visitor.checkInTime ?? visitor.expectedTime}–${visitor.checkOutTime}`}
                    </td>

                    <td className="py-3 px-4">
                      <VisitorStatusBadge
                        status={visitor.status}
                        autoCheckedOut={visitor.autoCheckedOut}
                      />
                    </td>

                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        {visitor.status === 'Expected' && canCheckInOut && (
                          <button
                            type="button"
                            onClick={() => onCheckInVisitor(visitor.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
                          >
                            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                            Check In
                          </button>
                        )}
                        {visitor.status === 'Checked In' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onNotifyHost(visitor)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Bell className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                              Notify
                            </button>
                            {onEmailHost && (
                              <button
                                type="button"
                                onClick={() => onEmailHost(visitor)}
                                title="Send host notification via Gmail"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                Email
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onViewPass(visitor)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                            >
                              <IdCard className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                              Pass
                            </button>
                            {canCheckInOut && (
                              <button
                                type="button"
                                onClick={() => onCheckOutVisitor(visitor.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                              >
                                <LogOut className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                                Sign Out
                              </button>
                            )}
                          </>
                        )}
                        {visitor.status === 'Checked Out' && (
                          <button
                            type="button"
                            onClick={() => onViewPass(visitor)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                          >
                            <IdCard className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                            Record
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
