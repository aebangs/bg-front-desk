import PptxGenJS from 'pptxgenjs';
import {
  AccessProfile,
  CompanyProfile,
  ContractorRecord,
  Delivery,
  DeskTask,
  FacilityTicket,
  KeyLedgerItem,
  MusterSession,
  Room,
  ScannedDocument,
  StaffMember,
  Visitor,
} from '../types/frontdesk';

export interface ExecutiveDeckInput {
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  visitors: Visitor[];
  deliveries: Delivery[];
  documents: ScannedDocument[];
  tasks: DeskTask[];
  rooms: Room[];
  keysLedger: KeyLedgerItem[];
  contractors: ContractorRecord[];
  facilityTickets: FacilityTicket[];
  musterSessions: MusterSession[];
  staff: StaffMember[];
}

export interface ExecutiveSlidePreview {
  index: number;
  kicker: string;
  title: string;
  subtitle: string;
  highlights: Array<{ label: string; value: string; detail: string }>;
  bullets: string[];
  accentTone: 'navy' | 'blue' | 'emerald' | 'amber';
}

export interface LiveDeckMetrics {
  onSiteVisitors: number;
  totalVisitors: number;
  pendingMail: number;
  totalMail: number;
  applicationFiles: number;
  activeKeys: number;
  overdueKeys: number;
  vaultDocs: number;
  openTasks: number;
  availableRooms: number;
  totalRooms: number;
  staffCount: number;
  musterCompleted: number;
  openTickets: number;
}

export function computeLiveDeckMetrics(input: ExecutiveDeckInput): LiveDeckMetrics {
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const overdueKeys = input.keysLedger.filter((k) => {
    if (k.status === 'Returned') return false;
    if (k.status === 'Overdue') return true;
    const [hh, mm] = (k.expectedReturnTime || '').split(':').map(Number);
    if (isNaN(hh) || isNaN(mm)) return false;
    return currentMins > hh * 60 + mm;
  }).length;

  return {
    onSiteVisitors: input.visitors.filter((v) => v.status === 'Checked In').length,
    totalVisitors: input.visitors.length,
    pendingMail: input.deliveries.filter((d) => d.status !== 'Collected').length,
    totalMail: input.deliveries.length,
    applicationFiles: input.deliveries.filter(
      (d) => d.isJobApplication || d.packageType === 'Application File'
    ).length,
    activeKeys: input.keysLedger.filter((k) => k.status !== 'Returned').length,
    overdueKeys,
    vaultDocs: input.documents.length,
    openTasks: input.tasks.filter((t) => t.status !== 'Completed').length,
    availableRooms: input.rooms.filter((r) => r.status === 'Available').length,
    totalRooms: input.rooms.length,
    staffCount: input.staff.length,
    musterCompleted: input.musterSessions.filter((m) => m.status === 'Completed').length,
    openTickets: input.facilityTickets.filter((ft) => ft.status !== 'Resolved').length,
  };
}

