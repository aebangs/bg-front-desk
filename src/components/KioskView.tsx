import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Maximize2,
  Minimize2,
  QrCode,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  CompanyProfile,
  ContractorRecord,
  StaffMember,
  Visitor,
  VisitorPurpose,
} from '../types/frontdesk';
import { BgLogo } from './BgLogo';
import { QrCodeSvg } from './QrCodeSvg';

interface KioskViewProps {
  companyProfile: CompanyProfile;
  visitors: Visitor[];
  staff: StaffMember[];
  contractors: ContractorRecord[];
  defaultDurationMins: number;
  onCheckInVisitor: (id: string) => Promise<void> | void;
  onToggleNda: (id: string) => Promise<void> | void;
  onCreateVisitor: (payload: {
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
  }) => Promise<void> | void;
  onViewPass: (visitor: Visitor) => void;
  onExitKiosk?: () => void;
}

type KioskMode = 'home' | 'walkin' | 'qr';

export function KioskView({
  companyProfile,
  visitors,
  staff,
  contractors,
  defaultDurationMins,
  onCheckInVisitor,
  onToggleNda,
  onCreateVisitor,
  onViewPass,
  onExitKiosk,
}: KioskViewProps) {
  const [mode, setMode] = useState<KioskMode>('home');
  const [kioskFullscreen, setKioskFullscreen] = useState(false);

  // QR / Pre-registration lookup state
  const [codeInput, setCodeInput] = useState('');
  const [qrCompletedVisitor, setQrCompletedVisitor] = useState<Visitor | null>(null);

  // Walk-in registration form state
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState<VisitorPurpose>('Meeting');
  const [hostId, setHostId] = useState(staff[0]?.id ?? '');
  const [ndaSigned, setNdaSigned] = useState(true);
  const [durationMins, setDurationMins] = useState(defaultDurationMins);
  const [notes, setNotes] = useState('');
  const [walkinDoneName, setWalkinDoneName] = useState<string | null>(null);

  const expectedVisitors = useMemo(
    () => visitors.filter((v) => v.status === 'Expected'),
    [visitors]
  );

  const normalizedLookup = useMemo(() => {
    const raw = codeInput.trim().toUpperCase();
    if (raw.startsWith('BG-PASS:')) {
      return raw.replace('BG-PASS:', '').split(':')[0];
    }
    return raw;
  }, [codeInput]);

  const matchedExpected = useMemo(() => {
    if (!normalizedLookup) return null;
    return (
      visitors.find(
        (v) =>
          v.badgeCode.toUpperCase() === normalizedLookup ||
          v.fullName.toUpperCase().includes(normalizedLookup)
      ) ?? null
    );
  }, [visitors, normalizedLookup]);

  const contractorMatch = useMemo(() => {
    if (purpose !== 'Contractor') return null;
    const nameQ = fullName.trim().toLowerCase();
    const compQ = company.trim().toLowerCase();
    if (!nameQ && !compQ) return null;
    return (
      contractors.find(
        (c) =>
          (nameQ && c.contractorName.toLowerCase().includes(nameQ)) ||
          (compQ && c.company.toLowerCase().includes(compQ))
      ) ?? null
    );
  }, [purpose, fullName, company, contractors]);

  const toggleFullscreen = async () => {
    if (!kioskFullscreen) {
      setKioskFullscreen(true);
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Browser iframe may block native fullscreen; fallback overlay remains active
      }
    } else {
      setKioskFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  };

  const handleCompleteQrCheckIn = async (visitor: Visitor) => {
    if (!visitor.ndaSigned) {
      await onToggleNda(visitor.id);
    }
    if (visitor.status === 'Expected') {
      await onCheckInVisitor(visitor.id);
    }
    setQrCompletedVisitor(visitor);
    setCodeInput('');
  };

  const handleSubmitWalkin = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !company.trim() || !hostId) return;
    const now = new Date();
    const expectedTime = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    await onCreateVisitor({
      fullName: fullName.trim().slice(0, 120),
      company: company.trim().slice(0, 120),
      email: (email.trim() || 'guest@kiosk.local').slice(0, 200),
      phone: (phone.trim() || '—').slice(0, 40),
      purpose,
      hostId,
      expectedTime,
      expectedDurationMins: durationMins,
      checkInImmediately: true,
      ndaSigned,
      notes: (notes.trim() || 'Self-registered via Lobby Kiosk').slice(0, 500),
    });

    setWalkinDoneName(fullName.trim());
    setFullName('');
    setCompany('');
    setEmail('');
    setPhone('');
    setNotes('');
  };

  const brandName = companyProfile.companyName || 'bg Front Desk';

  const containerCls = kioskFullscreen
    ? 'fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 overflow-y-auto p-6 sm:p-10'
    : 'space-y-6';

  return (
    <div className={containerCls}>
      {/* Kiosk Header Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <BgLogo
            className="w-10 h-10 shrink-0"
            logoDataUrl={companyProfile.logoDataUrl}
            alt={brandName}
          />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {brandName} · Self-Service Guest Kiosk &amp; QR Pre-Registration
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Touch-ready lobby check-in, pre-registered QR badge verification, and instant host alerts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mode !== 'home' && (
            <button
              type="button"
              onClick={() => {
                setMode('home');
                setWalkinDoneName(null);
                setQrCompletedVisitor(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Kiosk Home
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg transition-colors"
          >
            {kioskFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                Exit Fullscreen Kiosk
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                Launch Fullscreen Kiosk
              </>
            )}
          </button>

          {kioskFullscreen && onExitKiosk && (
            <button
              type="button"
              onClick={() => {
                setKioskFullscreen(false);
                onExitKiosk();
              }}
              className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Back to Console
            </button>
          )}
        </div>
      </section>

      {mode === 'home' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Guest Actions */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                setWalkinDoneName(null);
                setMode('walkin');
              }}
              className="text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 rounded-xl p-6 transition-colors group"
            >
              <div className="w-11 h-11 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-700 dark:text-blue-400">
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mt-4">
                Walk-In Check-In
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                Arriving without a pre-registered code? Enter your name, select your host, accept NDA terms, and notify your host immediately.
              </p>
              <div className="mt-4 text-xs font-semibold text-blue-700 dark:text-blue-400 group-hover:underline">
                Start Self-Registration →
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setQrCompletedVisitor(null);
                setMode('qr');
              }}
              className="text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-600 dark:hover:border-emerald-500 rounded-xl p-6 transition-colors group"
            >
              <div className="w-11 h-11 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <QrCode className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mt-4">
                QR Pass / Pre-Registered
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                Have a pre-registration QR code or badge ID (e.g. BG-4815)? Scan or enter your code for one-tap express lobby entry.
              </p>
              <div className="mt-4 text-xs font-semibold text-emerald-700 dark:text-emerald-400 group-hover:underline">
                Verify QR / Badge Code →
              </div>
            </button>
          </div>

          {/* Pre-Registered QR Passes Ready for Arrival */}
          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pre-Registered QR Invites ({expectedVisitors.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Expected arrivals with instant QR check-in passes.
                </p>
              </div>
            </div>

            {expectedVisitors.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No pending pre-registered arrivals right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {expectedVisitors.map((v) => (
                  <div key={v.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <QrCodeSvg
                        value={`BG-PASS:${v.badgeCode}:${v.id}`}
                        size={48}
                        className="shrink-0 border border-slate-200 rounded"
                        label={`QR pass for ${v.fullName}`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {v.fullName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {v.company} · Host: {v.hostName}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 mt-0.5">
                          {v.badgeCode} · ETA {v.expectedTime}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onViewPass(v)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                      >
                        QR Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCodeInput(v.badgeCode);
                          setQrCompletedVisitor(null);
                          setMode('qr');
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                      >
                        Check In
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {mode === 'qr' && (
        <section className="max-w-2xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              QR Pass &amp; Badge Code Check-In
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Scan or type the visitor badge code (e.g. BG-4815) or full name to pull up the pass.
            </p>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value);
                setQrCompletedVisitor(null);
              }}
              placeholder="Enter badge code (BG-4815) or scan QR payload..."
              className="w-full ps-10 pe-4 py-3 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {qrCompletedVisitor && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Welcome, {qrCompletedVisitor.fullName}! You are checked in.
                  </div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {qrCompletedVisitor.hostName} has been notified of your arrival.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onViewPass(qrCompletedVisitor)}
                className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md shrink-0"
              >
                Print Badge
              </button>
            </div>
          )}

          {matchedExpected && !qrCompletedVisitor && (
            <div className="p-5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <QrCodeSvg
                  value={`BG-PASS:${matchedExpected.badgeCode}:${matchedExpected.id}`}
                  size={72}
                  className="shrink-0 border border-slate-200 rounded"
                />
                <div className="space-y-1">
                  <div className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                    {matchedExpected.badgeCode} · {matchedExpected.status}
                  </div>
                  <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    {matchedExpected.fullName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {matchedExpected.company} · Host: {matchedExpected.hostName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    NDA: {matchedExpected.ndaSigned ? 'Signed on file' : 'Will sign on check-in'}
                  </div>
                </div>
              </div>

              {matchedExpected.status === 'Expected' ? (
                <button
                  type="button"
                  onClick={() => handleCompleteQrCheckIn(matchedExpected)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shrink-0"
                >
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                  {matchedExpected.ndaSigned ? 'Confirm Self Check-In' : 'Sign NDA & Check In'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onViewPass(matchedExpected)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shrink-0"
                >
                  View Pass ({matchedExpected.status})
                </button>
              )}
            </div>
          )}

          {normalizedLookup && !matchedExpected && !qrCompletedVisitor && (
            <div className="p-4 text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-center">
              No visitor pass matched "{normalizedLookup}". Try Walk-In Self-Registration instead.
            </div>
          )}
        </section>
      )}

      {mode === 'walkin' && (
        <section className="max-w-2xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Walk-In Self-Registration
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Complete your visitor details below to print your pass and notify your host.
            </p>
          </div>

          {walkinDoneName && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <div className="text-xs text-emerald-900 dark:text-emerald-200">
                <strong>{walkinDoneName}</strong> is checked in! Your host has been alerted and your badge is ready at reception.
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitWalkin} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="k-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  id="k-name"
                  required
                  maxLength={120}
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label htmlFor="k-company" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Company / Organization *
                </label>
                <input
                  id="k-company"
                  required
                  maxLength={120}
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Solstice Labs"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="k-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  id="k-email"
                  type="email"
                  maxLength={200}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@solstice.io"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label htmlFor="k-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Mobile Number
                </label>
                <input
                  id="k-phone"
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (415) 555-0190"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="k-purpose" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Visit Purpose
                </label>
                <select
                  id="k-purpose"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as VisitorPurpose)}
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Meeting">Meeting</option>
                  <option value="Interview">Interview</option>
                  <option value="Contractor">Contractor</option>
                  <option value="Delivery">Delivery</option>
                  <option value="Tour">Tour</option>
                </select>
              </div>

              <div>
                <label htmlFor="k-host" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Visiting Host *
                </label>
                <select
                  id="k-host"
                  value={hostId}
                  onChange={(e) => setHostId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {staff.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="k-dur" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Expected Stay
                </label>
                <select
                  id="k-dur"
                  value={durationMins}
                  onChange={(e) => setDurationMins(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value={30}>30 mins</option>
                  <option value={60}>60 mins</option>
                  <option value={90}>90 mins</option>
                  <option value={120}>120 mins</option>
                  <option value={240}>240 mins</option>
                </select>
              </div>
            </div>

            {contractorMatch && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                  contractorMatch.status === 'Compliant'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                }`}
              >
                {contractorMatch.status === 'Compliant' ? (
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <strong>Contractor Compliance Check ({contractorMatch.company}):</strong>{' '}
                  Status is <strong>{contractorMatch.status}</strong> · COI {contractorMatch.insurancePolicy} (exp.{' '}
                  {contractorMatch.insuranceExpiry}) · Safety induction{' '}
                  {contractorMatch.inductionPassed ? 'Passed' : 'Required'}.
                </div>
              </div>
            )}

            <label className="flex items-start gap-2.5 p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={ndaSigned}
                onChange={(e) => setNdaSigned(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
              />
              <span>
                I accept the visitor confidentiality agreement (NDA) and site safety guidelines for{' '}
                <strong>{brandName}</strong>.
              </span>
            </label>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setMode('home')}
                className="px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Complete Check-In &amp; Notify Host
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
