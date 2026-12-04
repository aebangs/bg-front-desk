import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Briefcase,
  CalendarCheck2,
  CalendarPlus,
  CheckSquare,
  Download,
  Mail,
  PackageCheck,
  PackagePlus,
  Printer,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { buildCompanyCsvBanner, downloadCsv } from '../lib/csvExport';
import {
  AccessProfile,
  CompanyProfile,
  Delivery,
  DeliveryStatus,
  ReportKind,
} from '../types/frontdesk';
import { GoogleSignInButton } from './GoogleSignInButton';
import { DeliveryStatusBadge } from './StatusText';

interface DeliveriesViewProps {
  deliveries: Delivery[];
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  calendarConnected: boolean;
  calendarUserEmail?: string | null;
  calendarAuthLoading: boolean;
  initialSearchQuery?: string;
  onGoogleSignIn: () => void;
  onSyncMailToCalendar: (delivery: Delivery) => void;
  onUpdateMailStatus: (id: string, status: DeliveryStatus) => void;
  onNotifyRecipient: (delivery: Delivery) => void;
  onEmailRecipient?: (delivery: Delivery) => void;
  onCollectDelivery: (id: string) => void;
  onOpenLogDelivery: () => void;
  onOpenImportCsv: () => void;
  onOpenReport: (kind: ReportKind) => void;
  onNavigateToTasks: () => void;
  onPrintParcelSticker?: (delivery: Delivery) => void;
  onExportComplete?: (message: string) => void;
}

type FilterTab = 'All' | DeliveryStatus;
type CategoryFilter = 'all' | 'incoming' | 'outgoing' | 'applications';

const ALL_STATUSES: DeliveryStatus[] = [
  'Received',
  'Action Required',
  'Notified',
  'Scheduled',
  'Dispatched',
  'Overdue',
  'Collected',
];

