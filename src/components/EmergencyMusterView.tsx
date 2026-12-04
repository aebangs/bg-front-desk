import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Download,
  Flame,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { buildCompanyCsvBanner, downloadCsv } from '../lib/csvExport';
import {
  AccessProfile,
  CompanyProfile,
  MusterSession,
  ReportKind,
  StaffMember,
  Visitor,
} from '../types/frontdesk';

interface EmergencyMusterViewProps {
  visitors: Visitor[];
  staff: StaffMember[];
  musterSessions: MusterSession[];
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  onStartMuster: (reason: string, totalExpected: number, missingNames: string[]) => Promise<void> | void;
  onTogglePersonAccounted: (
    session: MusterSession,
    personId: string,
    allRoster: Array<{ id: string; name: string }>
  ) => Promise<void> | void;
  onCompleteMuster: (
    session: MusterSession,
    allRoster: Array<{ id: string; name: string }>
  ) => Promise<void> | void;
  onOpenReport: (kind: ReportKind) => void;
  onExportComplete?: (message: string) => void;
}

export function EmergencyMusterView({
  visitors,
  staff,
  musterSessions,
  companyProfile,
  activeProfile,
  onStartMuster,
  onTogglePersonAccounted,
  onCompleteMuster,
  onOpenReport,
  onExportComplete,
}: EmergencyMusterViewProps) {
  const { t, tStatus } = useI18n();
  const [reason, setReason] = useState('Fire Alarm Evacuation — Assembly Point A');
  const [filterMode, setFilterMode] = useState<'all' | 'missing' | 'accounted'>('all');

  const liveRoster = useMemo(() => {
    const onSiteVisitors = visitors
      .filter((v) => v.status === 'Checked In')
      .map((v) => ({
        id: v.id,
        name: v.fullName,
        roleLabel: `${v.purpose} · ${v.company}`,
        badgeOrExt: v.badgeCode,
        group: 'Visitor' as const,
        contact: v.phone || v.email,
      }));

    const onSiteStaff = staff
      .filter((s) => s.availability === 'On Site' || s.availability === 'In Meeting')
      .map((s) => ({
        id: s.id,
        name: s.name,
        roleLabel: `${s.department} · ${s.deskLocation}`,
        badgeOrExt: s.extension,
        group: 'Staff' as const,
        contact: s.phone || s.email,
      }));

    return [...onSiteVisitors, ...onSiteStaff];
  }, [visitors, staff]);

  const activeSession = useMemo(
    () => musterSessions.find((m) => m.status === 'Active') ?? null,
    [musterSessions]
  );

  const pastSessions = useMemo(
    () => musterSessions.filter((m) => m.status === 'Completed'),
    [musterSessions]
  );

  const accountedSet = useMemo(
    () => new Set(activeSession?.accountedIds ?? []),
    [activeSession]
  );

  const accountedCount = useMemo(
    () => liveRoster.filter((p) => accountedSet.has(p.id)).length,
    [liveRoster, accountedSet]
  );
  const missingCount = Math.max(0, liveRoster.length - accountedCount);
  const pctAccounted =
    liveRoster.length > 0 ? Math.round((accountedCount / liveRoster.length) * 100) : 100;

  const filteredRoster = useMemo(() => {
    return liveRoster.filter((p) => {
      const isAcc = accountedSet.has(p.id);
      if (filterMode === 'missing') return !isAcc;
      if (filterMode === 'accounted') return isAcc;
      return true;
    });
  }, [liveRoster, accountedSet, filterMode]);

  const handleExportRosterCsv = () => {
    const headers = ['ID / Badge', 'Full Name', 'Group', 'Role / Organization', 'Contact', 'Roll-Call Status'];
    const rows = liveRoster.map((p) => [
      p.badgeOrExt,
      p.name,
      p.group,
      p.roleLabel,
      p.contact,
      activeSession
        ? accountedSet.has(p.id)
          ? 'Accounted For'
          : 'Missing / Pending'
        : 'On Site (No Active Drill)',
    ]);
    downloadCsv(
      'bg-front-desk-emergency-muster.csv',
      headers,
      rows,
      buildCompanyCsvBanner(companyProfile, 'Emergency Muster & Evacuation Roll-Call Roster')
    );
    onExportComplete?.(`Exported ${liveRoster.length} on-site personnel to Emergency Muster CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* Control Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 flex items-center justify-center text-red-700 dark:text-red-400 shrink-0">
              <Flame className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Emergency Muster &amp; Evacuation Roll-Call
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live headcount of all checked-in visitors ({visitors.filter((v) => v.status === 'Checked In').length}) and on-site staff ({staff.filter((s) => s.availability === 'On Site' || s.availability === 'In Meeting').length}).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportRosterCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {t('exportCsv')}
            </button>
            <button
              type="button"
              onClick={() => onOpenReport('muster')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Roll-Call Sheet
            </button>
          </div>
        </div>

        {!activeSession ? (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              value={reason}
              maxLength={160}
              onChange={(e) => setReason(e.target.value)}
              aria-label="Muster drill or emergency reason"
              className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() =>
                onStartMuster(
                  reason.trim() || 'Emergency Evacuation Roll-Call',
                  liveRoster.length,
                  liveRoster.map((p) => p.name)
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
              Start Live Emergency Roll-Call ({liveRoster.length} On Site)
            </button>
          </div>
        ) : (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-mono text-xs font-semibold text-red-700 dark:text-red-400">
                  ACTIVE ROLL-CALL · {activeSession.drillCode} · Started {activeSession.startedAtLabel}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {activeSession.reason}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onCompleteMuster(
                    activeSession,
                    liveRoster.map((p) => ({ id: p.id, name: p.name }))
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Complete &amp; Save Muster Log
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Accounted For: <strong className="font-mono tabular-nums">{accountedCount}</strong> /{' '}
                  <strong className="font-mono tabular-nums">{liveRoster.length}</strong> ({pctAccounted}%)
                </span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    missingCount > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {missingCount === 0 ? 'All Personnel Accounted For' : `${missingCount} Pending / Missing`}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    missingCount === 0 ? 'bg-emerald-600' : 'bg-blue-700'
                  }`}
                  style={{ width: `${pctAccounted}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Live Roll-Call Checklist */}
        <section className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              On-Site Evacuation Roster ({liveRoster.length})
            </h3>

            {activeSession && (
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
                {(
                  [
                    { id: 'all', label: `All (${liveRoster.length})` },
                    { id: 'missing', label: `Missing (${missingCount})` },
                    { id: 'accounted', label: `Accounted (${accountedCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterMode(f.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      filterMode === f.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredRoster.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No personnel in this filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRoster.map((person) => {
                const isAccounted = accountedSet.has(person.id);
                return (
                  <div
                    key={person.id}
                    className={`px-5 py-3.5 flex items-center justify-between gap-3 ${
                      activeSession && isAccounted ? 'bg-emerald-50/30 dark:bg-emerald-950/20' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {activeSession ? (
                        <button
                          type="button"
                          onClick={() =>
                            onTogglePersonAccounted(
                              activeSession,
                              person.id,
                              liveRoster.map((p) => ({ id: p.id, name: p.name }))
                            )
                          }
                          aria-label={
                            isAccounted
                              ? `Unmark ${person.name}`
                              : `Mark ${person.name} accounted for`
                          }
                          className="shrink-0"
                        >
                          {isAccounted ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          ) : (
                            <Circle className="w-5 h-5 text-red-500 dark:text-red-400" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      )}

                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {person.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                            {person.badgeOrExt}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{person.group}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{person.roleLabel}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-end shrink-0">
                      {activeSession ? (
                        <button
                          type="button"
                          onClick={() =>
                            onTogglePersonAccounted(
                              activeSession,
                              person.id,
                              liveRoster.map((p) => ({ id: p.id, name: p.name }))
                            )
                          }
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            isAccounted
                              ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800'
                              : 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800'
                          }`}
                        >
                          {isAccounted ? 'Accounted For' : 'Mark Present'}
                        </button>
                      ) : (
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {person.contact}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Archived Muster Logs */}
        <section className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Muster &amp; Drill Audit Logs
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Completed compliance logs ({activeProfile.userName})
            </p>
          </div>

          {pastSessions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No completed muster logs recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {pastSessions.map((ms) => (
                <div key={ms.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {ms.drillCode}
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                      {tStatus(ms.status)}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {ms.reason}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {ms.startedAtLabel} → {ms.completedAtLabel || 'Completed'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Accounted: {ms.accountedIds.length}/{ms.totalExpected} · Missing:{' '}
                    {ms.missingNames.length === 0 ? 'None' : ms.missingNames.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
