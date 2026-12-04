import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  HardHat,
  KeyRound,
  Plus,
  Printer,
  RotateCcw,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { buildCompanyCsvBanner, downloadCsv } from '../lib/csvExport';
import {
  CompanyProfile,
  ContractorRecord,
  KeyAssetCategory,
  KeyAssetStatus,
  KeyHolderType,
  KeyLedgerItem,
  ReportKind,
  StaffMember,
  Visitor,
} from '../types/frontdesk';

interface KeysLedgerViewProps {
  items: KeyLedgerItem[];
  visitors: Visitor[];
  staff?: StaffMember[];
  contractors?: ContractorRecord[];
  companyProfile: CompanyProfile;
  initialSearchQuery?: string;
  onIssueKey: (item: KeyLedgerItem) => Promise<void> | void;
  onReturnKey: (id: string) => Promise<void> | void;
  onFlagOverdue: (id: string) => Promise<void> | void;
  onOpenReport: (kind: ReportKind) => void;
  onExportComplete?: (message: string) => void;
}

type KeyStatusTab = 'All' | KeyAssetStatus;
type KeyHolderFilter = 'All' | KeyHolderType;

export function KeysLedgerView({
  items,
  visitors,
  staff = [],
  contractors = [],
  companyProfile,
  initialSearchQuery = '',
  onIssueKey,
  onReturnKey,
  onFlagOverdue,
  onOpenReport,
  onExportComplete,
}: KeysLedgerViewProps) {
  const { t, tStatus } = useI18n();
  const [statusTab, setStatusTab] = useState<KeyStatusTab>('All');
  const [holderFilter, setHolderFilter] = useState<KeyHolderFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | KeyAssetCategory>('All');
  const [query, setQuery] = useState(initialSearchQuery);
  const [modalOpen, setModalOpen] = useState(false);

  // Form states
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<KeyAssetCategory>('Physical Key');
  const [holderType, setHolderType] = useState<KeyHolderType>('Staff');
  const [holderName, setHolderName] = useState('');
  const [linkedRef, setLinkedRef] = useState('');
  const [expectedReturnTime, setExpectedReturnTime] = useState('17:00');
  const [notes, setNotes] = useState('');

  // Check if a key is overdue based on time of day
  const isKeyOverdue = useMemo(() => {
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    return (item: KeyLedgerItem): boolean => {
      if (item.status === 'Overdue') return true;
      if (item.status === 'Returned') return false;
      if (!item.expectedReturnTime) return false;

      const [hhStr, mmStr] = item.expectedReturnTime.split(':');
      const hh = Number(hhStr);
      const mm = Number(mmStr);
      if (isNaN(hh) || isNaN(mm)) return false;

      const dueMins = hh * 60 + mm;
      return currentMins > dueMins;
    };
  }, []);

  const counts = useMemo(() => {
    let overdueCount = 0;
    let issuedCount = 0;
    let returnedCount = 0;

    for (const item of items) {
      if (item.status === 'Returned') {
        returnedCount++;
      } else if (item.status === 'Overdue' || isKeyOverdue(item)) {
        overdueCount++;
      } else {
        issuedCount++;
      }
    }

    return {
      All: items.length,
      Issued: issuedCount,
      Overdue: overdueCount,
      Returned: returnedCount,
      PhysicalKeys: items.filter((i) => i.category === 'Physical Key').length,
      StaffHolders: items.filter((i) => i.holderType === 'Staff').length,
      ContractorHolders: items.filter((i) => i.holderType === 'Contractor').length,
    };
  }, [items, isKeyOverdue]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const overdue = isKeyOverdue(item);
      const effectiveStatus: KeyAssetStatus =
        item.status === 'Returned'
          ? 'Returned'
          : overdue || item.status === 'Overdue'
            ? 'Overdue'
            : 'Issued';

      if (statusTab !== 'All' && effectiveStatus !== statusTab) return false;
      if (holderFilter !== 'All' && item.holderType !== holderFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;

      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.holderName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.holderType.toLowerCase().includes(q) ||
        (item.linkedRef ?? '').toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, statusTab, holderFilter, categoryFilter, query, isKeyOverdue]);

  const handleSelectStaff = (memberId: string) => {
    const member = staff.find((s) => s.id === memberId);
    if (!member) return;
    setHolderName(member.name);
    setLinkedRef(member.extension ? `Ext ${member.extension}` : member.deskLocation || '');
    setNotes(`Department: ${member.department} (${member.role})`);
  };

  const handleSelectContractor = (contractorId: string) => {
    const contractor = contractors.find((c) => c.id === contractorId);
    if (!contractor) return;
    setHolderName(contractor.contractorName);
    setLinkedRef(contractor.company);
    setNotes(`Trade: ${contractor.trade} · Insurance Policy: ${contractor.insurancePolicy}`);
  };

  const handleSelectVisitor = (visitorId: string) => {
    const visitor = visitors.find((v) => v.id === visitorId);
    if (!visitor) return;
    setHolderName(visitor.fullName);
    setLinkedRef(visitor.badgeCode);
    setNotes(`Visitor Host: ${visitor.hostName} · Purpose: ${visitor.purpose}`);
  };

  const handleSetDuePreset = (minsFromNow: number) => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + minsFromNow);
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setExpectedReturnTime(`${hh}:${mm}`);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !label.trim() || !holderName.trim()) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    await onIssueKey({
      id: `key-${Date.now()}`,
      code: code.trim().toUpperCase().slice(0, 40),
      label: label.trim().slice(0, 140),
      category,
      holderName: holderName.trim().slice(0, 120),
      holderType,
      linkedRef: linkedRef.trim().slice(0, 64) || undefined,
      issuedAt: `Today, ${timeStr}`,
      expectedReturnTime: expectedReturnTime || '17:00',
      status: 'Issued',
      notes: notes.trim().slice(0, 500) || undefined,
    });

    setCode('');
    setLabel('');
    setHolderName('');
    setLinkedRef('');
    setNotes('');
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'Asset Code',
      'Asset Label',
      'Category',
      'Custodian Name',
      'Custodian Type',
      'Linked Badge/Ref',
      'Issued At',
      'Expected Return',
      'Returned At',
      'Status',
      'Notes',
    ];
    const rows = filtered.map((i) => {
      const overdue = isKeyOverdue(i);
      const effectiveStatus =
        i.status === 'Returned' ? 'Returned' : overdue || i.status === 'Overdue' ? 'Overdue' : 'Issued';
      return [
        i.code,
        i.label,
        i.category,
        i.holderName,
        i.holderType,
        i.linkedRef ?? '',
        i.issuedAt,
        i.expectedReturnTime,
        i.returnedAt ?? '',
        effectiveStatus,
        i.notes ?? '',
      ];
    });
    downloadCsv(
      'bg-front-desk-keys-ledger.csv',
      headers,
      rows,
      buildCompanyCsvBanner(companyProfile, 'Physical Key & Asset Custody Ledger')
    );
    onExportComplete?.(`Exported ${filtered.length} key custody records to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 shadow-2xs">
        <div className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Currently Signed Out</span>
            <KeyRound className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {counts.Issued}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {counts.PhysicalKeys} physical keys active
          </div>
        </div>

        <div className={`p-4 transition-colors ${counts.Overdue > 0 ? 'bg-red-50/50 dark:bg-red-950/20' : ''}`}>
          <div className="flex items-center justify-between text-xs font-medium text-red-700 dark:text-red-400 font-semibold">
            <span>Overdue Returns</span>
            <AlertTriangle className={`w-4 h-4 ${counts.Overdue > 0 ? 'animate-pulse text-red-600' : 'text-slate-400'}`} />
          </div>
          <div className="font-display text-2xl font-bold text-red-700 dark:text-red-400 mt-1 tabular-nums flex items-center gap-2">
            {counts.Overdue}
            {counts.Overdue > 0 && (
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-300">
                Action Required
              </span>
            )}
          </div>
          <div className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">
            {counts.Overdue > 0 ? 'Exceeded expected return time' : 'All returns within scheduled time'}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Returned &amp; Cleared</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {counts.Returned}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Safe in key cabinet / deposit
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Ledger Records</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {counts.All}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {counts.StaffHolders} staff · {counts.ContractorHolders} contractors
          </div>
        </div>
      </section>

      {/* Prominent Overdue Alert Banner if overdue keys exist */}
      {counts.Overdue > 0 && (
        <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border-l-4 border-red-600 rounded-r-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-red-900 dark:text-red-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 animate-bounce" />
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                Key Return Overdue Notice
              </div>
              <div className="text-xs mt-0.5">
                {counts.Overdue === 1
                  ? '1 key / asset is past its scheduled return time. Check custodian status.'
                  : `${counts.Overdue} keys / assets are past scheduled return time. Follow up with custodians.`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusTab('Overdue');
              setHolderFilter('All');
            }}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors self-start sm:self-auto shrink-0 shadow-2xs"
          >
            View Overdue Keys ({counts.Overdue})
          </button>
        </div>
      )}

      {/* Filter and Action Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full"
            role="tablist"
          >
            {(['All', 'Issued', 'Overdue', 'Returned'] as KeyStatusTab[]).map((tab) => {
              const active = statusTab === tab;
              const isOverdueTab = tab === 'Overdue';
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusTab(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                    active
                      ? isOverdueTab && counts.Overdue > 0
                        ? 'bg-red-700 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {isOverdueTab && counts.Overdue > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-400 animate-ping inline-block" />
                  )}
                  <span>{tab === 'All' ? t('all') : tStatus(tab)}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] px-1.5 py-0.2 rounded ${
                      active
                        ? isOverdueTab && counts.Overdue > 0
                          ? 'bg-red-800 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {counts[tab]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Holder Type Filter */}
          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 text-xs">
            <span className="text-[11px] font-medium text-slate-400 px-2 flex items-center gap-1">
              <Filter className="w-3 h-3" />
              Role:
            </span>
            {(['All', 'Staff', 'Contractor', 'Visitor'] as KeyHolderFilter[]).map((hf) => (
              <button
                key={hf}
                type="button"
                onClick={() => setHolderFilter(hf)}
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  holderFilter === hf
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {hf === 'All' ? 'All Roles' : hf}
              </button>
            ))}
          </div>
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 sm:w-60">
            <Search
              className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code, staff, contractor..."
              className="w-full ps-9 pe-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t('exportCsv')}
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('keys')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            {t('printReport')}
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out Key / Asset
          </button>
        </div>
      </div>

      {/* Custody Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <KeyRound className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-2">
              No keys or assets matching current criteria
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sign out a physical key, access card, or equipment to a staff member or contractor.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out Key / Asset
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5 text-start">Key / Asset Code</th>
                  <th className="py-2.5 px-4 text-start">Description &amp; Category</th>
                  <th className="py-2.5 px-4 text-start">Custodian (Staff / Contractor)</th>
                  <th className="py-2.5 px-4 text-start">Issued / Due Time</th>
                  <th className="py-2.5 px-4 text-start">Status Indicator</th>
                  <th className="py-2.5 px-5 text-end">Return / Clearance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((item) => {
                  const overdue = isKeyOverdue(item);
                  const isReturned = item.status === 'Returned';
                  const rowBg = isReturned
                    ? 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                    : overdue
                      ? 'bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50/70 dark:hover:bg-red-950/30'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50';

                  return (
                    <tr key={item.id} className={rowBg}>
                      {/* Asset Code */}
                      <td className="py-3 px-5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="p-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                            {item.code}
                          </span>
                        </div>
                        {item.linkedRef && (
                          <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-1">
                            Ref: {item.linkedRef}
                          </div>
                        )}
                      </td>

                      {/* Item & Category */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          {item.category === 'Physical Key' && (
                            <KeyRound className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          )}
                          {item.category === 'RFID Access Card' && (
                            <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                          )}
                          {item.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="font-medium text-slate-700 dark:text-slate-300">{item.category}</span>
                          {item.notes ? ` · ${item.notes}` : ''}
                        </div>
                      </td>

                      {/* Custodian */}
                      <td className="py-3 px-4">
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          {item.holderType === 'Staff' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                              <Briefcase className="w-3 h-3" />
                              Staff
                            </span>
                          )}
                          {item.holderType === 'Contractor' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              <HardHat className="w-3 h-3" />
                              Contractor
                            </span>
                          )}
                          {item.holderType === 'Visitor' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              <Users className="w-3 h-3" />
                              Visitor
                            </span>
                          )}
                          <span>{item.holderName}</span>
                        </div>
                      </td>

                      {/* Issued & Due Time */}
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        <div>Out: {item.issuedAt}</div>
                        <div>
                          {isReturned ? (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              In: {item.returnedAt || 'Returned'}
                            </span>
                          ) : (
                            <span className={overdue ? 'text-red-700 dark:text-red-400 font-semibold flex items-center gap-1' : ''}>
                              {overdue && <Clock className="w-3 h-3 shrink-0" />}
                              Due: {item.expectedReturnTime} {overdue ? '(Overdue)' : ''}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status Indicator */}
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        {isReturned ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            Returned
                          </span>
                        ) : overdue ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300 border border-red-300 dark:border-red-700 animate-pulse">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                            Overdue
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            <KeyRound className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                            Issued &amp; Active
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-5 text-end">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isReturned && (
                            <>
                              {!overdue && item.status !== 'Overdue' && (
                                <button
                                  type="button"
                                  onClick={() => onFlagOverdue(item.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 rounded-md whitespace-nowrap transition-colors"
                                  title="Flag key as overdue"
                                >
                                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  Flag Overdue
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onReturnKey(item.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 rounded-md whitespace-nowrap transition-colors font-semibold"
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                Mark Returned
                              </button>
                            </>
                          )}
                          {isReturned && (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-mono">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              Cleared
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

      {/* Sign Out Key / Asset Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="issue-key-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="issue-key-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Sign Out Physical Key or Equipment
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Track custody for specific staff members or contractors
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Custodian Type Selector */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Custodian Role *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHolderType('Staff');
                      setHolderName('');
                      setLinkedRef('');
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-colors ${
                      holderType === 'Staff'
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    Staff Member
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHolderType('Contractor');
                      setHolderName('');
                      setLinkedRef('');
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-colors ${
                      holderType === 'Contractor'
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-600 text-amber-800 dark:text-amber-300 ring-1 ring-amber-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <HardHat className="w-3.5 h-3.5" />
                    Contractor
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHolderType('Visitor');
                      setHolderName('');
                      setLinkedRef('');
                    }}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-colors ${
                      holderType === 'Visitor'
                        ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-600 text-purple-700 dark:text-purple-300 ring-1 ring-purple-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Visitor / Guest
                  </button>
                </div>
              </div>

              {/* Quick Select from Registered Directory */}
              {holderType === 'Staff' && staff.length > 0 && (
                <div>
                  <label htmlFor="quick-staff-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Select Registered Staff Member
                  </label>
                  <select
                    id="quick-staff-select"
                    onChange={(e) => handleSelectStaff(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      -- Choose a Staff Member from Directory --
                    </option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} · {s.role} ({s.department}) - Ext {s.extension}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {holderType === 'Contractor' && contractors.length > 0 && (
                <div>
                  <label htmlFor="quick-contractor-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Select Registered Contractor
                  </label>
                  <select
                    id="quick-contractor-select"
                    onChange={(e) => handleSelectContractor(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      -- Choose an Approved Contractor --
                    </option>
                    {contractors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.contractorName} · {c.company} ({c.trade})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {holderType === 'Visitor' && visitors.filter((v) => v.status === 'Checked In').length > 0 && (
                <div>
                  <label htmlFor="quick-visitor-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Select Checked-In Visitor
                  </label>
                  <select
                    id="quick-visitor-select"
                    onChange={(e) => handleSelectVisitor(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      -- Choose a Checked-In Visitor --
                    </option>
                    {visitors
                      .filter((v) => v.status === 'Checked In')
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.fullName} · {v.badgeCode} ({v.company})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Custodian Name & Linked Ref */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="key-holder-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Custodian Full Name *
                  </label>
                  <input
                    id="key-holder-name"
                    required
                    maxLength={120}
                    type="text"
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    placeholder="e.g. Jordan Reyes"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="key-linked-ref" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Badge / Dept / Company Ref
                  </label>
                  <input
                    id="key-linked-ref"
                    maxLength={64}
                    type="text"
                    value={linkedRef}
                    onChange={(e) => setLinkedRef(e.target.value)}
                    placeholder="Ext 4102 / Apex Elevators"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {/* Asset Code & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="key-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Key / Asset Code *
                  </label>
                  <input
                    id="key-code"
                    required
                    maxLength={40}
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="KEY-SRV-01 / KEY-MDF"
                    className="w-full px-3 py-2 text-xs font-mono uppercase bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="key-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Asset Category *
                  </label>
                  <select
                    id="key-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as KeyAssetCategory)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Physical Key">Physical Key (Door, Safe, Plant)</option>
                    <option value="RFID Access Card">RFID Access Card / Fob</option>
                    <option value="Loaner Equipment">Loaner Equipment (Laptop, Adapter)</option>
                    <option value="Parking Pass">Parking Bay Pass</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label htmlFor="key-label" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Item Description *
                </label>
                <input
                  id="key-label"
                  required
                  maxLength={140}
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Master Server Room Key (North Wing Rack)"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Expected Return Time with Presets */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="key-due-time" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Expected Return Time *
                  </label>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="text-slate-400">Presets:</span>
                    <button
                      type="button"
                      onClick={() => handleSetDuePreset(60)}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
                    >
                      +1h
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetDuePreset(120)}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
                    >
                      +2h
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpectedReturnTime('17:00')}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
                    >
                      17:00
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpectedReturnTime('18:30')}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
                    >
                      18:30
                    </button>
                  </div>
                </div>
                <input
                  id="key-due-time"
                  required
                  type="time"
                  value={expectedReturnTime}
                  onChange={(e) => setExpectedReturnTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Custody Notes */}
              <div>
                <label htmlFor="key-notes-field" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Custody Notes / Security Verification
                </label>
                <textarea
                  id="key-notes-field"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key ring #2 attached. Chiller maintenance escort verified."
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-2xs font-semibold"
                >
                  Record Key Sign-Out
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