export function DeliveriesView({
  deliveries,
  companyProfile,
  activeProfile,
  calendarConnected,
  calendarUserEmail,
  calendarAuthLoading,
  initialSearchQuery = '',
  onGoogleSignIn,
  onSyncMailToCalendar,
  onUpdateMailStatus,
  onNotifyRecipient,
  onEmailRecipient,
  onCollectDelivery,
  onOpenLogDelivery,
  onOpenImportCsv,
  onOpenReport,
  onNavigateToTasks,
  onPrintParcelSticker,
  onExportComplete,
}: DeliveriesViewProps) {
  const { t, tStatus } = useI18n();
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [filter, setFilter] = useState<FilterTab>('All');
  const [query, setQuery] = useState(initialSearchQuery);

  useEffect(() => {
    if (initialSearchQuery) {
      setCategoryFilter('all');
      setFilter('All');
      setQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  const isAdminAssistant = activeProfile.role === 'Admin Assistant';

  const scopedDeliveries = useMemo(() => {
    return deliveries.filter((d) => {
      if (
        activeProfile.role === 'Department Lead' &&
        d.department !== activeProfile.department
      ) {
        return false;
      }
      if (categoryFilter === 'incoming' && d.direction === 'Outgoing') return false;
      if (categoryFilter === 'outgoing' && d.direction !== 'Outgoing') return false;
      if (
        categoryFilter === 'applications' &&
        !d.isJobApplication &&
        d.packageType !== 'Application File'
      ) {
        return false;
      }
      return true;
    });
  }, [deliveries, activeProfile, categoryFilter]);

  const filteredDeliveries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedDeliveries.filter((d) => {
      if (filter !== 'All' && d.status !== filter) return false;
      if (!q) return true;
      return (
        (d.referenceCode ?? '').toLowerCase().includes(q) ||
        d.trackingCode.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q) ||
        d.subject.toLowerCase().includes(q) ||
        d.sender.toLowerCase().includes(q) ||
        d.recipientName.toLowerCase().includes(q) ||
        d.carrier.toLowerCase().includes(q) ||
        d.storageBay.toLowerCase().includes(q) ||
        d.department.toLowerCase().includes(q) ||
        d.status.toLowerCase().includes(q) ||
        (d.direction ?? 'Incoming').toLowerCase().includes(q) ||
        (d.applicantName ?? '').toLowerCase().includes(q) ||
        (d.positionApplied ?? '').toLowerCase().includes(q)
      );
    });
  }, [scopedDeliveries, filter, query]);

  const categoryCounts = useMemo(() => {
    const roleScoped =
      activeProfile.role === 'Department Lead'
        ? deliveries.filter((d) => d.department === activeProfile.department)
        : deliveries;
    return {
      all: roleScoped.length,
      incoming: roleScoped.filter((d) => d.direction !== 'Outgoing').length,
      outgoing: roleScoped.filter((d) => d.direction === 'Outgoing').length,
      applications: roleScoped.filter(
        (d) => d.isJobApplication || d.packageType === 'Application File'
      ).length,
    };
  }, [deliveries, activeProfile]);

  const counts = useMemo(
    () => ({
      All: scopedDeliveries.length,
      Received: scopedDeliveries.filter((d) => d.status === 'Received').length,
      'Action Required': scopedDeliveries.filter((d) => d.status === 'Action Required').length,
      Notified: scopedDeliveries.filter((d) => d.status === 'Notified').length,
      Scheduled: scopedDeliveries.filter((d) => d.status === 'Scheduled').length,
      Dispatched: scopedDeliveries.filter((d) => d.status === 'Dispatched').length,
      Overdue: scopedDeliveries.filter((d) => d.status === 'Overdue').length,
      Collected: scopedDeliveries.filter((d) => d.status === 'Collected').length,
    }),
    [scopedDeliveries]
  );

  const mappedReportKind: ReportKind =
    categoryFilter === 'incoming'
      ? 'mail-incoming'
      : categoryFilter === 'outgoing'
        ? 'mail-outgoing'
        : categoryFilter === 'applications'
          ? 'mail-applications'
          : 'mail-all';

  const exportCsv = () => {
    const headers = [
      'Record ID',
      'Direction',
      'Reference Code',
      'Ref Mode',
      'Tracking Code',
      'Subject',
      'Type',
      'Sender / Originator',
      'Carrier',
      'Recipient / Destination',
      'Department',
      'Department In-Charge',
      'Applicant Name',
      'Position Applied',
      'Applicant Email',
      'Applicant Phone',
      'Storage Bay',
      'Logged At',
      'Picked Up / Dispatched At',
      'Status',
      'Requires Action',
      'Action Due Time',
      'Linked Task ID',
      'Calendar Synced At',
      'Notes',
    ];
    const rows = filteredDeliveries.map((d) => [
      d.id,
      d.direction || 'Incoming',
      d.referenceCode || d.trackingCode,
      d.referenceMode || 'Auto',
      d.trackingCode,
      d.subject,
      d.packageType,
      d.sender,
      d.carrier,
      d.recipientName,
      d.department,
      d.departmentLeadName,
      d.applicantName ?? '',
      d.positionApplied ?? '',
      d.applicantEmail ?? '',
      d.applicantPhone ?? '',
      d.storageBay,
      d.arrivedAt,
      d.pickedUpAt ?? '',
      d.status,
      d.requiresAction ? 'Yes' : 'No',
      d.actionDueTime ?? '',
      d.linkedTaskId ?? '',
      d.calendarSyncedAt ?? '',
      d.notes ?? '',
    ]);
    const preamble = buildCompanyCsvBanner(companyProfile, 'Mail & Deliveries Register');
    downloadCsv('bg-front-desk-deliveries.csv', headers, rows, preamble);
    onExportComplete?.(
      `Exported ${filteredDeliveries.length} mail/delivery record${filteredDeliveries.length === 1 ? '' : 's'} to CSV.`
    );
  };

  const tabs: FilterTab[] = ['All', ...ALL_STATUSES];

  return (
    <div className="space-y-5">
      {/* Mailroom Routing & Google Calendar Sync Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Incoming &amp; Outgoing Mail Register
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track incoming mail, outgoing dispatches, and job seeker application files with custom or auto references.
            Items marked <span className="font-medium text-slate-700 dark:text-slate-200">Action Required</span> auto-sync into the Task Manager.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isAdminAssistant && (
            calendarConnected ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <CalendarCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Calendar &amp; Gmail ready{calendarUserEmail ? ` (${calendarUserEmail})` : ''}
              </span>
            ) : (
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                loading={calendarAuthLoading}
                label="Sign in with Google (Calendar & Gmail)"
              />
            )
          )}

          <button
            type="button"
            onClick={onOpenImportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {t('aiCsvImport')}
          </button>

          <button
            type="button"
            onClick={() => onOpenReport(mappedReportKind)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            {t('printReport')}
          </button>
        </div>
      </section>

      {/* Direction / Category Strip */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'all', label: t('allMailTab'), count: categoryCounts.all },
            { id: 'incoming', label: t('incomingTab'), count: categoryCounts.incoming },
            { id: 'outgoing', label: t('outgoingTab'), count: categoryCounts.outgoing },
            { id: 'applications', label: t('applicationsTab'), count: categoryCounts.applications },
          ] as { id: CategoryFilter; label: string; count: number }[]
        ).map((cat) => {
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                active
                  ? 'bg-slate-900 dark:bg-blue-700 text-white border-slate-900 dark:border-blue-700'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cat.id === 'incoming' && <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />}
              {cat.id === 'outgoing' && <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />}
              {cat.id === 'applications' && <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{cat.label}</span>
              <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400'}`}>
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Filter mail and deliveries by status"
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
              placeholder={t('searchMailPlaceholder')}
              aria-label={t('searchMailPlaceholder')}
              className="w-full ps-9 pe-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
            />
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredDeliveries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            {t('exportCsv')}
          </button>

          <button
            type="button"
            onClick={onOpenLogDelivery}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <PackagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            {t('logMailParcel')}
          </button>
        </div>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {filteredDeliveries.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t('searchNoResults')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Log incoming or outgoing mail, or import historical records from CSV using the AI agent.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={onOpenLogDelivery}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                {t('logMailParcel')}
              </button>
              <button
                type="button"
                onClick={onOpenImportCsv}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {t('aiCsvImport')}
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Ref &amp; Flow</th>
                  <th className="py-2.5 px-4">Subject &amp; Details</th>
                  <th className="py-2.5 px-4">Dept &amp; In-Charge</th>
                  <th className="py-2.5 px-4">Alerts &amp; Sync</th>
                  <th className="py-2.5 px-4">Bay &amp; Time</th>
                  <th className="py-2.5 px-4">{t('status')}</th>
                  <th className="py-2.5 px-5 text-end">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredDeliveries.map((delivery) => {
                  const isOutgoing = delivery.direction === 'Outgoing';
                  const isApp =
                    delivery.isJobApplication || delivery.packageType === 'Application File';
                  const displayRef = delivery.referenceCode || delivery.trackingCode;

                  return (
                    <tr
                      key={delivery.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors duration-100"
                    >
                      <td className="py-3 px-5 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {displayRef}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-0.5 font-medium ${
                              isOutgoing
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-blue-700 dark:text-blue-400'
                            }`}
                          >
                            {isOutgoing ? (
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <ArrowDownLeft className="w-3 h-3" aria-hidden="true" />
                            )}
                            {isOutgoing ? 'Outgoing' : 'Incoming'}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {delivery.referenceMode || 'Auto'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {delivery.subject}
                        </div>
                        {isApp && (delivery.applicantName || delivery.positionApplied) && (
                          <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400 mt-0.5 flex items-center gap-1 flex-wrap">
                            <Briefcase className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Applicant: {delivery.applicantName || delivery.sender}</span>
                            {delivery.positionApplied && (
                              <span>· Role: {delivery.positionApplied}</span>
                            )}
                            {delivery.applicantEmail && (
                              <span className="text-slate-500 dark:text-slate-400 font-normal">
                                ({delivery.applicantEmail})
                              </span>
                            )}
                          </div>
                        )}
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{delivery.sender}</span>
                          <span aria-hidden="true">·</span>
                          <span>{delivery.packageType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{delivery.carrier}</span>
                          {delivery.trackingCode && delivery.trackingCode !== displayRef && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                {delivery.trackingCode}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          {delivery.department}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {isOutgoing ? 'Contact' : 'In-Charge'}: {delivery.departmentLeadName}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                          <div>
                            Mgr &amp; Dept Lead:{' '}
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">Notified</span>
                          </div>
                          {delivery.linkedTaskId && (
                            <div>
                              <button
                                type="button"
                                onClick={onNavigateToTasks}
                                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium hover:underline"
                              >
                                <CheckSquare className="w-3 h-3" aria-hidden="true" />
                                Synced to Task Manager
                              </button>
                            </div>
                          )}
                          {delivery.calendarSyncedAt && (
                            <div className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                              <CalendarCheck2 className="w-3 h-3" aria-hidden="true" />
                              Calendar ({delivery.calendarSyncedAt})
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {delivery.storageBay}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 whitespace-nowrap">
                          {delivery.pickedUpAt
                            ? `Released ${delivery.pickedUpAt}`
                            : delivery.arrivedAt}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <DeliveryStatusBadge status={delivery.status} />
                          {delivery.status !== 'Collected' && (
                            <div>
                              <select
                                value={delivery.status}
                                onChange={(e) =>
                                  onUpdateMailStatus(
                                    delivery.id,
                                    e.target.value as DeliveryStatus
                                  )
                                }
                                aria-label={`Change status for ${delivery.subject}`}
                                className="px-2 py-1 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                              >
                                {ALL_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {tStatus(st)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-5">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {onPrintParcelSticker && (
                            <button
                              type="button"
                              onClick={() => onPrintParcelSticker(delivery)}
                              title="Print Thermal Parcel Sticker"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Tag className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                              Sticker
                            </button>
                          )}

                          {isAdminAssistant &&
                            delivery.status !== 'Collected' &&
                            !delivery.calendarSyncedAt && (
                              <button
                                type="button"
                                onClick={() => onSyncMailToCalendar(delivery)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition-colors whitespace-nowrap"
                              >
                                <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                Sync Calendar
                              </button>
                            )}

                          {delivery.status !== 'Collected' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onNotifyRecipient(delivery)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Bell className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                                Notify
                              </button>
                              {onEmailRecipient && (
                                <button
                                  type="button"
                                  onClick={() => onEmailRecipient(delivery)}
                                  title="Send recipient pickup notification via Gmail"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                  Email
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onCollectDelivery(delivery.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-md transition-colors whitespace-nowrap"
                              >
                                <PackageCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                {isOutgoing ? 'Confirm Sent' : 'Collect'}
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                              Released
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

