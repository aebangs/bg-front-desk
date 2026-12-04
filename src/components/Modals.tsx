import {
  CalendarPlus,
  Camera,
  FileUp,
  Mail,
  Printer,
  ScanLine,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Usb,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { compressScanImageDataUrl, runCameraOcrScan } from '../lib/ocrClient';
import {
  dispatchDirectThermalPrinter,
  THERMAL_LABEL_OPTIONS,
  ThermalLabelSize,
  triggerThermalWindowPrint,
} from '../lib/thermalPrint';
import {
  Carrier,
  CompanyProfile,
  Delivery,
  DeliveryStatus,
  MailDirection,
  PackageType,
  ReferenceMode,
  Room,
  StaffMember,
  TaskCategory,
  TaskPriority,
  Visitor,
  VisitorPurpose,
} from '../types/frontdesk';
import { BgLogo } from './BgLogo';
import { DeveloperFooter } from './DeveloperFooter';

const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600';

const SELECT_CLS =
  'w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600';

const LABEL_CLS = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

interface CheckInModalProps {
  open: boolean;
  defaultDurationMins: number;
  staff: StaffMember[];
  onClose: () => void;
  onSubmit: (payload: {
    fullName: string;
    company: string;
    email: string;
    phone: string;
    purpose: VisitorPurpose;
    hostId: string;
    expectedTime: string;
    expectedDurationMins: number;
    checkInImmediately: boolean;
    ndaSigned: boolean;
    notes: string;
    emailHostOnSave?: boolean;
  }) => void;
}

export function CheckInVisitorModal({
  open,
  defaultDurationMins,
  staff,
  onClose,
  onSubmit,
}: CheckInModalProps) {
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState<VisitorPurpose>('Meeting');
  const [hostId, setHostId] = useState(staff[0]?.id ?? '');
  const [expectedTime, setExpectedTime] = useState('10:30');
  const [expectedDurationMins, setExpectedDurationMins] = useState(defaultDurationMins);
  const [checkInImmediately, setCheckInImmediately] = useState(true);
  const [ndaSigned, setNdaSigned] = useState(true);
  const [notes, setNotes] = useState('');
  const [emailHostOnSave, setEmailHostOnSave] = useState(true);

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setExpectedTime(`${hh}:${mm}`);
    setExpectedDurationMins(defaultDurationMins);
    if (!hostId && staff[0]) {
      setHostId(staff[0].id);
    }
  }, [open, hostId, staff, defaultDurationMins]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !company.trim() || !hostId) return;
    onSubmit({
      fullName: fullName.trim().slice(0, 120),
      company: company.trim().slice(0, 120),
      email: (email.trim() || 'guest@visitor.local').slice(0, 200),
      phone: (phone.trim() || '—').slice(0, 40),
      purpose,
      hostId,
      expectedTime,
      expectedDurationMins,
      checkInImmediately,
      ndaSigned,
      notes: notes.trim().slice(0, 500),
      emailHostOnSave,
    });
    setFullName('');
    setCompany('');
    setEmail('');
    setPhone('');
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="checkin-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Check In or Pre-Register Visitor
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="v-name" className={LABEL_CLS}>
                Full Name *
              </label>
              <input
                id="v-name"
                required
                maxLength={120}
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jordan Ellis"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="v-company" className={LABEL_CLS}>
                Organization *
              </label>
              <input
                id="v-company"
                required
                maxLength={120}
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Atelier Systems"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="v-email" className={LABEL_CLS}>
                Email Address
              </label>
              <input
                id="v-email"
                type="email"
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@atelier.co"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="v-phone" className={LABEL_CLS}>
                Mobile Phone
              </label>
              <input
                id="v-phone"
                type="tel"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (415) 555-0192"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="v-purpose" className={LABEL_CLS}>
                Visit Purpose
              </label>
              <select
                id="v-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as VisitorPurpose)}
                className={SELECT_CLS}
              >
                <option value="Meeting">Meeting</option>
                <option value="Interview">Interview</option>
                <option value="Contractor">Contractor</option>
                <option value="Delivery">Delivery</option>
                <option value="Tour">Tour</option>
              </select>
            </div>

            <div>
              <label htmlFor="v-host" className={LABEL_CLS}>
                Host *
              </label>
              <select
                id="v-host"
                value={hostId}
                onChange={(e) => setHostId(e.target.value)}
                className={SELECT_CLS}
              >
                {staff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} ({member.department})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="v-time" className={LABEL_CLS}>
                Scheduled Time
              </label>
              <input
                id="v-time"
                type="time"
                value={expectedTime}
                onChange={(e) => setExpectedTime(e.target.value)}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="v-duration" className={LABEL_CLS}>
                Auto-Checkout Duration
              </label>
              <select
                id="v-duration"
                value={expectedDurationMins}
                onChange={(e) => setExpectedDurationMins(Number(e.target.value))}
                className={`${SELECT_CLS} font-mono`}
              >
                <option value={5}>5 mins (Quick Demo)</option>
                <option value={30}>30 mins</option>
                <option value={60}>60 mins</option>
                <option value={90}>90 mins</option>
                <option value={120}>120 mins</option>
                <option value={180}>180 mins</option>
                <option value={240}>240 mins</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="v-notes" className={LABEL_CLS}>
              Desk Notes / Keycard Assignment
            </label>
            <input
              id="v-notes"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional escort or equipment note"
              className={INPUT_CLS}
            />
          </div>

          <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={checkInImmediately}
                onChange={(e) => setCheckInImmediately(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
              />
              Check in immediately &amp; issue badge
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ndaSigned}
                onChange={(e) => setNdaSigned(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
              />
              NDA signed on file
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400 cursor-pointer">
              <input
                type="checkbox"
                checked={emailHostOnSave}
                onChange={(e) => setEmailHostOnSave(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
              />
              Prepare Gmail notification for host
            </label>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              {checkInImmediately ? 'Issue Badge & Check In' : 'Save Expected Arrival'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface VisitorPassModalProps {
  visitor: Visitor | null;
  companyProfile?: CompanyProfile;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export function VisitorPassModal({
  visitor,
  companyProfile,
  onClose,
  onToast,
}: VisitorPassModalProps) {
  const [labelSize, setLabelSize] = useState<ThermalLabelSize>('80mm');
  const [hardwareStatus, setHardwareStatus] = useState<string | null>(null);
  const [hardwareError, setHardwareError] = useState<string | null>(null);
  const [printingDirect, setPrintingDirect] = useState(false);

  if (!visitor) return null;

  const brandName = companyProfile?.companyName || 'bg Front Desk';

  const handleDirectPrint = async (transport: 'usb' | 'serial') => {
    setPrintingDirect(true);
    setHardwareError(null);
    setHardwareStatus(null);
    try {
      const msg = await dispatchDirectThermalPrinter({
        payload: { kind: 'visitor', visitor },
        companyProfile,
        transport,
      });
      setHardwareStatus(msg);
      onToast?.(msg);
    } catch (err) {
      setHardwareError(
        err instanceof Error ? err.message : 'Unable to connect to thermal printer.'
      );
    } finally {
      setPrintingDirect(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pass-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-xl flex flex-col max-h-[94vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h2 id="pass-modal-title" className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Visitor Badge Pass &amp; Thermal Print
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass preview"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thermal Label Size Selector */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Format:
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {THERMAL_LABEL_OPTIONS.map((opt) => {
              const active = labelSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLabelSize(opt.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-700 text-white border-slate-900 dark:border-blue-700'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-y-auto flex-1 bg-slate-100 dark:bg-slate-950 p-4 flex justify-center">
          <div
            id="printable-visitor-pass"
            className={`relative overflow-hidden p-5 space-y-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xs w-full ${
              labelSize === '58mm'
                ? 'max-w-[240px]'
                : labelSize === '80mm'
                  ? 'max-w-[310px]'
                  : 'max-w-[380px]'
            }`}
          >
            {/* Subtle logo watermark background */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0 overflow-hidden"
            >
              {companyProfile?.logoDataUrl ? (
                <img
                  src={companyProfile.logoDataUrl}
                  alt=""
                  className="w-44 h-44 object-contain opacity-[0.06]"
                />
              ) : (
                <BgLogo className="w-44 h-44 opacity-[0.05]" />
              )}
            </div>

            <div className="relative z-10 space-y-4">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3.5 gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <BgLogo
                      className="w-6 h-6 shrink-0"
                      logoDataUrl={companyProfile?.logoDataUrl}
                      alt={brandName}
                    />
                    <div className="font-display text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase truncate">
                      {brandName} · VISITOR
                    </div>
                  </div>
                  <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                    {visitor.fullName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">{visitor.company}</div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {visitor.badgeCode}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{visitor.purpose}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Host</div>
                  <div className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{visitor.hostName}</div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Check-In &amp; Limit</div>
                  <div className="font-mono text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                    {visitor.checkInTime ?? visitor.expectedTime} ({visitor.expectedDurationMins}m)
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-slate-500">NDA Clearance</div>
                  <div className="mt-0.5 inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {visitor.ndaSigned ? 'Verified' : 'Pending'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-slate-500">Status</div>
                  <div className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {visitor.autoCheckedOut ? 'Auto-Checked Out' : visitor.status}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed space-y-0.5">
                  <div>Display badge visibly while on site. Auto-checkout after {visitor.expectedDurationMins}m.</div>
                  {(companyProfile?.address || companyProfile?.registrationNumber) && (
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[190px]">
                      {companyProfile.registrationNumber ? `${companyProfile.registrationNumber} · ` : ''}
                      {companyProfile.address}
                    </div>
                  )}
                </div>
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 26 26"
                  aria-hidden="true"
                  className="shrink-0 text-slate-900 dark:text-slate-100"
                >
                  <rect x="0" y="0" width="8" height="8" fill="currentColor" />
                  <rect x="2" y="2" width="4" height="4" fill="#ffffff" />
                  <rect x="3" y="3" width="2" height="2" fill="currentColor" />
                  <rect x="18" y="0" width="8" height="8" fill="currentColor" />
                  <rect x="20" y="2" width="4" height="4" fill="#ffffff" />
                  <rect x="21" y="3" width="2" height="2" fill="currentColor" />
                  <rect x="0" y="18" width="8" height="8" fill="currentColor" />
                  <rect x="2" y="20" width="4" height="4" fill="#ffffff" />
                  <rect x="3" y="21" width="2" height="2" fill="currentColor" />
                  <rect x="10" y="2" width="2" height="2" fill="currentColor" />
                  <rect x="14" y="4" width="2" height="4" fill="currentColor" />
                  <rect x="10" y="10" width="6" height="2" fill="currentColor" />
                  <rect x="2" y="11" width="4" height="2" fill="currentColor" />
                  <rect x="18" y="11" width="4" height="4" fill="currentColor" />
                  <rect x="11" y="15" width="4" height="4" fill="currentColor" />
                  <rect x="18" y="18" width="4" height="2" fill="currentColor" />
                  <rect x="22" y="22" width="4" height="4" fill="currentColor" />
                  <rect x="11" y="22" width="5" height="2" fill="currentColor" />
                </svg>
              </div>
              <DeveloperFooter variant="report" />
            </div>
          </div>
        </div>

        {(hardwareStatus || hardwareError) && (
          <div
            className={`px-5 py-2 text-[11px] border-t ${
              hardwareError
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {hardwareError || hardwareStatus}
          </div>
        )}

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={printingDirect}
              onClick={() => handleDirectPrint('usb')}
              title="Direct USB Thermal Printer (ESC/POS)"
              className="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Usb className="w-3.5 h-3.5" aria-hidden="true" />
              USB
            </button>
            <button
              type="button"
              disabled={printingDirect}
              onClick={() => handleDirectPrint('serial')}
              title="Direct Serial Thermal Printer (ESC/POS)"
              className="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Serial
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => triggerThermalWindowPrint(labelSize, 'visitor')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print ({labelSize === 'standard' ? 'Card' : labelSize})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface LogDeliveryModalProps {
  open: boolean;
  staff: StaffMember[];
  nextAutoRefNumber?: number;
  getAuthToken?: () => Promise<string>;
  onClose: () => void;
  onSubmit: (payload: {
    direction: MailDirection;
    referenceMode: ReferenceMode;
    referenceCode: string;
    subject: string;
    sender: string;
    trackingCode: string;
    carrier: Carrier;
    recipientId: string;
    packageType: PackageType;
    isJobApplication: boolean;
    applicantName?: string;
    positionApplied?: string;
    applicantEmail?: string;
    applicantPhone?: string;
    storageBay: string;
    status: DeliveryStatus;
    requiresAction: boolean;
    actionDueTime: string;
    notes: string;
    emailRecipientOnSave?: boolean;
  }) => void;
}

export function LogDeliveryModal({
  open,
  staff,
  nextAutoRefNumber = 2610,
  getAuthToken,
  onClose,
  onSubmit,
}: LogDeliveryModalProps) {
  const [direction, setDirection] = useState<MailDirection>('Incoming');
  const [referenceMode, setReferenceMode] = useState<ReferenceMode>('Auto');
  const [customReferenceCode, setCustomReferenceCode] = useState('');
  const [subject, setSubject] = useState('');
  const [sender, setSender] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [carrier, setCarrier] = useState<Carrier>('FedEx');
  const [recipientId, setRecipientId] = useState(staff[0]?.id ?? '');
  const [packageType, setPackageType] = useState<PackageType>('Mail');
  const [applicantName, setApplicantName] = useState('');
  const [positionApplied, setPositionApplied] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [applicantPhone, setApplicantPhone] = useState('');
  const [storageBay, setStorageBay] = useState('Mail Tray 1');
  const [status, setStatus] = useState<DeliveryStatus>('Action Required');
  const [requiresAction, setRequiresAction] = useState(true);
  const [actionDueTime, setActionDueTime] = useState('15:00');
  const [notes, setNotes] = useState('');
  const [emailRecipientOnSave, setEmailRecipientOnSave] = useState(true);

  // Camera OCR Scanner State
  const [ocrScanning, setOcrScanning] = useState(false);
  const [ocrMessage, setOcrMessage] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrCameraActive, setOcrCameraActive] = useState(false);
  const ocrVideoRef = useRef<HTMLVideoElement | null>(null);
  const ocrStreamRef = useRef<MediaStream | null>(null);

  const stopOcrCamera = () => {
    if (ocrStreamRef.current) {
      ocrStreamRef.current.getTracks().forEach((t) => t.stop());
      ocrStreamRef.current = null;
    }
    setOcrCameraActive(false);
  };

  useEffect(() => {
    if (open && !recipientId && staff[0]) {
      setRecipientId(staff[0].id);
    }
    if (!open) {
      stopOcrCamera();
      setOcrMessage(null);
      setOcrError(null);
      setOcrScanning(false);
    }
  }, [open, recipientId, staff]);

  useEffect(() => {
    return () => stopOcrCamera();
  }, []);

  if (!open) return null;

  const autoRefPreview = `BG-${direction === 'Outgoing' ? 'OUT' : 'IN'}-${nextAutoRefNumber}`;
  const isJobApplication = packageType === 'Application File';

  const processMailOcrImage = async (rawDataUrl: string) => {
    if (!getAuthToken) {
      setOcrError('Authentication session required for AI Camera OCR.');
      return;
    }
    setOcrScanning(true);
    setOcrError(null);
    setOcrMessage(null);
    try {
      const compressed = await compressScanImageDataUrl(rawDataUrl);
      const res = await runCameraOcrScan({
        imageDataUrl: compressed,
        mode: 'mail',
        staff,
        getAuthToken,
      });

      if (res.direction === 'Incoming' || res.direction === 'Outgoing') {
        handleDirectionChange(res.direction);
      }
      if (res.subject) setSubject(res.subject.slice(0, 160));
      if (res.sender) setSender(res.sender.slice(0, 120));
      if (res.trackingCode) setTrackingCode(res.trackingCode.slice(0, 64));
      if (res.carrier) setCarrier(res.carrier);
      if (res.packageType) handlePackageTypeChange(res.packageType);

      const matchedStaff =
        staff.find((s) => s.name.toLowerCase() === (res.recipientName || '').toLowerCase()) ??
        staff.find((s) => s.department.toLowerCase() === (res.department || '').toLowerCase());
      if (matchedStaff) setRecipientId(matchedStaff.id);

      if (res.isJobApplication || res.packageType === 'Application File') {
        if (res.applicantName) setApplicantName(res.applicantName.slice(0, 120));
        if (res.positionApplied) setPositionApplied(res.positionApplied.slice(0, 140));
        if (res.applicantEmail) setApplicantEmail(res.applicantEmail.slice(0, 200));
        if (res.applicantPhone) setApplicantPhone(res.applicantPhone.slice(0, 40));
      }

      if (typeof res.requiresAction === 'boolean') {
        setRequiresAction(res.requiresAction);
        setStatus(res.requiresAction ? 'Action Required' : 'Received');
      }
      if (res.notes) setNotes(res.notes.slice(0, 500));

      setOcrMessage('AI OCR populated sender, recipient, tracking code, and subject.');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Unable to scan label with AI OCR.');
    } finally {
      setOcrScanning(false);
    }
  };

  const handleStartOcrCamera = async () => {
    setOcrError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setOcrError('Live camera unavailable here. Use the Image Upload / Camera Picker button.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      ocrStreamRef.current = stream;
      setOcrCameraActive(true);
      window.setTimeout(() => {
        if (ocrVideoRef.current) {
          ocrVideoRef.current.srcObject = stream;
          ocrVideoRef.current.play().catch(() => {});
        }
      }, 40);
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Use Image Upload instead.`
          : 'Unable to open camera.'
      );
    }
  };

  const handleCaptureOcrFrame = async () => {
    const video = ocrVideoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopOcrCamera();
    await processMailOcrImage(dataUrl);
  };

  const handleOcrFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setOcrError('Select an image file (JPEG, PNG, or WebP) to scan with OCR.');
      return;
    }
    const reader = new FileReader();
    const rawUrl = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
    await processMailOcrImage(rawUrl);
  };

  const handleDirectionChange = (nextDir: MailDirection) => {
    setDirection(nextDir);
    if (nextDir === 'Outgoing') {
      setStorageBay((prev) => (prev === 'Mail Tray 1' ? 'Dispatch Outbox' : prev));
      setStatus((prev) => (prev === 'Received' ? 'Dispatched' : prev));
    } else {
      setStorageBay((prev) => (prev === 'Dispatch Outbox' ? 'Mail Tray 1' : prev));
      setStatus((prev) => (prev === 'Dispatched' ? 'Received' : prev));
    }
  };

  const handlePackageTypeChange = (nextType: PackageType) => {
    setPackageType(nextType);
    if (nextType === 'Application File') {
      const hrMember = staff.find(
        (m) => m.department.toLowerCase() === 'people' || m.department.toLowerCase() === 'hr'
      );
      if (hrMember) setRecipientId(hrMember.id);
      setStorageBay('HR Application Tray');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !recipientId) return;
    if (referenceMode === 'Custom' && !customReferenceCode.trim()) return;

    const finalRef =
      referenceMode === 'Custom'
        ? customReferenceCode.trim().toUpperCase().slice(0, 64)
        : autoRefPreview;

    const effectiveTracking = (trackingCode.trim().toUpperCase() || finalRef).slice(0, 64);
    const effectiveSender =
      sender.trim() ||
      (isJobApplication && applicantName.trim()
        ? applicantName.trim()
        : direction === 'Outgoing'
          ? 'Head Office Desk'
          : 'External Sender');

    onSubmit({
      direction,
      referenceMode,
      referenceCode: finalRef,
      subject: subject.trim().slice(0, 160),
      sender: effectiveSender.slice(0, 120),
      trackingCode: effectiveTracking,
      carrier,
      recipientId,
      packageType,
      isJobApplication,
      applicantName: isJobApplication ? applicantName.trim().slice(0, 120) || undefined : undefined,
      positionApplied: isJobApplication ? positionApplied.trim().slice(0, 140) || undefined : undefined,
      applicantEmail: isJobApplication ? applicantEmail.trim().slice(0, 200) || undefined : undefined,
      applicantPhone: isJobApplication ? applicantPhone.trim().slice(0, 40) || undefined : undefined,
      storageBay: (storageBay.trim() || 'Mail Tray 1').slice(0, 64),
      status: requiresAction ? 'Action Required' : status,
      requiresAction,
      actionDueTime,
      notes: notes.trim().slice(0, 500),
      emailRecipientOnSave,
    });
    setCustomReferenceCode('');
    setSubject('');
    setSender('');
    setTrackingCode('');
    setApplicantName('');
    setPositionApplied('');
    setApplicantEmail('');
    setApplicantPhone('');
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h2 id="delivery-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Log {direction} Mail or Parcel
          </h2>
          <button
            type="button"
            onClick={() => {
              stopOcrCamera();
              onClose();
            }}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* AI Camera OCR Scanner Bar */}
          {getAuthToken && (
            <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-blue-200">
                  <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
                  <span>Scan Envelope or Waybill Label (AI OCR)</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    disabled={ocrScanning}
                    onClick={ocrCameraActive ? stopOcrCamera : handleStartOcrCamera}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    {ocrCameraActive ? 'Stop Camera' : ocrScanning ? 'Scanning...' : 'Live Camera'}
                  </button>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-blue-800 dark:text-blue-200 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-slate-700 rounded-md cursor-pointer transition-colors">
                    <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                    Scan Photo
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={ocrScanning}
                      onChange={handleOcrFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {ocrCameraActive && (
                <div className="relative rounded-lg overflow-hidden border border-blue-300 dark:border-blue-800 bg-slate-950">
                  <video
                    ref={ocrVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full max-h-48 object-contain"
                  />
                  <div className="p-2.5 bg-slate-900/90 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-300">
                      Hold courier label or envelope inside frame
                    </span>
                    <button
                      type="button"
                      onClick={handleCaptureOcrFrame}
                      className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded"
                    >
                      <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
                      Read Label
                    </button>
                  </div>
                </div>
              )}

              {ocrMessage && (
                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {ocrMessage}
                </div>
              )}
              {ocrError && (
                <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  {ocrError}
                </div>
              )}
            </div>
          )}

          {/* Direction & Reference Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className={LABEL_CLS}>Mail Flow Direction</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['Incoming', 'Outgoing'] as MailDirection[]).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => handleDirectionChange(dir)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      direction === dir
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {dir} Mail
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className={LABEL_CLS}>Reference Assignment</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['Auto', 'Custom'] as ReferenceMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setReferenceMode(mode)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      referenceMode === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {mode === 'Auto' ? 'Auto-Assign' : 'Custom Ref'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="d-ref" className={LABEL_CLS}>
                Mail Reference Code {referenceMode === 'Custom' ? '*' : '(Auto-Assigned)'}
              </label>
              {referenceMode === 'Auto' ? (
                <div className="px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200">
                  {autoRefPreview}
                </div>
              ) : (
                <input
                  id="d-ref"
                  required
                  maxLength={64}
                  type="text"
                  value={customReferenceCode}
                  onChange={(e) => setCustomReferenceCode(e.target.value)}
                  placeholder="REF-2026-0042"
                  className={`${INPUT_CLS} font-mono uppercase`}
                />
              )}
            </div>

            <div>
              <label htmlFor="d-tracking" className={LABEL_CLS}>
                Courier Tracking Number
              </label>
              <input
                id="d-tracking"
                type="text"
                maxLength={64}
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="1Z999AA1019928410 (optional)"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="d-subject" className={LABEL_CLS}>
              Written Mail Subject / Document Title *
            </label>
            <input
              id="d-subject"
              required
              maxLength={160}
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Signed Contract Addendum / Job Application Dossier / Tax Notice"
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="d-type" className={LABEL_CLS}>
                Mail Type / Category
              </label>
              <select
                id="d-type"
                value={packageType}
                onChange={(e) => handlePackageTypeChange(e.target.value as PackageType)}
                className={SELECT_CLS}
              >
                <option value="Mail">Mail</option>
                <option value="Envelope">Envelope</option>
                <option value="Parcel">Parcel</option>
                <option value="Equipment">Equipment</option>
                <option value="Perishable">Perishable</option>
                <option value="Application File">Application File (Job Seeker)</option>
              </select>
            </div>

            <div>
              <label htmlFor="d-carrier" className={LABEL_CLS}>
                Carrier / Dispatch Method
              </label>
              <select
                id="d-carrier"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value as Carrier)}
                className={SELECT_CLS}
              >
                <option value="FedEx">FedEx</option>
                <option value="UPS">UPS</option>
                <option value="DHL">DHL</option>
                <option value="USPS">USPS</option>
                <option value="Local Courier">Local Courier</option>
                <option value="Internal Mail">Internal Mail</option>
              </select>
            </div>
          </div>

          {isJobApplication && (
            <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg space-y-3">
              <div className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                Job Seeker Application File Details
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="d-app-name" className={LABEL_CLS}>
                    Applicant Full Name
                  </label>
                  <input
                    id="d-app-name"
                    type="text"
                    maxLength={120}
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="Amara Okafor"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="d-app-role" className={LABEL_CLS}>
                    Position Applied For
                  </label>
                  <input
                    id="d-app-role"
                    type="text"
                    maxLength={140}
                    value={positionApplied}
                    onChange={(e) => setPositionApplied(e.target.value)}
                    placeholder="Operations Coordinator"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="d-app-email" className={LABEL_CLS}>
                    Applicant Email
                  </label>
                  <input
                    id="d-app-email"
                    type="email"
                    maxLength={200}
                    value={applicantEmail}
                    onChange={(e) => setApplicantEmail(e.target.value)}
                    placeholder="amara@example.com"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="d-app-phone" className={LABEL_CLS}>
                    Applicant Phone
                  </label>
                  <input
                    id="d-app-phone"
                    type="tel"
                    maxLength={40}
                    value={applicantPhone}
                    onChange={(e) => setApplicantPhone(e.target.value)}
                    placeholder="+1 (415) 555-0188"
                    className={INPUT_CLS}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="d-sender" className={LABEL_CLS}>
                {direction === 'Outgoing' ? 'Prepared / Sent By' : 'Sender / External Party'}
              </label>
              <input
                id="d-sender"
                type="text"
                maxLength={120}
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                placeholder={
                  direction === 'Outgoing'
                    ? 'Elena Rostova / Legal Desk'
                    : 'City Clerk / Vendor / Applicant'
                }
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="d-recipient" className={LABEL_CLS}>
                {direction === 'Outgoing' ? 'Originating Staff & Dept *' : 'Recipient & Department *'}
              </label>
              <select
                id="d-recipient"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className={SELECT_CLS}
              >
                {staff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} — {member.department}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="d-bay" className={LABEL_CLS}>
                {direction === 'Outgoing' ? 'Dispatch Tray / Destination' : 'Storage Bay / Tray'}
              </label>
              <input
                id="d-bay"
                type="text"
                maxLength={64}
                value={storageBay}
                onChange={(e) => setStorageBay(e.target.value)}
                placeholder={direction === 'Outgoing' ? 'Dispatch Outbox' : 'Mail Tray 1'}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="d-status" className={LABEL_CLS}>
                Initial Mail Status
              </label>
              <select
                id="d-status"
                value={requiresAction ? 'Action Required' : status}
                onChange={(e) => {
                  const next = e.target.value as DeliveryStatus;
                  setStatus(next);
                  setRequiresAction(next === 'Action Required');
                }}
                className={SELECT_CLS}
              >
                <option value="Received">Received</option>
                <option value="Action Required">Action Required</option>
                <option value="Dispatched">Dispatched</option>
                <option value="Notified">Notified</option>
                <option value="Scheduled">Scheduled</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresAction}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRequiresAction(checked);
                    setStatus(checked ? 'Action Required' : direction === 'Outgoing' ? 'Dispatched' : 'Received');
                  }}
                  className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                />
                Requires Action (auto-syncs to Task Manager)
              </label>

              {requiresAction && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="d-due" className="text-[11px] text-slate-500 dark:text-slate-400">
                    Due:
                  </label>
                  <input
                    id="d-due"
                    type="time"
                    value={actionDueTime}
                    onChange={(e) => setActionDueTime(e.target.value)}
                    className="px-2 py-1 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={emailRecipientOnSave}
                onChange={(e) => setEmailRecipientOnSave(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
              />
              Prepare Gmail notification for recipient &amp; department lead
            </label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Logging this item notifies the Operations Manager and the Department In-Charge.
            </p>
          </div>

          <div>
            <label htmlFor="d-notes" className={LABEL_CLS}>
              Handling Note
            </label>
            <input
              id="d-notes"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Signature required, confidential, candidate dossier"
              className={INPUT_CLS}
            />
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg transition-colors"
            >
              Log {direction} Mail
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddTaskModalProps {
  open: boolean;
  staff: StaffMember[];
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    category: TaskCategory;
    priority: TaskPriority;
    department: string;
    assigneeName: string;
    dueTime: string;
  }) => void;
}

export function AddTaskModal({ open, staff, onClose, onSubmit }: AddTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Admin');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [department, setDepartment] = useState('Operations');
  const [assigneeName, setAssigneeName] = useState('Jordan Reyes');
  const [dueTime, setDueTime] = useState('16:00');

  if (!open) return null;

  const departments = Array.from(new Set(staff.map((s) => s.department)));
  if (departments.length === 0) departments.push('Operations');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({
      title: title.trim().slice(0, 180),
      description: (description.trim() || 'Front desk operational follow-up.').slice(0, 600),
      category,
      priority,
      department,
      assigneeName: assigneeName.trim().slice(0, 120) || 'Jordan Reyes',
      dueTime,
    });
    setTitle('');
    setDescription('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="task-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Add Admin Task
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="t-title" className={LABEL_CLS}>
              Task Title *
            </label>
            <input
              id="t-title"
              required
              maxLength={180}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scan signed vendor agreement for Legal"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label htmlFor="t-desc" className={LABEL_CLS}>
              Details
            </label>
            <textarea
              id="t-desc"
              rows={2}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add instructions or context..."
              className={`${INPUT_CLS} resize-none`}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="t-cat" className={LABEL_CLS}>
                Category
              </label>
              <select
                id="t-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className={SELECT_CLS}
              >
                <option value="Admin">Admin</option>
                <option value="Mail Action">Mail Action</option>
                <option value="Visitor Prep">Visitor Prep</option>
                <option value="Facilities">Facilities</option>
              </select>
            </div>

            <div>
              <label htmlFor="t-prio" className={LABEL_CLS}>
                Priority
              </label>
              <select
                id="t-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={SELECT_CLS}
              >
                <option value="High">High</option>
                <option value="Normal">Normal</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="t-dept" className={LABEL_CLS}>
                Department
              </label>
              <select
                id="t-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="t-assignee" className={LABEL_CLS}>
                Assignee
              </label>
              <input
                id="t-assignee"
                type="text"
                maxLength={120}
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="t-due" className={LABEL_CLS}>
                Due Time
              </label>
              <input
                id="t-due"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Create Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export interface PendingCalendarSyncItem {
  kind: 'mail' | 'task';
  id: string;
  summary: string;
  description: string;
  location: string;
  timeHint: string;
}

interface CalendarSyncConfirmModalProps {
  item: PendingCalendarSyncItem | null;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (dateStr: string, startTime: string, durationMins: number) => void;
}

export function CalendarSyncConfirmModal({
  item,
  submitting,
  onCancel,
  onConfirm,
}: CalendarSyncConfirmModalProps) {
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('14:00');
  const [durationMins, setDurationMins] = useState(30);

  useEffect(() => {
    if (!item) return;
    if (/^\d{2}:\d{2}$/.test(item.timeHint)) {
      setStartTime(item.timeHint);
    }
  }, [item]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cal-confirm-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="cal-confirm-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Confirm Google Calendar Event
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            This will create a new event on the Administrative Assistant&apos;s primary Google Calendar with the details below:
          </p>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.summary}</div>
            <div className="text-xs text-slate-600 dark:text-slate-400">{item.description}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-500">Location: {item.location}</div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="cal-date" className={LABEL_CLS}>
                Date
              </label>
              <input
                id="cal-date"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cal-time" className={LABEL_CLS}>
                Start
              </label>
              <input
                id="cal-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cal-dur" className={LABEL_CLS}>
                Length
              </label>
              <select
                id="cal-dur"
                value={durationMins}
                onChange={(e) => setDurationMins(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value={15}>15m</option>
                <option value={30}>30m</option>
                <option value={45}>45m</option>
                <option value={60}>60m</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => onConfirm(dateStr, startTime, durationMins)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
              {submitting ? 'Syncing...' : 'Confirm & Add Event'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface BookRoomModalProps {
  open: boolean;
  rooms: Room[];
  staff: StaffMember[];
  preselectedRoomId?: string;
  onClose: () => void;
  onSubmit: (payload: {
    roomId: string;
    title: string;
    organizerName: string;
    startTime: string;
    endTime: string;
    attendeesCount: number;
  }) => void;
}

export function BookRoomModal({
  open,
  rooms,
  staff,
  preselectedRoomId,
  onClose,
  onSubmit,
}: BookRoomModalProps) {
  const bookableRooms = rooms.filter((r) => r.status !== 'Maintenance');
  const [roomId, setRoomId] = useState(preselectedRoomId || bookableRooms[0]?.id || '');
  const [title, setTitle] = useState('');
  const [organizerName, setOrganizerName] = useState(staff[0]?.name ?? '');
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:00');
  const [attendeesCount, setAttendeesCount] = useState(4);

  useEffect(() => {
    if (!open) return;
    if (preselectedRoomId) {
      setRoomId(preselectedRoomId);
    } else if (!roomId && bookableRooms[0]) {
      setRoomId(bookableRooms[0].id);
    }
    if (!organizerName && staff[0]) {
      setOrganizerName(staff[0].name);
    }
  }, [open, preselectedRoomId, roomId, bookableRooms, organizerName, staff]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!roomId || !title.trim()) return;
    onSubmit({
      roomId,
      title: title.trim().slice(0, 160),
      organizerName: organizerName || 'Organizer',
      startTime,
      endTime,
      attendeesCount,
    });
    setTitle('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="room-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Reserve Conference Space
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="r-room" className={LABEL_CLS}>
              Room *
            </label>
            <select
              id="r-room"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className={SELECT_CLS}
            >
              {bookableRooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} ({room.floor} · {room.capacity} seats)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="r-title" className={LABEL_CLS}>
              Meeting Title *
            </label>
            <input
              id="r-title"
              required
              maxLength={160}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Client Architecture Briefing"
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="r-org" className={LABEL_CLS}>
                Organizer
              </label>
              <select
                id="r-org"
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                className={SELECT_CLS}
              >
                {staff.map((member) => (
                  <option key={member.id} value={member.name}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="r-count" className={LABEL_CLS}>
                Attendees
              </label>
              <input
                id="r-count"
                type="number"
                min={1}
                max={30}
                value={attendeesCount}
                onChange={(e) => setAttendeesCount(Number(e.target.value) || 1)}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="r-start" className={LABEL_CLS}>
                Start Time
              </label>
              <input
                id="r-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="r-end" className={LABEL_CLS}>
                End Time
              </label>
              <input
                id="r-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Confirm Reservation
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ParcelStickerModalProps {
  delivery: Delivery | null;
  companyProfile?: CompanyProfile;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export function ParcelStickerModal({
  delivery,
  companyProfile,
  onClose,
  onToast,
}: ParcelStickerModalProps) {
  const [labelSize, setLabelSize] = useState<ThermalLabelSize>('4x6');
  const [hardwareStatus, setHardwareStatus] = useState<string | null>(null);
  const [hardwareError, setHardwareError] = useState<string | null>(null);
  const [printingDirect, setPrintingDirect] = useState(false);

  if (!delivery) return null;

  const brandName = companyProfile?.companyName || 'bg Front Desk';
  const refCode = delivery.referenceCode || delivery.trackingCode;

  const handleDirectPrint = async (transport: 'usb' | 'serial') => {
    setPrintingDirect(true);
    setHardwareError(null);
    setHardwareStatus(null);
    try {
      const msg = await dispatchDirectThermalPrinter({
        payload: { kind: 'parcel', delivery },
        companyProfile,
        transport,
      });
      setHardwareStatus(msg);
      onToast?.(msg);
    } catch (err) {
      setHardwareError(
        err instanceof Error ? err.message : 'Unable to connect to thermal printer.'
      );
    } finally {
      setPrintingDirect(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parcel-sticker-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-xl flex flex-col max-h-[94vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h2 id="parcel-sticker-title" className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Mail &amp; Parcel Routing Sticker
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sticker preview"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thermal Label Size Selector */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Sticker Size:
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {THERMAL_LABEL_OPTIONS.map((opt) => {
              const active = labelSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLabelSize(opt.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-700 text-white border-slate-900 dark:border-blue-700'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-y-auto flex-1 bg-slate-100 dark:bg-slate-950 p-4 flex justify-center">
          <div
            id="printable-parcel-sticker"
            className={`relative overflow-hidden p-5 space-y-3.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg shadow-xs w-full ${
              labelSize === '58mm'
                ? 'max-w-[240px]'
                : labelSize === '80mm'
                  ? 'max-w-[310px]'
                  : 'max-w-[380px]'
            }`}
          >
            <div className="flex items-start justify-between border-b-2 border-slate-900 dark:border-slate-600 pb-3 gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BgLogo
                    className="w-5 h-5 shrink-0"
                    logoDataUrl={companyProfile?.logoDataUrl}
                    alt={brandName}
                  />
                  <span className="font-display text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 truncate">
                    {brandName}
                  </span>
                </div>
                <div className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  {refCode}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-900 dark:bg-blue-700 text-white">
                  {delivery.direction || 'Incoming'}
                </div>
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {delivery.carrier}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                Recipient &amp; Department
              </div>
              <div className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {delivery.recipientName}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {delivery.department} · Lead: {delivery.departmentLeadName}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs border-y border-slate-200 dark:border-slate-800 py-2.5">
              <div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">Storage Bay</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {delivery.storageBay}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">Item Type</div>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  {delivery.packageType}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">Sender</div>
                <div className="text-slate-800 dark:text-slate-200 truncate">{delivery.sender}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">Logged At</div>
                <div className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                  {delivery.arrivedAt}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                  {delivery.subject}
                </div>
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  TRK: {delivery.trackingCode}
                </div>
                {delivery.requiresAction && (
                  <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                    Action Required · Due {delivery.actionDueTime || 'Today'}
                  </div>
                )}
              </div>

              <svg
                width="46"
                height="46"
                viewBox="0 0 26 26"
                aria-hidden="true"
                className="shrink-0 text-slate-900 dark:text-slate-100"
              >
                <rect x="0" y="0" width="8" height="8" fill="currentColor" />
                <rect x="2" y="2" width="4" height="4" fill="#ffffff" />
                <rect x="3" y="3" width="2" height="2" fill="currentColor" />
                <rect x="18" y="0" width="8" height="8" fill="currentColor" />
                <rect x="20" y="2" width="4" height="4" fill="#ffffff" />
                <rect x="21" y="3" width="2" height="2" fill="currentColor" />
                <rect x="0" y="18" width="8" height="8" fill="currentColor" />
                <rect x="2" y="20" width="4" height="4" fill="#ffffff" />
                <rect x="3" y="21" width="2" height="2" fill="currentColor" />
                <rect x="10" y="3" width="2" height="4" fill="currentColor" />
                <rect x="14" y="2" width="2" height="6" fill="currentColor" />
                <rect x="9" y="10" width="6" height="2" fill="currentColor" />
                <rect x="2" y="12" width="5" height="2" fill="currentColor" />
                <rect x="17" y="10" width="5" height="4" fill="currentColor" />
                <rect x="10" y="16" width="5" height="4" fill="currentColor" />
                <rect x="18" y="18" width="4" height="3" fill="currentColor" />
                <rect x="22" y="22" width="4" height="4" fill="currentColor" />
              </svg>
            </div>

            <DeveloperFooter variant="report" />
          </div>
        </div>

        {(hardwareStatus || hardwareError) && (
          <div
            className={`px-5 py-2 text-[11px] border-t ${
              hardwareError
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {hardwareError || hardwareStatus}
          </div>
        )}

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={printingDirect}
              onClick={() => handleDirectPrint('usb')}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Usb className="w-3.5 h-3.5" aria-hidden="true" />
              USB
            </button>
            <button
              type="button"
              disabled={printingDirect}
              onClick={() => handleDirectPrint('serial')}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Serial
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => triggerThermalWindowPrint(labelSize, 'parcel')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Sticker ({labelSize === 'standard' ? 'Sheet' : labelSize})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface PendingHostEmailItem {
  kind: 'visitor-arrival' | 'mail-pickup';
  recordId: string;
  recipientName: string;
  toEmail: string;
  ccEmail?: string;
  subject: string;
  bodyText: string;
  contextLabel: string;
}

interface EmailConfirmModalProps {
  item: PendingHostEmailItem | null;
  submitting: boolean;
  connectedEmail?: string | null;
  onCancel: () => void;
  onConfirm: (finalPayload: {
    toEmail: string;
    ccEmail: string;
    subject: string;
    bodyText: string;
  }) => void;
}

export function EmailConfirmModal({
  item,
  submitting,
  connectedEmail,
  onCancel,
  onConfirm,
}: EmailConfirmModalProps) {
  const [toEmail, setToEmail] = useState('');
  const [ccEmail, setCcEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');

  useEffect(() => {
    if (!item) return;
    setToEmail(item.toEmail);
    setCcEmail(item.ccEmail || '');
    setSubject(item.subject);
    setBodyText(item.bodyText);
  }, [item]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h2
              id="gmail-confirm-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Confirm Host Email Notification (Gmail)
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="px-3.5 py-2.5 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 flex-wrap">
            <span>
              <span className="font-semibold">Context:</span> {item.contextLabel}
            </span>
            {connectedEmail && (
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                From: {connectedEmail}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="gmail-to" className={LABEL_CLS}>
                To ({item.recipientName}) *
              </label>
              <input
                id="gmail-to"
                type="email"
                required
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="host@company.com"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="gmail-cc" className={LABEL_CLS}>
                CC (Optional)
              </label>
              <input
                id="gmail-cc"
                type="email"
                value={ccEmail}
                onChange={(e) => setCcEmail(e.target.value)}
                placeholder="dept-lead@company.com"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="gmail-subject" className={LABEL_CLS}>
              Email Subject *
            </label>
            <input
              id="gmail-subject"
              type="text"
              required
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label htmlFor="gmail-body" className={LABEL_CLS}>
              Message Body
            </label>
            <textarea
              id="gmail-body"
              rows={6}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className={`${INPUT_CLS} font-sans text-xs leading-relaxed`}
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5 flex-wrap">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Sent directly via your connected Gmail account only after confirmation.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !toEmail.trim() || !subject.trim()}
                onClick={() =>
                  onConfirm({
                    toEmail: toEmail.trim(),
                    ccEmail: ccEmail.trim(),
                    subject: subject.trim(),
                    bodyText,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {submitting ? 'Sending via Gmail...' : 'Confirm & Send Email'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
