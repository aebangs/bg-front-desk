import {
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ImagePlus,
  LayoutTemplate,
  Lock,
  Presentation,
  Printer,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { buildCompanyCsvBanner, downloadCsv } from '../lib/csvExport';
import {
  AccessProfile,
  CompanyProfile,
  ContractorRecord,
  Delivery,
  DeskTask,
  FacilityTicket,
  KeyLedgerItem,
  MusterSession,
  ReportKind,
  Room,
  ScannedDocument,
  StaffMember,
  Visitor,
} from '../types/frontdesk';
import { BgLogo } from './BgLogo';
import { DeveloperFooter } from './DeveloperFooter';

interface CompanyAndReportsViewProps {
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  isSuperAdmin: boolean;
  visitors: Visitor[];
  deliveries: Delivery[];
  documents: ScannedDocument[];
  tasks: DeskTask[];
  rooms: Room[];
  keysLedger?: KeyLedgerItem[];
  contractors?: ContractorRecord[];
  facilityTickets?: FacilityTicket[];
  musterSessions?: MusterSession[];
  staff?: StaffMember[];
  initialReportKind?: ReportKind;
  onSaveCompanyProfile: (profile: CompanyProfile) => Promise<void> | void;
  onSwitchToSuperAdmin?: () => void;
  onOpenPresentation?: () => void;
  onExportComplete?: (message: string) => void;
}

const INPUT_CLS =
  'w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 dark:disabled:bg-slate-800/50 disabled:text-slate-500 disabled:cursor-not-allowed';

const LABEL_CLS = 'block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1';

const REPORT_TITLES: Record<ReportKind, string> = {
  'mail-all': 'Complete Mail & Parcel Register',
  'mail-incoming': 'Incoming Mail & Deliveries Report',
  'mail-outgoing': 'Outgoing Mail & Dispatch Report',
  'mail-applications': 'Job Seeker Application Files Register',
  visitors: 'Visitor Log & Security Clearance Report',
  tasks: 'Front Desk Task Manager Report',
  documents: 'Scanned Documents Vault Register',
  keys: 'Key, Access Card & Equipment Custody Report',
  contractors: 'Contractor Compliance & Safety Inductions Report',
  muster: 'Emergency Muster Evacuation & Roll-Call Audit',
  facilities: 'Facility Tickets & Maintenance Summary',
  operations: 'Executive Front Desk Operations Summary',
};

async function rasterizeLogoToPngDataUrl(file: File): Promise<string> {
  const reader = new FileReader();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Invalid or unsupported image file.'));
    img.src = dataUrl;
  });

  const maxSide = 360;
  const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
  const width = Math.max(32, Math.round((img.width || maxSide) * scale));
  const height = Math.max(32, Math.round((img.height || maxSide) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable to process logo.');
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const pngUrl = canvas.toDataURL('image/png');
  if (pngUrl.length > 340000) {
    return canvas.toDataURL('image/webp', 0.82);
  }
  return pngUrl;
}

async function rasterizeLetterheadToDataUrl(
  file: File,
  targetOrientation: 'portrait' | 'landscape'
): Promise<string> {
  const reader = new FileReader();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read letterhead file.'));
    reader.readAsDataURL(file);
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Invalid or unsupported image file.'));
    img.src = dataUrl;
  });

  const maxW = targetOrientation === 'landscape' ? 1400 : 1100;
  const maxH = 500;
  const scale = Math.min(1, maxW / Math.max(img.width || maxW, 1), maxH / Math.max(img.height || maxH, 1));
  const width = Math.max(64, Math.round((img.width || maxW) * scale));
  const height = Math.max(32, Math.round((img.height || maxH) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable to process letterhead.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let outputUrl = canvas.toDataURL('image/png');
  if (outputUrl.length > 330000) {
    outputUrl = canvas.toDataURL('image/jpeg', 0.85);
  }
  if (outputUrl.length > 330000) {
    outputUrl = canvas.toDataURL('image/jpeg', 0.72);
  }
  if (outputUrl.length > 340000) {
    outputUrl = canvas.toDataURL('image/webp', 0.65);
  }
  return outputUrl;
}

export function CompanyAndReportsView({
  companyProfile,
  activeProfile,
  isSuperAdmin,
  visitors,
  deliveries,
  documents,
  tasks,
  rooms,
  keysLedger = [],
  contractors = [],
  facilityTickets = [],
  musterSessions = [],
  staff = [],
  initialReportKind = 'mail-all',
  onSaveCompanyProfile,
  onSwitchToSuperAdmin,
  onOpenPresentation,
  onExportComplete,
}: CompanyAndReportsViewProps) {
  const { t, tStatus } = useI18n();
  const [form, setForm] = useState<CompanyProfile>(companyProfile);
  const [saving, setSaving] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [portraitLetterheadError, setPortraitLetterheadError] = useState<string | null>(null);
  const [landscapeLetterheadError, setLandscapeLetterheadError] = useState<string | null>(null);
  const [letterheadSpanFullWidth, setLetterheadSpanFullWidth] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);
  const [showContactStrip, setShowContactStrip] = useState(true);
  const [savedBanner, setSavedBanner] = useState(false);
  const [reportKind, setReportKind] = useState<ReportKind>(initialReportKind);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(
    ['keys', 'contractors', 'muster', 'facilities', 'visitors', 'mail-all', 'mail-incoming', 'mail-outgoing', 'mail-applications'].includes(initialReportKind)
      ? 'landscape'
      : 'portrait'
  );

  const canEditCompany = isSuperAdmin || activeProfile.role === 'Super Admin' || activeProfile.role === 'Admin Assistant';

  useEffect(() => {
    const isWide = ['keys', 'contractors', 'muster', 'facilities', 'visitors', 'mail-all', 'mail-incoming', 'mail-outgoing', 'mail-applications'].includes(reportKind);
    setOrientation(isWide ? 'landscape' : 'portrait');
  }, [reportKind]);

  useEffect(() => {
    setForm(companyProfile);
  }, [companyProfile]);

  useEffect(() => {
    setReportKind(initialReportKind);
  }, [initialReportKind]);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!canEditCompany) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    if (!file.type.startsWith('image/')) {
      setLogoError('Please select a PNG, JPEG, WebP, or SVG image file.');
      return;
    }
    try {
      const normalized = await rasterizeLogoToPngDataUrl(file);
      setForm((prev) => ({ ...prev, logoDataUrl: normalized }));
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Unable to load logo image.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePortraitLetterheadUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!canEditCompany) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setPortraitLetterheadError(null);
    if (!file.type.startsWith('image/')) {
      setPortraitLetterheadError('Please select a PNG, JPEG, or WebP image file.');
      return;
    }
    try {
      const normalized = await rasterizeLetterheadToDataUrl(file, 'portrait');
      setForm((prev) => ({ ...prev, portraitLetterheadUrl: normalized }));
    } catch (err) {
      setPortraitLetterheadError(err instanceof Error ? err.message : 'Unable to load portrait letterhead.');
    } finally {
      e.target.value = '';
    }
  };

  const handleLandscapeLetterheadUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!canEditCompany) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setLandscapeLetterheadError(null);
    if (!file.type.startsWith('image/')) {
      setLandscapeLetterheadError('Please select a PNG, JPEG, or WebP image file.');
      return;
    }
    try {
      const normalized = await rasterizeLetterheadToDataUrl(file, 'landscape');
      setForm((prev) => ({ ...prev, landscapeLetterheadUrl: normalized }));
    } catch (err) {
      setLandscapeLetterheadError(err instanceof Error ? err.message : 'Unable to load landscape letterhead.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEditCompany || !form.companyName.trim()) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      await onSaveCompanyProfile({
        companyName: form.companyName.trim().slice(0, 160),
        tagline: form.tagline.trim().slice(0, 200),
        logoDataUrl: form.logoDataUrl,
        portraitLetterheadUrl: form.portraitLetterheadUrl || '',
        landscapeLetterheadUrl: form.landscapeLetterheadUrl || '',
        registrationNumber: form.registrationNumber.trim().slice(0, 100),
        address: form.address.trim().slice(0, 300),
        phone: form.phone.trim().slice(0, 64),
        email: form.email.trim().slice(0, 200),
        website: form.website.trim().slice(0, 240),
      });
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const scopedDeliveries = useMemo(() => {
    if (reportKind === 'mail-incoming') {
      return deliveries.filter((d) => d.direction !== 'Outgoing');
    }
    if (reportKind === 'mail-outgoing') {
      return deliveries.filter((d) => d.direction === 'Outgoing');
    }
    if (reportKind === 'mail-applications') {
      return deliveries.filter(
        (d) => d.isJobApplication || d.packageType === 'Application File'
      );
    }
    return deliveries;
  }, [deliveries, reportKind]);

  const handleExportReportCsv = () => {
    const title = REPORT_TITLES[reportKind];
    const preamble = buildCompanyCsvBanner(form, title);

    if (
      reportKind === 'mail-all' ||
      reportKind === 'mail-incoming' ||
      reportKind === 'mail-outgoing' ||
      reportKind === 'mail-applications'
    ) {
      const headers = [
        'Reference Code',
        'Ref Mode',
        'Direction',
        'Subject',
        'Type',
        'Sender / Originator',
        'Recipient / Destination',
        'Department',
        'Dept In-Charge',
        'Applicant Name',
        'Position Applied',
        'Tracking Code',
        'Bay / Tray',
        'Time',
        'Status',
        'Notes',
      ];
      const rows = scopedDeliveries.map((d) => [
        d.referenceCode || d.trackingCode,
        d.referenceMode || 'Auto',
        d.direction || 'Incoming',
        d.subject,
        d.packageType,
        d.sender,
        d.recipientName,
        d.department,
        d.departmentLeadName,
        d.applicantName ?? '',
        d.positionApplied ?? '',
        d.trackingCode,
        d.storageBay,
        d.arrivedAt,
        d.status,
        d.notes ?? '',
      ]);
      downloadCsv(`${reportKind}-report.csv`, headers, rows, preamble);
      onExportComplete?.(`Exported "${title}" with company letterhead to CSV.`);
      return;
    }

    if (reportKind === 'keys') {
      const headers = ['Asset Code', 'Category', 'Item Name', 'Holder Type', 'Holder Name', 'Status', 'Expected Return', 'Notes'];
      const rows = keysLedger.map((k) => [k.code, k.category, k.label, k.holderType, k.holderName, k.status, k.expectedReturnTime, k.notes ?? '']);
      downloadCsv('keys-ledger-report.csv', headers, rows, preamble);
      onExportComplete?.('Exported Keys & Assets Report to CSV.');
      return;
    }
    if (reportKind === 'contractors') {
      const headers = ['Contractor Name', 'Company', 'COI Expiry', 'Safety Induction Signed', 'Status', 'Phone'];
      const rows = contractors.map((c) => [c.contractorName, c.company, c.insuranceExpiry, c.inductionPassed ? 'Yes' : 'No', c.status, c.phone]);
      downloadCsv('contractors-report.csv', headers, rows, preamble);
      onExportComplete?.('Exported Contractors Report to CSV.');
      return;
    }
    if (reportKind === 'muster') {
      const headers = ['Session ID', 'Status', 'Total Expected', 'Accounted Count', 'Missing Names', 'Started At'];
      const rows = musterSessions.map((m) => [m.id, m.status, m.totalExpected, m.accountedIds.length, m.missingNames.join('; '), m.startedAtLabel]);
      downloadCsv('emergency-muster-report.csv', headers, rows, preamble);
      onExportComplete?.('Exported Emergency Muster Report to CSV.');
      return;
    }
    if (reportKind === 'facilities') {
      const headers = ['Ticket ID', 'Category', 'Priority', 'Location', 'Title', 'Assigned To', 'Status', 'Notes'];
      const rows = facilityTickets.map((ft) => [ft.id, ft.category, ft.priority, ft.location, ft.title, ft.assignedTo, ft.status, ft.notes ?? '']);
      downloadCsv('facility-tickets-report.csv', headers, rows, preamble);
      onExportComplete?.('Exported Facility Tickets Report to CSV.');
      return;
    }

    if (reportKind === 'visitors') {
      const headers = [
        'Badge Code',
        'Full Name',
        'Organization',
        'Purpose',
        'Host',
        'NDA',
        'Expected',
        'Check-In',
        'Check-Out',
        'Status',
      ];
      const rows = visitors.map((v) => [
        v.badgeCode,
        v.fullName,
        v.company,
        v.purpose,
        v.hostName,
        v.ndaSigned ? 'Verified' : 'Pending',
        v.expectedTime,
        v.checkInTime ?? '',
        v.checkOutTime ?? '',
        v.autoCheckedOut ? 'Auto-Checked Out' : v.status,
      ]);
      downloadCsv('visitor-log-report.csv', headers, rows, preamble);
      onExportComplete?.('Exported Visitor Log Report with company letterhead to CSV.');
      return;
    }

    if (reportKind === 'tasks') {
      const headers = ['Task ID', 'Title', 'Category', 'Priority', 'Department', 'Assignee', 'Due', 'Status'];
      const rows = tasks.map((t) => [
        t.id,
        t.title,
        t.category,
        t.priority,
        t.department,
        t.assigneeName,
        t.dueTime,
        t.status,
      ]);
      downloadCsv('task-manager-report.csv', headers, rows, preamble);
      onExportComplete?.('Exported Task Manager Report with company letterhead to CSV.');
      return;
    }

    if (reportKind === 'documents') {
      const headers = ['Reference Code', 'Title', 'Category', 'Department', 'Source', 'File Name', 'Linked Ref', 'Scanned At', 'Uploaded By'];
      const rows = documents.map((docItem) => [
        docItem.referenceCode,
        docItem.title,
        docItem.category,
        docItem.department,
        docItem.sourceMethod,
        docItem.fileName,
        docItem.linkedRef ?? '',
        docItem.scannedAt,
        docItem.uploadedBy,
      ]);
      downloadCsv('scanned-documents-register.csv', headers, rows, preamble);
      onExportComplete?.('Exported Scanned Documents Register with company letterhead to CSV.');
      return;
    }

    const headers = ['Operational Metric', 'Value', 'Notes'];
    const rows = [
      ['Visitors Checked In', visitors.filter((v) => v.status === 'Checked In').length, 'Currently on site'],
      ['Total Visitors Logged', visitors.length, 'Expected, active & checked out'],
      ['Incoming Mail Items', deliveries.filter((d) => d.direction !== 'Outgoing').length, 'Inbound parcels, mail & applications'],
      ['Outgoing Dispatches', deliveries.filter((d) => d.direction === 'Outgoing').length, 'Outbound mail & couriers'],
      ['Job Seeker Application Files', deliveries.filter((d) => d.isJobApplication || d.packageType === 'Application File').length, 'Candidate dossiers received'],
      ['Scanned Documents Vault', documents.length, 'Archived online scans & PDFs'],
      ['Open Admin Tasks', tasks.filter((t) => t.status !== 'Completed').length, 'Pending or in progress'],
      ['Available Rooms', rooms.filter((r) => r.status === 'Available').length, `Out of ${rooms.length} spaces`],
    ];
    downloadCsv('operations-summary-report.csv', headers, rows, preamble);
    onExportComplete?.('Exported Executive Operations Summary with company letterhead to CSV.');
  };

  const generatedAtLabel = useMemo(
    () =>
      new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [reportKind, form]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Custom Company Profile & Logo Editor (Super Admin Only) */}
        <section className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Building2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t('companyBrandingTitle')}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('superAdminOnlyBanner')}
                </p>
              </div>
            </div>
            {canEditCompany ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded shrink-0">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                {t('superAdminActiveBadge')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded shrink-0">
                <Lock className="w-3 h-3" aria-hidden="true" />
                {t('superAdminOnlyBanner')}
              </span>
            )}
          </div>

          {!canEditCompany && (
            <div className="mx-5 mt-4 p-3 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isSuperAdmin
                    ? `${t('superAdminOnlyBanner')} (${tStatus(activeProfile.role)})`
                    : t('superAdminOnlyBanner')}
                </span>
              </div>
              {isSuperAdmin && onSwitchToSuperAdmin && (
                <button
                  type="button"
                  onClick={onSwitchToSuperAdmin}
                  className="px-2.5 py-1 text-[11px] font-medium text-white bg-amber-700 hover:bg-amber-800 rounded transition-colors"
                >
                  {t('switchToSuperAdmin')}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSave} className="p-5 space-y-4">
            <div className="flex items-center gap-4 p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg">
              <BgLogo
                className="w-14 h-14 shrink-0"
                logoDataUrl={form.logoDataUrl}
                alt={form.companyName || 'Company logo'}
              />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                  {form.logoDataUrl ? 'Custom Company Logo Active' : 'Default Monogram Logo'}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <label
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors ${
                      canEditCompany
                        ? 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border-blue-200 dark:border-blue-800 cursor-pointer'
                        : 'text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-70'
                    }`}
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    Upload Logo
                    <input
                      type="file"
                      disabled={!canEditCompany}
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>

                  {form.logoDataUrl && canEditCompany && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: '' }))}
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {logoError && (
              <p className="text-xs text-red-600 dark:text-red-400">{logoError}</p>
            )}

            {/* Custom Letterheads Setup (Portrait & Landscape A4) */}
            <div className="space-y-3 pt-1 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <LayoutTemplate className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Custom A4 Letterheads
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Upload bespoke headers. When active, reports use the letterhead spanning A4 and omit the company logo.
                  </p>
                </div>
              </div>

              {/* Portrait Letterhead (for Portrait A4 reports) */}
              <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Portrait A4 Letterhead
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    210mm Width
                  </span>
                </div>

                {form.portraitLetterheadUrl ? (
                  <div className="space-y-2">
                    <div className="relative border border-slate-200 dark:border-slate-700 rounded overflow-hidden bg-white max-h-24">
                      <img
                        src={form.portraitLetterheadUrl}
                        alt="Portrait Letterhead Preview"
                        className="w-full h-24 object-cover object-top"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        Active on Portrait Reports
                      </span>
                      {canEditCompany && (
                        <div className="flex items-center gap-2">
                          <label className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer">
                            Replace
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={handlePortraitLetterheadUpload}
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setForm((prev) => ({ ...prev, portraitLetterheadUrl: '' }))}
                            className="text-red-700 dark:text-red-400 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                      No portrait letterhead (standard logo &amp; contact info will be used)
                    </span>
                    <label
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors ${
                        canEditCompany
                          ? 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border-blue-200 dark:border-blue-800 cursor-pointer shrink-0'
                          : 'text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-70 shrink-0'
                      }`}
                    >
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Upload Portrait
                      <input
                        type="file"
                        disabled={!canEditCompany}
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handlePortraitLetterheadUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                )}
                {portraitLetterheadError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{portraitLetterheadError}</p>
                )}
              </div>

              {/* Landscape Letterhead (for Landscape A4 reports) */}
              <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Landscape A4 Letterhead
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    297mm Width
                  </span>
                </div>

                {form.landscapeLetterheadUrl ? (
                  <div className="space-y-2">
                    <div className="relative border border-slate-200 dark:border-slate-700 rounded overflow-hidden bg-white max-h-24">
                      <img
                        src={form.landscapeLetterheadUrl}
                        alt="Landscape Letterhead Preview"
                        className="w-full h-24 object-cover object-top"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        Active on Landscape Reports
                      </span>
                      {canEditCompany && (
                        <div className="flex items-center gap-2">
                          <label className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer">
                            Replace
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={handleLandscapeLetterheadUpload}
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setForm((prev) => ({ ...prev, landscapeLetterheadUrl: '' }))}
                            className="text-red-700 dark:text-red-400 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                      No landscape letterhead (standard logo &amp; contact info will be used)
                    </span>
                    <label
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors ${
                        canEditCompany
                          ? 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border-blue-200 dark:border-blue-800 cursor-pointer shrink-0'
                          : 'text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-70 shrink-0'
                      }`}
                    >
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Upload Landscape
                      <input
                        type="file"
                        disabled={!canEditCompany}
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLandscapeLetterheadUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                )}
                {landscapeLetterheadError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{landscapeLetterheadError}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="comp-name" className={LABEL_CLS}>
                Company Name *
              </label>
              <input
                id="comp-name"
                required
                disabled={!canEditCompany}
                maxLength={160}
                type="text"
                value={form.companyName}
                onChange={(e) => setForm((prev) => ({ ...prev, companyName: e.target.value }))}
                placeholder="Acme Global Holdings Ltd."
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="comp-tagline" className={LABEL_CLS}>
                Tagline / Division
              </label>
              <input
                id="comp-tagline"
                disabled={!canEditCompany}
                maxLength={200}
                type="text"
                value={form.tagline}
                onChange={(e) => setForm((prev) => ({ ...prev, tagline: e.target.value }))}
                placeholder="Corporate Headquarters & Reception"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="comp-reg" className={LABEL_CLS}>
                Registration / Tax Number
              </label>
              <input
                id="comp-reg"
                disabled={!canEditCompany}
                maxLength={100}
                type="text"
                value={form.registrationNumber}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, registrationNumber: e.target.value }))
                }
                placeholder="RC-8849201 / EIN 94-3829102"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="comp-addr" className={LABEL_CLS}>
                Registered Address
              </label>
              <textarea
                id="comp-addr"
                disabled={!canEditCompany}
                rows={2}
                maxLength={300}
                value={form.address}
                onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                placeholder="450 Market Street, Suite 400, San Francisco, CA"
                className={`${INPUT_CLS} resize-none`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="comp-phone" className={LABEL_CLS}>
                  Contact Phone
                </label>
                <input
                  id="comp-phone"
                  disabled={!canEditCompany}
                  maxLength={64}
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="+1 (415) 555-0140"
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label htmlFor="comp-email" className={LABEL_CLS}>
                  Contact Email
                </label>
                <input
                  id="comp-email"
                  disabled={!canEditCompany}
                  maxLength={200}
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="desk@company.com"
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div>
              <label htmlFor="comp-web" className={LABEL_CLS}>
                Website
              </label>
              <input
                id="comp-web"
                disabled={!canEditCompany}
                maxLength={240}
                type="text"
                value={form.website}
                onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
                placeholder="https://company.com"
                className={INPUT_CLS}
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              {savedBanner ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Saved to cloud
                </span>
              ) : (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  {canEditCompany ? 'Synced across reports & badges' : 'Super Admin privilege required'}
                </span>
              )}

              <button
                type="submit"
                disabled={saving || !canEditCompany}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                {saving ? t('statusSyncing') : t('saveCompanyInfo')}
              </button>
            </div>
          </form>
        </section>

        {/* Report Generator & Live Print Preview with Logo Watermark Background */}
        <section className="xl:col-span-8 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <FileSpreadsheet className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <label htmlFor="report-kind-select" className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {t('printableReportsTitle')}:
              </label>
              <select
                id="report-kind-select"
                value={reportKind}
                onChange={(e) => setReportKind(e.target.value as ReportKind)}
                className="px-3 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="mail-all">Complete Mail &amp; Parcel Register</option>
                <option value="mail-incoming">Incoming Mail Report</option>
                <option value="mail-outgoing">Outgoing Mail Dispatch Report</option>
                <option value="mail-applications">Job Seeker Application Files Register</option>
                <option value="visitors">Visitor Log Report</option>
                <option value="keys">Key, Access Card &amp; Equipment Custody</option>
                <option value="contractors">Contractor Compliance &amp; Induction</option>
                <option value="muster">Emergency Muster Roll-Call Audit</option>
                <option value="facilities">Facility Tickets &amp; Maintenance</option>
                <option value="tasks">Task Manager Report</option>
                <option value="documents">Scanned Documents Vault Register</option>
                <option value="operations">Executive Operations Summary</option>
              </select>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setOrientation('portrait')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                    orientation === 'portrait'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Portrait A4
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('landscape')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                    orientation === 'landscape'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Landscape A4
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {onOpenPresentation && (
                <button
                  type="button"
                  onClick={onOpenPresentation}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Presentation className="w-3.5 h-3.5" aria-hidden="true" />
                  Top Management Deck (.pptx)
                </button>
              )}
              <button
                type="button"
                onClick={handleExportReportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {t('downloadCsv')}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg transition-colors"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                {t('printSavePdf')}
              </button>
            </div>
          </div>

          {/* Printable Report Canvas with Logo Watermark Background & A4 Sizing */}
          <div
            id="printable-report"
            className={`relative overflow-hidden bg-white text-slate-900 border border-slate-200 rounded-xl p-8 shadow-xs mx-auto ${
              orientation === 'landscape' ? 'report-landscape max-w-5xl' : 'report-portrait max-w-3xl'
            }`}
            style={{
              width: orientation === 'landscape' ? '297mm' : '210mm',
              minHeight: orientation === 'landscape' ? '210mm' : '297mm',
            }}
          >
            {/* Company Logo Watermark Background */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0 overflow-hidden"
            >
              {form.logoDataUrl ? (
                <img
                  src={form.logoDataUrl}
                  alt=""
                  className="w-80 h-80 sm:w-96 sm:h-96 object-contain opacity-[0.07]"
                />
              ) : (
                <BgLogo className="w-80 h-80 sm:w-96 sm:h-96 opacity-[0.06]" />
              )}
            </div>

            <div className="relative z-10 space-y-6">
              {/* Report Header: Respective Landscape/Portrait Letterhead spanning A4 without logo, or Fallback to Company Logo & Details */}
              {(() => {
                const activeLetterhead =
                  orientation === 'landscape'
                    ? form.landscapeLetterheadUrl
                    : form.portraitLetterheadUrl;
                const hasLetterhead = Boolean(activeLetterhead && activeLetterhead.trim() !== '');

                if (hasLetterhead) {
                  return (
                    <header className="-mx-8 -mt-8 mb-4 letterhead-span-a4 overflow-hidden border-b-2 border-slate-900 bg-white">
                      <img
                        src={activeLetterhead}
                        alt={`${form.companyName || 'Company'} ${orientation === 'landscape' ? 'Landscape' : 'Portrait'} Letterhead`}
                        className="w-full h-auto max-h-56 object-cover object-top block"
                      />
                    </header>
                  );
                }

                return (
                  <header className="border-b-2 border-slate-900 pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <BgLogo
                        className="w-14 h-14 shrink-0"
                        logoDataUrl={form.logoDataUrl}
                        alt={form.companyName || 'Company Logo'}
                      />
                      <div>
                        <h3 className="font-display text-xl font-bold text-slate-900 tracking-tight">
                          {form.companyName || 'bg Front Desk'}
                        </h3>
                        {form.tagline && (
                          <p className="text-xs font-medium text-slate-600 mt-0.5">{form.tagline}</p>
                        )}
                        {form.registrationNumber && (
                          <p className="font-mono text-[11px] text-slate-600 mt-1">
                            Reg. No: {form.registrationNumber}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 sm:text-right space-y-0.5 max-w-xs">
                      {form.address && <div className="font-medium text-slate-800">{form.address}</div>}
                      <div className="flex sm:justify-end gap-2 flex-wrap">
                        {form.phone && <span>Tel: {form.phone}</span>}
                        {form.email && <span>{form.email}</span>}
                      </div>
                      {form.website && <div className="text-blue-700">{form.website}</div>}
                    </div>
                  </header>
                );
              })()}

              {/* Report Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/90 border border-slate-200 rounded-lg px-4 py-3">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-blue-700 font-semibold">
                    Official Operations Report
                  </div>
                  <div className="font-display text-base font-bold text-slate-900">
                    {REPORT_TITLES[reportKind]}
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 sm:text-right font-mono">
                  <div>Generated: {generatedAtLabel}</div>
                  <div>
                    Prepared by: {activeProfile.userName} ({activeProfile.role})
                  </div>
                </div>
              </div>

              {/* Report Table Body */}
              {(reportKind === 'mail-all' ||
                reportKind === 'mail-incoming' ||
                reportKind === 'mail-outgoing' ||
                reportKind === 'mail-applications') && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Ref Code</th>
                        <th className="py-2 px-3">Dir</th>
                        <th className="py-2 px-3">Subject &amp; Details</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3">Parties / Dept</th>
                        <th className="py-2 px-3">Time</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {scopedDeliveries.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            No mail records match this report category.
                          </td>
                        </tr>
                      ) : (
                        scopedDeliveries.map((d) => (
                          <tr key={d.id}>
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {d.referenceCode || d.trackingCode}
                              <div className="text-[10px] font-normal text-slate-500">
                                {d.referenceMode || 'Auto'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-medium whitespace-nowrap">
                              {d.direction || 'Incoming'}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">{d.subject}</div>
                              {(d.isJobApplication || d.packageType === 'Application File') &&
                                (d.applicantName || d.positionApplied) && (
                                  <div className="text-[11px] text-blue-800 mt-0.5">
                                    Candidate: {d.applicantName || d.sender}
                                    {d.positionApplied ? ` · Role: ${d.positionApplied}` : ''}
                                  </div>
                                )}
                              <div className="text-[11px] text-slate-500">
                                {d.carrier} · Track: {d.trackingCode} · Bay: {d.storageBay}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">{d.packageType}</td>
                            <td className="py-2.5 px-3">
                              <div>From: {d.sender}</div>
                              <div className="text-slate-600">
                                To: {d.recipientName} ({d.department})
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono whitespace-nowrap">{d.arrivedAt}</td>
                            <td className="py-2.5 px-3 font-medium whitespace-nowrap">{d.status}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'visitors' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Badge</th>
                        <th className="py-2 px-3">Visitor</th>
                        <th className="py-2 px-3">Purpose</th>
                        <th className="py-2 px-3">Host</th>
                        <th className="py-2 px-3">Times</th>
                        <th className="py-2 px-3">NDA</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visitors.map((v) => (
                        <tr key={v.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{v.badgeCode}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">{v.fullName}</div>
                            <div className="text-[11px] text-slate-500">{v.company}</div>
                          </td>
                          <td className="py-2.5 px-3">{v.purpose}</td>
                          <td className="py-2.5 px-3">{v.hostName}</td>
                          <td className="py-2.5 px-3 font-mono">
                            {v.checkInTime ?? v.expectedTime}
                            {v.checkOutTime ? ` – ${v.checkOutTime}` : ''}
                          </td>
                          <td className="py-2.5 px-3">{v.ndaSigned ? 'Verified' : 'Pending'}</td>
                          <td className="py-2.5 px-3 font-medium">
                            {v.autoCheckedOut ? 'Auto-Checked Out' : v.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'tasks' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Task</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Department</th>
                        <th className="py-2 px-3">Assignee</th>
                        <th className="py-2 px-3">Priority</th>
                        <th className="py-2 px-3">Due</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {tasks.map((t) => (
                        <tr key={t.id}>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">{t.title}</div>
                            <div className="text-[11px] text-slate-500">{t.description}</div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{t.category}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{t.department}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{t.assigneeName}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{t.priority}</td>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">{t.dueTime}</td>
                          <td className="py-2.5 px-3 font-medium whitespace-nowrap">{t.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'documents' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Ref Code</th>
                        <th className="py-2 px-3">Document Title</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Department</th>
                        <th className="py-2 px-3">Source</th>
                        <th className="py-2 px-3">Scanned At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {documents.map((docItem) => (
                        <tr key={docItem.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">
                            {docItem.referenceCode}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">{docItem.title}</div>
                            <div className="text-[11px] text-slate-500">{docItem.fileName}</div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{docItem.category}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{docItem.department}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{docItem.sourceMethod}</td>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">{docItem.scannedAt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'keys' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Asset Code</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Item Name</th>
                        <th className="py-2 px-3">Holder / Custodian</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Expected Return</th>
                        <th className="py-2 px-3">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {keysLedger.map((k) => (
                        <tr key={k.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{k.code}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{k.category}</td>
                          <td className="py-2.5 px-3 font-semibold">{k.label}</td>
                          <td className="py-2.5 px-3">
                            <div>{k.holderName}</div>
                            <div className="text-[10px] text-slate-500 uppercase">{k.holderType}</div>
                          </td>
                          <td className="py-2.5 px-3 font-medium whitespace-nowrap">{k.status}</td>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">{k.expectedReturnTime}</td>
                          <td className="py-2.5 px-3 text-slate-600">{k.notes || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'contractors' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Contractor Name</th>
                        <th className="py-2 px-3">Company / Agency</th>
                        <th className="py-2 px-3">COI Expiry</th>
                        <th className="py-2 px-3">Safety Induction</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Contact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {contractors.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5 px-3 font-semibold">{c.contractorName}</td>
                          <td className="py-2.5 px-3">{c.company}</td>
                          <td className="py-2.5 px-3 font-mono">{c.insuranceExpiry}</td>
                          <td className="py-2.5 px-3">
                            {c.inductionPassed ? 'Signed & Verified' : 'Pending'}
                          </td>
                          <td className="py-2.5 px-3 font-medium">{c.status}</td>
                          <td className="py-2.5 px-3 font-mono">{c.phone}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'muster' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Drill / Session ID</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Total Expected</th>
                        <th className="py-2 px-3">Accounted Count</th>
                        <th className="py-2 px-3">Missing Names</th>
                        <th className="py-2 px-3">Started At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {musterSessions.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{m.id}</td>
                          <td className="py-2.5 px-3 font-medium">{m.status}</td>
                          <td className="py-2.5 px-3 font-mono">{m.totalExpected}</td>
                          <td className="py-2.5 px-3 font-mono">{m.accountedIds.length}</td>
                          <td className="py-2.5 px-3 text-red-700">{m.missingNames.join(', ') || 'None'}</td>
                          <td className="py-2.5 px-3 font-mono">{m.startedAtLabel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'facilities' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-700">
                        <th className="py-2 px-3">Ticket ID</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Priority</th>
                        <th className="py-2 px-3">Location / Room</th>
                        <th className="py-2 px-3">Title &amp; Notes</th>
                        <th className="py-2 px-3">Assigned To</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {facilityTickets.map((ft) => (
                        <tr key={ft.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{ft.id}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{ft.category}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{ft.priority}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{ft.location}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">{ft.title}</div>
                            <div className="text-[11px] text-slate-500">{ft.notes}</div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{ft.assignedTo}</td>
                          <td className="py-2.5 px-3 font-medium whitespace-nowrap">{ft.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportKind === 'operations' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white/85">
                      <div className="text-[11px] text-slate-500">Visitors On Site</div>
                      <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {visitors.filter((v) => v.status === 'Checked In').length}
                      </div>
                    </div>
                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white/85">
                      <div className="text-[11px] text-slate-500">Incoming / Outgoing Mail</div>
                      <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {deliveries.filter((d) => d.direction !== 'Outgoing').length} /{' '}
                        {deliveries.filter((d) => d.direction === 'Outgoing').length}
                      </div>
                    </div>
                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white/85">
                      <div className="text-[11px] text-slate-500">Scanned Vault Docs</div>
                      <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {documents.length}
                      </div>
                    </div>
                    <div className="p-3.5 border border-slate-200 rounded-lg bg-white/85">
                      <div className="text-[11px] text-slate-500">Open Tasks</div>
                      <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {tasks.filter((t) => t.status !== 'Completed').length}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Company Letterhead Footer + Immutable Developer Contact */}
              <footer className="pt-4 border-t border-slate-200 space-y-2 text-[11px] text-slate-500">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    {form.companyName || 'bg Front Desk'}
                    {form.registrationNumber ? ` · Reg. ${form.registrationNumber}` : ''}
                    {form.address ? ` · ${form.address}` : ''}
                  </div>
                  <div className="font-mono">
                    {form.phone} {form.email ? `· ${form.email}` : ''}
                  </div>
                </div>
                <DeveloperFooter variant="report" />
              </footer>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
