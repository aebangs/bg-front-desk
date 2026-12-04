import {
  AlertTriangle,
  Download,
  HardHat,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { buildCompanyCsvBanner, downloadCsv } from '../lib/csvExport';
import {
  CompanyProfile,
  ContractorComplianceStatus,
  ContractorRecord,
  ReportKind,
} from '../types/frontdesk';

interface ContractorsViewProps {
  contractors: ContractorRecord[];
  companyProfile: CompanyProfile;
  initialSearchQuery?: string;
  onAddContractor: (record: ContractorRecord) => Promise<void> | void;
  onUpdateStatus: (id: string, status: ContractorComplianceStatus) => Promise<void> | void;
  onOpenReport: (kind: ReportKind) => void;
  onExportComplete?: (message: string) => void;
}

type ContractorTab = 'All' | ContractorComplianceStatus;

export function ContractorsView({
  contractors,
  companyProfile,
  initialSearchQuery = '',
  onAddContractor,
  onUpdateStatus,
  onOpenReport,
  onExportComplete,
}: ContractorsViewProps) {
  const { t, tStatus } = useI18n();
  const [tab, setTab] = useState<ContractorTab>('All');
  const [query, setQuery] = useState(initialSearchQuery);
  const [modalOpen, setModalOpen] = useState(false);

  const [contractorName, setContractorName] = useState('');
  const [company, setCompany] = useState('');
  const [trade, setTrade] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [insurancePolicy, setInsurancePolicy] = useState('');
  const [insuranceExpiry, setInsuranceExpiry] = useState('2027-06-30');
  const [inductionPassed, setInductionPassed] = useState(true);
  const [inductionExpiry, setInductionExpiry] = useState('2027-06-30');
  const [workPermitRef, setWorkPermitRef] = useState('');
  const [notes, setNotes] = useState('');

  const counts = useMemo(
    () => ({
      All: contractors.length,
      Compliant: contractors.filter((c) => c.status === 'Compliant').length,
      'Expiring Soon': contractors.filter((c) => c.status === 'Expiring Soon').length,
      Expired: contractors.filter((c) => c.status === 'Expired').length,
      Suspended: contractors.filter((c) => c.status === 'Suspended').length,
    }),
    [contractors]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contractors.filter((c) => {
      if (tab !== 'All' && c.status !== tab) return false;
      if (!q) return true;
      return (
        c.contractorName.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.trade.toLowerCase().includes(q) ||
        c.insurancePolicy.toLowerCase().includes(q) ||
        (c.workPermitRef ?? '').toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q)
      );
    });
  }, [contractors, tab, query]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contractorName.trim() || !company.trim() || !trade.trim()) return;

    const todayIso = new Date().toISOString().slice(0, 10);
    let computedStatus: ContractorComplianceStatus = 'Compliant';
    if (!inductionPassed || insuranceExpiry < todayIso || inductionExpiry < todayIso) {
      computedStatus = 'Expired';
    }

    await onAddContractor({
      id: `con-${Date.now()}`,
      contractorName: contractorName.trim().slice(0, 120),
      company: company.trim().slice(0, 140),
      trade: trade.trim().slice(0, 100),
      phone: phone.trim().slice(0, 40),
      email: email.trim().slice(0, 200),
      insurancePolicy: (insurancePolicy.trim() || 'COI-2026').slice(0, 80),
      insuranceExpiry,
      inductionPassed,
      inductionExpiry,
      workPermitRef: workPermitRef.trim().slice(0, 64) || undefined,
      status: computedStatus,
      notes: notes.trim().slice(0, 500) || undefined,
    });

    setContractorName('');
    setCompany('');
    setTrade('');
    setPhone('');
    setEmail('');
    setInsurancePolicy('');
    setWorkPermitRef('');
    setNotes('');
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'Contractor Name',
      'Firm',
      'Trade',
      'Phone',
      'Email',
      'Insurance COI',
      'COI Expiry',
      'Induction Passed',
      'Induction Expiry',
      'Work Permit',
      'Status',
      'Notes',
    ];
    const rows = filtered.map((c) => [
      c.contractorName,
      c.company,
      c.trade,
      c.phone,
      c.email,
      c.insurancePolicy,
      c.insuranceExpiry,
      c.inductionPassed ? 'Yes' : 'No',
      c.inductionExpiry,
      c.workPermitRef ?? '',
      c.status,
      c.notes ?? '',
    ]);
    downloadCsv(
      'bg-front-desk-contractors.csv',
      headers,
      rows,
      buildCompanyCsvBanner(companyProfile, 'Contractor Compliance & Safety Inductions Registry')
    );
    onExportComplete?.(`Exported ${filtered.length} contractor compliance records to CSV.`);
  };

  const blockedCount = counts.Expired + counts.Suspended;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Cleared &amp; Compliant</div>
          <div className="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {counts.Compliant}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Expiring Soon</div>
          <div className="font-display text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
            {counts['Expiring Soon']}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Expired / Blocked</div>
          <div className="font-display text-2xl font-bold text-red-700 dark:text-red-400 mt-1 tabular-nums">
            {blockedCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered Vendors</div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {counts.All}
          </div>
        </div>
      </section>

      {blockedCount > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
          <span>
            <strong>{blockedCount}</strong> contractor{blockedCount === 1 ? ' has' : 's have'} expired or suspended compliance credentials. Verify updated COI and safety induction before issuing rooftop or restricted zone keys.
          </span>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start overflow-x-auto max-w-full"
          role="tablist"
        >
          {(['All', 'Compliant', 'Expiring Soon', 'Expired', 'Suspended'] as ContractorTab[]).map(
            (itemTab) => {
              const active = tab === itemTab;
              return (
                <button
                  key={itemTab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(itemTab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {itemTab === 'All' ? t('all') : tStatus(itemTab)}{' '}
                  <span className="font-mono tabular-nums text-slate-400 ms-1">
                    {counts[itemTab]}
                  </span>
                </button>
              );
            }
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search contractor, vendor, COI, permit..."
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
            onClick={() => onOpenReport('contractors')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            {t('printReport')}
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Register Contractor
          </button>
        </div>
      </div>

      {/* Registry Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <HardHat className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-2">
              No contractors match the current filter
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Register Contractor
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Contractor &amp; Firm</th>
                  <th className="py-2.5 px-4">Trade / Contact</th>
                  <th className="py-2.5 px-4">Insurance (COI)</th>
                  <th className="py-2.5 px-4">Safety Induction</th>
                  <th className="py-2.5 px-4">{t('status')}</th>
                  <th className="py-2.5 px-5 text-end">Compliance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {item.contractorName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.company}
                        {item.workPermitRef ? ` · Permit ${item.workPermitRef}` : ''}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {item.trade}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.phone || item.email || '—'}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      <div className="text-slate-800 dark:text-slate-200">{item.insurancePolicy}</div>
                      <div className="text-[11px] text-slate-500">Exp: {item.insuranceExpiry}</div>
                    </td>

                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <div
                        className={`inline-flex items-center gap-1 font-medium ${
                          item.inductionPassed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.inductionPassed ? 'Passed' : 'Not Verified'}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                        Exp: {item.inductionExpiry}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          item.status === 'Compliant'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : item.status === 'Expiring Soon'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-red-700 dark:text-red-400'
                        }
                      >
                        {tStatus(item.status)}
                      </span>
                    </td>

                    <td className="py-3 px-5 text-end">
                      <select
                        value={item.status}
                        aria-label={`Compliance status for ${item.contractorName}`}
                        onChange={(e) =>
                          onUpdateStatus(item.id, e.target.value as ContractorComplianceStatus)
                        }
                        className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        <option value="Compliant">{tStatus('Compliant')}</option>
                        <option value="Expiring Soon">{tStatus('Expiring Soon')}</option>
                        <option value="Expired">{tStatus('Expired')}</option>
                        <option value="Suspended">{tStatus('Suspended')}</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Register Contractor Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-contractor-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 id="add-contractor-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Register Contractor &amp; Safety Induction
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contractor Name *
                  </label>
                  <input
                    id="c-name"
                    required
                    maxLength={120}
                    type="text"
                    value={contractorName}
                    onChange={(e) => setContractorName(e.target.value)}
                    placeholder="Kwame Mensah"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="c-firm" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Vendor Firm *
                  </label>
                  <input
                    id="c-firm"
                    required
                    maxLength={140}
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="VoltGrid Electrical"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-trade" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Trade / Scope *
                  </label>
                  <input
                    id="c-trade"
                    required
                    maxLength={100}
                    type="text"
                    value={trade}
                    onChange={(e) => setTrade(e.target.value)}
                    placeholder="Electrical & UPS"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="c-permit" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Work Permit Ref
                  </label>
                  <input
                    id="c-permit"
                    maxLength={64}
                    type="text"
                    value={workPermitRef}
                    onChange={(e) => setWorkPermitRef(e.target.value)}
                    placeholder="WP-2026-512"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Phone
                  </label>
                  <input
                    id="c-phone"
                    maxLength={40}
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0166"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="c-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    id="c-email"
                    maxLength={200}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kwame@voltgrid.io"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-coi" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Insurance Policy (COI) *
                  </label>
                  <input
                    id="c-coi"
                    required
                    maxLength={80}
                    type="text"
                    value={insurancePolicy}
                    onChange={(e) => setInsurancePolicy(e.target.value)}
                    placeholder="COI-VG-88219"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="c-coi-exp" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    COI Expiry Date *
                  </label>
                  <input
                    id="c-coi-exp"
                    required
                    type="date"
                    value={insuranceExpiry}
                    onChange={(e) => setInsuranceExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inductionPassed}
                    onChange={(e) => setInductionPassed(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                  />
                  Site Safety Induction Passed
                </label>

                <div>
                  <label htmlFor="c-ind-exp" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Induction Valid Until
                  </label>
                  <input
                    id="c-ind-exp"
                    type="date"
                    value={inductionExpiry}
                    onChange={(e) => setInductionExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="c-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Compliance Notes
                </label>
                <input
                  id="c-notes"
                  maxLength={500}
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Zone clearance, PPE requirements, etc."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Save Contractor Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