export function buildExecutiveSlideModels(input: ExecutiveDeckInput): ExecutiveSlidePreview[] {
  const brand = input.companyProfile.companyName || 'bg Front Desk';
  const m = computeLiveDeckMetrics(input);

  return [
    {
      index: 1,
      kicker: 'Executive Briefing',
      title: `${brand} — bg Front Desk Platform`,
      subtitle: 'Unified Visitor Security, Mailroom Automation, Physical Key Custody & Emergency Readiness',
      highlights: [
        { label: 'Prepared By', value: input.activeProfile.userName, detail: input.activeProfile.role },
        { label: 'Active Languages', value: '10 Global', detail: 'EN, FR, DE, ES, PT, AR, HA, SW, IT, ZH' },
        { label: 'Platform Support', value: 'Cross-OS PWA', detail: 'Browser, Android, iOS, Windows, Linux' },
      ],
      bullets: [
        'Executive overview of digital reception transformation across all lobby touchpoints.',
        'Engineered for uninterrupted offline resilience with instant cloud synchronization.',
        'Full corporate branding with custom A4 Portrait & Landscape letterheads.',
      ],
      accentTone: 'navy',
    },
    {
      index: 2,
      kicker: '01 · Strategic Case',
      title: 'Operational Modernization & Governance',
      subtitle: 'Eliminating manual paper registers, unlogged deliveries, and evacuation blind spots',
      highlights: [
        { label: 'Check-In Speed', value: '< 20 sec', detail: 'Instant badge & thermal sticker print' },
        { label: 'Data Integrity', value: '100% Auditable', detail: 'Role-gated Firestore security rules' },
        { label: 'Zero Downtime', value: 'Offline Cache', detail: 'Auto-syncs queued writes on reconnect' },
      ],
      bullets: [
        'Replaces disconnected visitor clipboards, mail notebooks, and key hooks with one live ledger.',
        'Enforces NDA verification, auto-checkout sweeps, and host notifications automatically.',
        'Delivers board-ready CSV and A4 PDF reports under official company letterheads.',
      ],
      accentTone: 'blue',
    },
    {
      index: 3,
      kicker: '02 · Architecture & Global Reach',
      title: 'Offline-First Multi-Platform Infrastructure',
      subtitle: 'Browser-ready SPA & installable Progressive Web App backed by isolated workspace security',
      highlights: [
        { label: 'Local Persistence', value: 'IndexedDB', detail: 'Works without internet at reception' },
        { label: 'Role Hierarchy', value: '5 Access Tiers', detail: 'Super Admin to Front Desk Attendant' },
        { label: 'RTL & Locale', value: '10 Languages', detail: 'Native RTL layout for Arabic reception' },
      ],
      bullets: [
        'Multi-tab IndexedDB persistence ensures zero disruption during temporary ISP outages.',
        'Strict server-verified Google Auth + Firestore rules isolate every tenant workspace.',
        'Installable directly on front-desk tablets, kiosks, Windows terminals, and Debian desktops.',
      ],
      accentTone: 'navy',
    },
    {
      index: 4,
      kicker: '03 · Core Operations',
      title: 'Lobby, Mailroom & Documents Automation',
      subtitle: 'End-to-end reception throughput from arrival greeting to searchable digital archiving',
      highlights: [
        { label: 'Visitor Log', value: `${m.totalVisitors} Records`, detail: `${m.onSiteVisitors} currently on site` },
        { label: 'Mail & Parcels', value: `${m.totalMail} Items`, detail: `${m.applicationFiles} HR job dossiers` },
        { label: 'Documents Vault', value: `${m.vaultDocs} Files`, detail: 'Camera scan & PDF archive' },
      ],
      bullets: [
        'Automated Auto-Checkout engine prevents stale on-site headcounts after scheduled durations.',
        'Mail register separates Incoming, Outgoing, and HR Application Files with auto Task Manager sync.',
        'Interactive 3D Lobby Spatial Twin links room occupancy directly with live booking controls.',
      ],
      accentTone: 'blue',
    },
    {
      index: 5,
      kicker: '04 · Safety & Asset Custody',
      title: 'Physical Key Ledger & Emergency Muster',
      subtitle: 'Real-time custody accountability for facility keys, access cards, and evacuation roll-calls',
      highlights: [
        { label: 'Keys Issued', value: `${m.activeKeys} Active`, detail: `${m.overdueKeys} overdue alert(s)` },
        { label: 'Staff Roster', value: `${m.staffCount} Members`, detail: 'Live availability & extensions' },
        { label: 'Muster Drills', value: `${m.musterCompleted} Logged`, detail: 'Complete compliance audit trail' },
      ],
      bullets: [
        'Tracks physical keys, RFID badges, loaner gear, and parking passes across staff & contractors.',
        'Flags overdue keys immediately with live sidebar alert counters and overdue timers.',
        'One-click Emergency Roll-Call generates a live roster of all checked-in visitors and on-site staff.',
      ],
      accentTone: 'amber',
    },
    {
      index: 6,
      kicker: '05 · AI & Hardware Ecosystem',
      title: 'Gemini Vision OCR, Thermal Printers & Gmail Alerts',
      subtitle: 'Connecting physical paper, thermal labelers, calendars, and host inboxes effortlessly',
      highlights: [
        { label: 'AI Vision OCR', value: 'Auto-Fill', detail: 'Scans envelopes, labels & NDAs' },
        { label: 'Thermal Print', value: '58/80mm · 4×6', detail: 'CSS print + WebUSB/Serial ESC/POS' },
        { label: 'Host Alerts', value: 'Gmail + Cal', detail: 'Confirmed email & calendar sync' },
      ],
      bullets: [
        'Camera OCR reads courier waybills, senders, tracking codes, and PDFs/scans via server-side Gemini.',
        'Direct thermal badge & adhesive parcel sticker printing removes handwritten tray tags.',
        'Integrated Google Calendar scheduling and permission-confirmed Gmail host arrival alerts.',
      ],
      accentTone: 'emerald',
    },
    {
      index: 7,
      kicker: '06 · Live Workspace Telemetry',
      title: 'Current Operations Snapshot',
      subtitle: `Real-time figures synchronized from ${brand} front desk operations`,
      highlights: [
        { label: 'On-Site / Total Visitors', value: `${m.onSiteVisitors} / ${m.totalVisitors}`, detail: 'Live lobby occupancy' },
        { label: 'Pending Mail / Open Tasks', value: `${m.pendingMail} / ${m.openTasks}`, detail: 'Active desk workload' },
        { label: 'Rooms Available / Keys Out', value: `${m.availableRooms}/${m.totalRooms} · ${m.activeKeys}`, detail: 'Space & asset utilization' },
      ],
      bullets: [
        `Mailroom Register: ${m.totalMail} total logs (${m.pendingMail} awaiting pickup, ${m.applicationFiles} application files).`,
        `Key Ledger Custody: ${m.activeKeys} active keys/passes checked out (${m.overdueKeys} flagged overdue).`,
        `Documents Vault & Governance: ${m.vaultDocs} archived scans · ${m.musterCompleted} completed muster logs.`,
      ],
      accentTone: 'blue',
    },
    {
      index: 8,
      kicker: '07 · Executive Recommendation',
      title: 'Deployment Impact & Governance Summary',
      subtitle: 'Standardizing front-desk excellence across headquarters and branch offices',
      highlights: [
        { label: 'Rollout Readiness', value: 'Production', detail: 'Zero-install browser + PWA rollout' },
        { label: 'Brand Control', value: 'Super Admin', detail: 'Locked company profile & letterheads' },
        { label: 'Vendor Support', value: 'bg Soft', detail: 'WhatsApp / Phone: +237 683768563' },
      ],
      bullets: [
        'Approve branch-wide deployment across primary reception desks and mailroom sorting bays.',
        'Standardize 80mm / 4×6 thermal printers at lobby kiosks for instant visitor & parcel labeling.',
        'Schedule monthly Emergency Muster drills and weekly executive PDF/PowerPoint operational reviews.',
      ],
      accentTone: 'navy',
    },
  ];
}

function addSlideFooter(slide: PptxGenJS.Slide, brandName: string, slideNum: number, totalSlides: number, darkTheme = false) {
  const lineColor = darkTheme ? '334155' : 'E2E8F0';
  const textColor = darkTheme ? '94A3B8' : '64748B';

  slide.addShape('line', {
    x: 0.6,
    y: 5.15,
    w: 8.8,
    h: 0,
    line: { color: lineColor, width: 0.75 },
  });

  slide.addText(`${brandName}  ·  Powered by bg Soft (+237 683768563)`, {
    x: 0.6,
    y: 5.22,
    w: 7.2,
    h: 0.25,
    fontSize: 9,
    fontFace: 'DM Sans',
    color: textColor,
  });

  slide.addText(`Slide ${slideNum} of ${totalSlides}`, {
    x: 8.0,
    y: 5.22,
    w: 1.4,
    h: 0.25,
    align: 'right',
    fontSize: 9,
    fontFace: 'Consolas',
    color: textColor,
  });
}

function isSupportedPptxImageDataUrl(url: string | undefined): url is string {
  if (!url) return false;
  return /^data:image\/(png|jpeg|jpg|gif);base64,/i.test(url);
}

export async function downloadExecutivePowerPoint(input: ExecutiveDeckInput): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 inches
  pptx.author = `${input.activeProfile.userName} · bg Soft`;
  pptx.company = input.companyProfile.companyName || 'bg Front Desk';
  pptx.subject = 'Executive Front Desk Operations Briefing';
  pptx.title = `${input.companyProfile.companyName || 'bg Front Desk'} — Executive Management Presentation`;

  const brandName = input.companyProfile.companyName || 'bg Front Desk';
  const slides = buildExecutiveSlideModels(input);
  const metrics = computeLiveDeckMetrics(input);
  const hasValidLogo = isSupportedPptxImageDataUrl(input.companyProfile.logoDataUrl);
  const todayLabel = new Date().toLocaleDateString('en-US', { dateStyle: 'long' });

  // Slide 1: Cover Slide (Deep Navy Executive Aesthetic)
  {
    const s1 = pptx.addSlide();
    s1.background = { color: '0F172A' };

    // Top royal-blue accent bar
    s1.addShape('rect', { x: 0, y: 0, w: 10, h: 0.12, fill: { color: '1D4ED8' } });

    if (hasValidLogo) {
      s1.addImage({
        data: input.companyProfile.logoDataUrl,
        x: 0.7,
        y: 0.65,
        w: 0.85,
        h: 0.85,
        sizing: { type: 'contain', w: 0.85, h: 0.85 },
      });
    }

    s1.addText('EXECUTIVE MANAGEMENT PRESENTATION', {
      x: hasValidLogo ? 1.75 : 0.7,
      y: 0.78,
      w: 7.5,
      h: 0.3,
      fontSize: 11,
      bold: true,
      fontFace: 'DM Sans',
      color: '60A5FA',
      charSpacing: 2,
    });

    s1.addText(brandName, {
      x: 0.7,
      y: 1.7,
      w: 8.6,
      h: 0.75,
      fontSize: 34,
      bold: true,
      fontFace: 'Plus Jakarta Sans',
      color: 'FFFFFF',
    });

    s1.addText('bg Front Desk: Unified Visitor Security, Mailroom OCR, Physical Key Ledger & Emergency Readiness', {
      x: 0.7,
      y: 2.5,
      w: 8.3,
      h: 0.65,
      fontSize: 16,
      fontFace: 'DM Sans',
      color: 'CBD5E1',
    });

    // Three summary cards on cover
    slides[0].highlights.forEach((hl, idx) => {
      const cx = 0.7 + idx * 2.95;
      s1.addShape('roundRect', {
        x: cx,
        y: 3.6,
        w: 2.75,
        h: 1.15,
        rectRadius: 0.08,
        fill: { color: '1E293B' },
        line: { color: '334155', width: 1 },
      });
      s1.addText(hl.label.toUpperCase(), {
        x: cx + 0.18,
        y: 3.74,
        w: 2.4,
        h: 0.22,
        fontSize: 8.5,
        bold: true,
        color: '94A3B8',
      });
      s1.addText(hl.value, {
        x: cx + 0.18,
        y: 3.98,
        w: 2.4,
        h: 0.34,
        fontSize: 16,
        bold: true,
        color: 'FFFFFF',
      });
      s1.addText(hl.detail, {
        x: cx + 0.18,
        y: 4.35,
        w: 2.4,
        h: 0.28,
        fontSize: 9,
        color: 'CBD5E1',
      });
    });

    s1.addText(`Prepared ${todayLabel}`, {
      x: 6.5,
      y: 0.78,
      w: 2.9,
      h: 0.3,
      align: 'right',
      fontSize: 10,
      color: '94A3B8',
    });

    addSlideFooter(s1, brandName, 1, slides.length, true);
  }

  // Slides 2 through 8: Clean Executive White Content Slides
  slides.slice(1).forEach((model) => {
    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };

    const accentHex =
      model.accentTone === 'emerald'
        ? '059669'
        : model.accentTone === 'amber'
          ? 'D97706'
          : model.accentTone === 'blue'
            ? '1D4ED8'
            : '0F172A';

    // Top thin header accent
    slide.addShape('rect', { x: 0, y: 0, w: 10, h: 0.08, fill: { color: accentHex } });

    if (hasValidLogo) {
      slide.addImage({
        data: input.companyProfile.logoDataUrl,
        x: 8.85,
        y: 0.32,
        w: 0.55,
        h: 0.55,
        sizing: { type: 'contain', w: 0.55, h: 0.55 },
      });
    }

    slide.addText(model.kicker.toUpperCase(), {
      x: 0.6,
      y: 0.3,
      w: 7.5,
      h: 0.24,
      fontSize: 9.5,
      bold: true,
      color: accentHex,
      charSpacing: 1.5,
    });

    slide.addText(model.title, {
      x: 0.6,
      y: 0.54,
      w: 8.1,
      h: 0.45,
      fontSize: 22,
      bold: true,
      fontFace: 'Plus Jakarta Sans',
      color: '0F172A',
    });

    slide.addText(model.subtitle, {
      x: 0.6,
      y: 0.98,
      w: 8.2,
      h: 0.3,
      fontSize: 11.5,
      color: '475569',
    });

    // 3 Highlight KPI boxes across top
    model.highlights.forEach((hl, idx) => {
      const boxX = 0.6 + idx * 3.0;
      slide.addShape('roundRect', {
        x: boxX,
        y: 1.45,
        w: 2.8,
        h: 1.1,
        rectRadius: 0.06,
        fill: { color: 'F8FAFC' },
        line: { color: 'E2E8F0', width: 1 },
      });
      slide.addText(hl.label, {
        x: boxX + 0.18,
        y: 1.57,
        w: 2.45,
        h: 0.22,
        fontSize: 9.5,
        bold: true,
        color: '64748B',
      });
      slide.addText(hl.value, {
        x: boxX + 0.18,
        y: 1.82,
        w: 2.45,
        h: 0.36,
        fontSize: 18,
        bold: true,
        fontFace: 'Plus Jakarta Sans',
        color: accentHex,
      });
      slide.addText(hl.detail, {
        x: boxX + 0.18,
        y: 2.2,
        w: 2.45,
        h: 0.26,
        fontSize: 9,
        color: '475569',
      });
    });

    // Special Slide 7 structured KPI table alongside executive notes
    if (model.index === 7) {
      const rows: PptxGenJS.TableRow[] = [
        [
          { text: 'Operational Domain', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF' } },
          { text: 'Current Metric', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF', align: 'right' } },
          { text: 'Status / Governance Note', options: { bold: true, fill: { color: '0F172A' }, color: 'FFFFFF' } },
        ],
        [
          { text: 'Visitors (On Site / Total)' },
          { text: `${metrics.onSiteVisitors} / ${metrics.totalVisitors}`, options: { align: 'right' } },
          { text: 'Auto-Checkout active & badge printing' },
        ],
        [
          { text: 'Mail & Parcels (Held / Total)' },
          { text: `${metrics.pendingMail} / ${metrics.totalMail}`, options: { align: 'right' } },
          { text: `${metrics.applicationFiles} job seeker dossiers tracked` },
        ],
        [
          { text: 'Key Ledger (Out / Overdue)' },
          { text: `${metrics.activeKeys} / ${metrics.overdueKeys}`, options: { align: 'right' } },
          { text: metrics.overdueKeys > 0 ? 'Overdue recovery alerts active' : 'All keys within return window' },
        ],
        [
          { text: 'Documents Vault & Tasks' },
          { text: `${metrics.vaultDocs} docs · ${metrics.openTasks} open`, options: { align: 'right' } },
          { text: 'Camera OCR & Task Auto-Sync enabled' },
        ],
        [
          { text: 'Rooms & Emergency Muster' },
          { text: `${metrics.availableRooms}/${metrics.totalRooms} rooms · ${metrics.musterCompleted} drills`, options: { align: 'right' } },
          { text: `${metrics.openTickets} open facility ticket(s)` },
        ],
      ];

      slide.addTable(rows, {
        x: 0.6,
        y: 2.75,
        w: 8.8,
        colW: [2.6, 1.8, 4.4],
        fontSize: 10.5,
        fontFace: 'DM Sans',
        color: '0F172A',
        border: { pt: 0.75, color: 'CBD5E1' },
        rowH: 0.36,
      });
    } else {
      // Structured executive key points container
      slide.addShape('roundRect', {
        x: 0.6,
        y: 2.78,
        w: 8.8,
        h: 2.15,
        rectRadius: 0.06,
        fill: { color: 'FFFFFF' },
        line: { color: 'E2E8F0', width: 1 },
      });

      slide.addText('Key Management Takeaways', {
        x: 0.85,
        y: 2.94,
        w: 4.5,
        h: 0.28,
        fontSize: 11,
        bold: true,
        color: '0F172A',
      });

      const bulletRuns = model.bullets.map((b) => ({
        text: b,
        options: {
          bullet: { code: '25AA', color: accentHex },
          paraSpaceAfter: 10,
          fontSize: 12,
          color: '334155',
        },
      }));

      slide.addText(bulletRuns, {
        x: 0.85,
        y: 3.3,
        w: 8.3,
        h: 1.5,
        valign: 'top',
      });
    }

    addSlideFooter(slide, brandName, model.index, slides.length, false);
  });

  const safeSlug = brandName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'bg-front-desk';
  const fileName = `${safeSlug}-top-management-presentation.pptx`;

  await pptx.writeFile({ fileName });
  return fileName;
}
