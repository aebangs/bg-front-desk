import { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { createInitialDeskState, DEFAULT_COMPANY_PROFILE } from '../data/seedData';
import { isSupportedLanguage, LanguageCode } from '../i18n/translations';
import {
  AccessRole,
  AutoCheckoutConfig,
  CompanyProfile,
  ContractorRecord,
  Delivery,
  DeskNotification,
  DeskTask,
  FacilityTicket,
  KeyLedgerItem,
  MusterSession,
  Room,
  RoomBooking,
  ScannedDocument,
  ShiftNote,
  StaffMember,
  Visitor,
} from '../types/frontdesk';
import { db, handleFirestoreError, OperationType } from './firebase';

export type ThemeMode = 'light' | 'dark';

export interface WorkspacePreferences {
  activeRole: AccessRole;
  autoCheckoutConfig: AutoCheckoutConfig;
  theme: ThemeMode;
  language: LanguageCode;
  isSuperAdmin: boolean;
}

export const SUPER_ADMIN_EMAIL = 'aebangsi@gmail.com';

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return VALID_ID_RE.test(cleaned) && cleaned.length > 0
    ? cleaned
    : `${fallbackPrefix}-${Date.now()}`;
}

function clampStr(value: string | undefined, maxLen: number): string | undefined {
  if (value === undefined) return undefined;
  return value.slice(0, maxLen);
}

function clampReqStr(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function clampDuration(mins: number): number {
  if (!Number.isFinite(mins)) return 90;
  return Math.min(1440, Math.max(5, Math.round(mins)));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

function sanitizeLogoDataUrl(url: string | undefined): string {
  if (!url) return '';
  if (url.length > 350000) return '';
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url;
  }
  return '';
}

function sanitizeDocumentDataUrl(url: string): string {
  if (!url || url.length > 745000) {
    throw new Error('Scanned document payload exceeds the 745KB cloud storage limit.');
  }
  if (!/^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    throw new Error('Unsupported document format. Use PNG, JPEG, WebP, or PDF.');
  }
  return url;
}

export async function checkIsSuperAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL) {
    return true;
  }
  if (!user.emailVerified) return false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export function companyProfileToFirestorePayload(
  profile: CompanyProfile,
  ownerId: string,
  includeCreatedAt = true
) {
  const base = {
    ownerId,
    companyName: clampReqStr(profile.companyName, 160, 'bg Front Desk'),
    tagline: (profile.tagline || '').slice(0, 200),
    logoDataUrl: sanitizeLogoDataUrl(profile.logoDataUrl),
    portraitLetterheadUrl: sanitizeLogoDataUrl(profile.portraitLetterheadUrl),
    landscapeLetterheadUrl: sanitizeLogoDataUrl(profile.landscapeLetterheadUrl),
    registrationNumber: (profile.registrationNumber || '').slice(0, 100),
    address: (profile.address || '').slice(0, 300),
    phone: (profile.phone || '').slice(0, 64),
    email: (profile.email || '').slice(0, 200),
    website: (profile.website || '').slice(0, 240),
    updatedAt: serverTimestamp(),
  };
  return includeCreatedAt ? { ...base, createdAt: serverTimestamp() } : base;
}

export function visitorToFirestorePayload(v: Visitor, ownerId: string) {
  return stripUndefined({
    ownerId,
    badgeCode: clampReqStr(v.badgeCode, 32, 'BG-0000'),
    fullName: clampReqStr(v.fullName, 120, 'Guest'),
    company: clampReqStr(v.company, 120, 'Visitor'),
    email: clampStr(v.email, 200),
    phone: clampStr(v.phone, 40),
    purpose: v.purpose,
    hostId: clampReqStr(v.hostId, 128, 'st-1'),
    hostName: clampReqStr(v.hostName, 120, 'Front Desk Host'),
    status: v.status,
    ndaSigned: Boolean(v.ndaSigned),
    expectedTime: clampReqStr(v.expectedTime, 32, '09:00'),
    expectedDurationMins: clampDuration(v.expectedDurationMins),
    checkInTime: clampStr(v.checkInTime, 32),
    checkInTimestamp: typeof v.checkInTimestamp === 'number' ? v.checkInTimestamp : undefined,
    checkOutTime: clampStr(v.checkOutTime, 32),
    autoCheckedOut: typeof v.autoCheckedOut === 'boolean' ? v.autoCheckedOut : undefined,
    notifiedAt: clampStr(v.notifiedAt, 32),
    notes: clampStr(v.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function deliveryToFirestorePayload(d: Delivery, ownerId: string) {
  return stripUndefined({
    ownerId,
    direction: d.direction === 'Outgoing' ? 'Outgoing' : 'Incoming',
    referenceCode: clampStr(d.referenceCode, 64),
    referenceMode: d.referenceMode === 'Custom' ? 'Custom' : 'Auto',
    trackingCode: clampReqStr(d.trackingCode, 64, d.referenceCode || 'TRK-000'),
    subject: clampReqStr(d.subject, 160, 'Mail Item'),
    sender: clampReqStr(d.sender, 120, 'External Sender'),
    carrier: d.carrier,
    recipientId: clampReqStr(d.recipientId, 128, 'st-1'),
    recipientName: clampReqStr(d.recipientName, 120, 'Staff Member'),
    department: clampReqStr(d.department, 80, 'Operations'),
    departmentLeadName: clampReqStr(d.departmentLeadName, 120, 'Department In-Charge'),
    packageType: d.packageType,
    isJobApplication:
      typeof d.isJobApplication === 'boolean'
        ? d.isJobApplication
        : d.packageType === 'Application File',
    applicantName: clampStr(d.applicantName, 120),
    positionApplied: clampStr(d.positionApplied, 140),
    applicantEmail: clampStr(d.applicantEmail, 200),
    applicantPhone: clampStr(d.applicantPhone, 40),
    storageBay: clampReqStr(d.storageBay, 64, 'Mail Tray 1'),
    arrivedAt: clampReqStr(d.arrivedAt, 48, '09:00'),
    notifiedAt: clampStr(d.notifiedAt, 48),
    managerNotifiedAt: clampStr(d.managerNotifiedAt, 48),
    deptLeadNotifiedAt: clampStr(d.deptLeadNotifiedAt, 48),
    pickedUpAt: clampStr(d.pickedUpAt, 48),
    status: d.status,
    requiresAction: Boolean(d.requiresAction),
    actionDueTime: clampStr(d.actionDueTime, 32),
    linkedTaskId: clampStr(d.linkedTaskId, 128),
    calendarSyncedAt: clampStr(d.calendarSyncedAt, 32),
    calendarEventLink: clampStr(d.calendarEventLink, 500),
    notes: clampStr(d.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function scannedDocumentToFirestorePayload(d: ScannedDocument, ownerId: string) {
  const safeDataUrl = sanitizeDocumentDataUrl(d.fileDataUrl);
  return stripUndefined({
    ownerId,
    referenceCode: clampReqStr(d.referenceCode, 64, 'DOC-2026-001'),
    title: clampReqStr(d.title, 160, 'Scanned Document'),
    category: d.category,
    sourceMethod: d.sourceMethod,
    mimeType: d.mimeType,
    fileName: clampReqStr(d.fileName, 180, 'scan.png'),
    fileSizeBytes: Math.min(750000, Math.max(1, Math.round(d.fileSizeBytes || safeDataUrl.length))),
    fileDataUrl: safeDataUrl,
    department: clampReqStr(d.department, 80, 'Operations'),
    uploadedBy: clampReqStr(d.uploadedBy, 120, 'Front Desk'),
    scannedAt: clampReqStr(d.scannedAt, 48, 'Today'),
    linkedRef: clampStr(d.linkedRef, 64),
    notes: clampStr(d.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function taskToFirestorePayload(t: DeskTask, ownerId: string) {
  return stripUndefined({
    ownerId,
    title: clampReqStr(t.title, 180, 'Admin Task'),
    description: (t.description || '').slice(0, 600),
    category: t.category,
    priority: t.priority,
    status: t.status,
    department: clampReqStr(t.department, 80, 'Operations'),
    assigneeName: clampReqStr(t.assigneeName, 120, 'Jordan Reyes'),
    createdBy: clampReqStr(t.createdBy, 120, 'Admin Assistant'),
    createdAtLabel: clampReqStr(t.createdAt, 48, '09:00'),
    dueTime: clampReqStr(t.dueTime, 32, '16:00'),
    sourceMailId: clampStr(t.sourceMailId, 128),
    autoSyncedFromMail: typeof t.autoSyncedFromMail === 'boolean' ? t.autoSyncedFromMail : undefined,
    calendarSyncedAt: clampStr(t.calendarSyncedAt, 32),
    calendarEventLink: clampStr(t.calendarEventLink, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function notificationToFirestorePayload(n: DeskNotification, ownerId: string) {
  return stripUndefined({
    ownerId,
    recipientRole: n.recipientRole,
    department: clampStr(n.department, 80),
    title: clampReqStr(n.title, 160, 'Notification'),
    message: clampReqStr(n.message, 500, 'Desk alert'),
    createdAtLabel: clampReqStr(n.createdAt, 48, '09:00'),
    read: Boolean(n.read),
    relatedMailId: clampStr(n.relatedMailId, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function roomToFirestorePayload(r: Room, ownerId: string) {
  return stripUndefined({
    ownerId,
    name: clampReqStr(r.name, 120, 'Conference Room'),
    floor: clampReqStr(r.floor, 64, 'Floor 1'),
    capacity: Math.min(500, Math.max(1, Math.round(r.capacity || 4))),
    amenities: (r.amenities || []).slice(0, 20).map((a) => a.slice(0, 80)),
    status: r.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function bookingToFirestorePayload(b: RoomBooking, ownerId: string) {
  return stripUndefined({
    ownerId,
    roomId: clampReqStr(b.roomId, 128, 'rm-1'),
    roomName: clampReqStr(b.roomName, 120, 'Room'),
    title: clampReqStr(b.title, 160, 'Meeting'),
    organizerName: clampReqStr(b.organizerName, 120, 'Organizer'),
    startTime: clampReqStr(b.startTime, 32, '09:00'),
    endTime: clampReqStr(b.endTime, 32, '10:00'),
    attendeesCount: Math.min(500, Math.max(1, Math.round(b.attendeesCount || 1))),
    status: b.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function staffToFirestorePayload(s: StaffMember, ownerId: string) {
  return stripUndefined({
    ownerId,
    name: clampReqStr(s.name, 120, 'Staff Member'),
    role: clampReqStr(s.role, 120, 'Staff'),
    department: clampReqStr(s.department, 80, 'Operations'),
    isDepartmentLead: typeof s.isDepartmentLead === 'boolean' ? s.isDepartmentLead : undefined,
    email: clampReqStr(s.email, 200, 'staff@bgfrontdesk.com'),
    phone: clampStr(s.phone, 40),
    extension: clampReqStr(s.extension, 24, 'x4000'),
    deskLocation: clampReqStr(s.deskLocation, 120, 'Floor 1'),
    avatarUrl: clampStr(s.avatarUrl, 300),
    availability: s.availability,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function shiftNoteToFirestorePayload(n: ShiftNote, ownerId: string) {
  return stripUndefined({
    ownerId,
    authorName: clampReqStr(n.authorName, 120, 'Coordinator'),
    shiftLabel: n.shiftLabel,
    createdAtLabel: clampReqStr(n.createdAt, 48, '09:00'),
    category: n.category,
    message: clampReqStr(n.message, 600, 'Shift handover note'),
    resolved: Boolean(n.resolved),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function keyLedgerToFirestorePayload(k: KeyLedgerItem, ownerId: string) {
  return stripUndefined({
    ownerId,
    code: clampReqStr(k.code, 40, 'KEY-01'),
    label: clampReqStr(k.label, 140, 'Access Key'),
    category: k.category,
    holderName: clampReqStr(k.holderName, 120, 'Visitor'),
    holderType: k.holderType,
    linkedRef: clampStr(k.linkedRef, 64),
    issuedAt: clampReqStr(k.issuedAt, 48, 'Today'),
    expectedReturnTime: clampReqStr(k.expectedReturnTime, 32, '17:00'),
    returnedAt: clampStr(k.returnedAt, 48),
    status: k.status,
    notes: clampStr(k.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function contractorToFirestorePayload(c: ContractorRecord, ownerId: string) {
  return stripUndefined({
    ownerId,
    contractorName: clampReqStr(c.contractorName, 120, 'Contractor'),
    company: clampReqStr(c.company, 140, 'Vendor Co.'),
    trade: clampReqStr(c.trade, 100, 'General Maintenance'),
    phone: (c.phone || '').slice(0, 40),
    email: (c.email || '').slice(0, 200),
    insurancePolicy: clampReqStr(c.insurancePolicy, 80, 'COI-PENDING'),
    insuranceExpiry: clampReqStr(c.insuranceExpiry, 32, '2027-01-01'),
    inductionPassed: Boolean(c.inductionPassed),
    inductionExpiry: clampReqStr(c.inductionExpiry, 32, '2027-01-01'),
    workPermitRef: clampStr(c.workPermitRef, 64),
    status: c.status,
    notes: clampStr(c.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function facilityTicketToFirestorePayload(f: FacilityTicket, ownerId: string) {
  return stripUndefined({
    ownerId,
    ticketCode: clampReqStr(f.ticketCode, 40, 'FC-001'),
    title: clampReqStr(f.title, 160, 'Facility Issue'),
    location: clampReqStr(f.location, 120, 'Main Lobby'),
    roomId: clampStr(f.roomId, 128),
    category: f.category,
    priority: f.priority,
    reportedBy: clampReqStr(f.reportedBy, 120, 'Front Desk'),
    assignedTo: clampReqStr(f.assignedTo, 120, 'Facilities Lead'),
    status: f.status,
    createdAtLabel: clampReqStr(f.createdAtLabel, 48, 'Today'),
    resolvedAtLabel: clampStr(f.resolvedAtLabel, 48),
    linkedTaskId: clampStr(f.linkedTaskId, 128),
    notes: clampStr(f.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function musterSessionToFirestorePayload(m: MusterSession, ownerId: string) {
  return stripUndefined({
    ownerId,
    drillCode: clampReqStr(m.drillCode, 40, 'MST-01'),
    reason: clampReqStr(m.reason, 160, 'Emergency Evacuation Drill'),
    startedAtLabel: clampReqStr(m.startedAtLabel, 48, 'Now'),
    completedAtLabel: clampStr(m.completedAtLabel, 48),
    initiatedBy: clampReqStr(m.initiatedBy, 120, 'Safety Officer'),
    status: m.status,
    totalExpected: Math.min(500, Math.max(0, Math.round(m.totalExpected || 0))),
    accountedIds: (m.accountedIds || []).slice(0, 200).map((s) => String(s).slice(0, 128)),
    missingNames: (m.missingNames || []).slice(0, 200).map((s) => String(s).slice(0, 120)),
    notes: clampStr(m.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

async function seedInitialSubcollections(user: User, includeCompanyDoc = false) {
  const seed = createInitialDeskState();
  const batch = writeBatch(db);

  if (user.email) {
    batch.set(doc(db, 'users', user.uid, 'private', 'profile'), {
      ownerId: user.uid,
      email: clampReqStr(user.email, 200, 'user@bgfrontdesk.com'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (includeCompanyDoc) {
    batch.set(
      doc(db, 'users', user.uid, 'company', 'profile'),
      companyProfileToFirestorePayload(DEFAULT_COMPANY_PROFILE, user.uid, true)
    );
  }

  for (const v of seed.visitors) {
    batch.set(
      doc(db, 'users', user.uid, 'visitors', sanitizeId(v.id, 'vis')),
      visitorToFirestorePayload(v, user.uid)
    );
  }
  for (const d of seed.deliveries) {
    batch.set(
      doc(db, 'users', user.uid, 'deliveries', sanitizeId(d.id, 'del')),
      deliveryToFirestorePayload(d, user.uid)
    );
  }
  for (const docItem of seed.documents) {
    batch.set(
      doc(db, 'users', user.uid, 'documents', sanitizeId(docItem.id, 'doc')),
      scannedDocumentToFirestorePayload(docItem, user.uid)
    );
  }
  for (const t of seed.tasks) {
    batch.set(
      doc(db, 'users', user.uid, 'tasks', sanitizeId(t.id, 'tsk')),
      taskToFirestorePayload(t, user.uid)
    );
  }
  for (const n of seed.notifications) {
    batch.set(
      doc(db, 'users', user.uid, 'notifications', sanitizeId(n.id, 'ntf')),
      notificationToFirestorePayload(n, user.uid)
    );
  }
  for (const r of seed.rooms) {
    batch.set(
      doc(db, 'users', user.uid, 'rooms', sanitizeId(r.id, 'rm')),
      roomToFirestorePayload(r, user.uid)
    );
  }
  for (const b of seed.bookings) {
    batch.set(
      doc(db, 'users', user.uid, 'bookings', sanitizeId(b.id, 'bk')),
      bookingToFirestorePayload(b, user.uid)
    );
  }
  for (const s of seed.staff) {
    batch.set(
      doc(db, 'users', user.uid, 'staff', sanitizeId(s.id, 'st')),
      staffToFirestorePayload(s, user.uid)
    );
  }
  for (const sn of seed.shiftNotes) {
    batch.set(
      doc(db, 'users', user.uid, 'shiftNotes', sanitizeId(sn.id, 'sn')),
      shiftNoteToFirestorePayload(sn, user.uid)
    );
  }
  for (const k of seed.keysLedger) {
    batch.set(
      doc(db, 'users', user.uid, 'keysLedger', sanitizeId(k.id, 'key')),
      keyLedgerToFirestorePayload(k, user.uid)
    );
  }
  for (const c of seed.contractors) {
    batch.set(
      doc(db, 'users', user.uid, 'contractors', sanitizeId(c.id, 'con')),
      contractorToFirestorePayload(c, user.uid)
    );
  }
  for (const ft of seed.facilityTickets) {
    batch.set(
      doc(db, 'users', user.uid, 'facilityTickets', sanitizeId(ft.id, 'fac')),
      facilityTicketToFirestorePayload(ft, user.uid)
    );
  }
  for (const ms of seed.musterSessions) {
    batch.set(
      doc(db, 'users', user.uid, 'musterLogs', sanitizeId(ms.id, 'mst')),
      musterSessionToFirestorePayload(ms, user.uid)
    );
  }

  await batch.commit();
}

export async function ensureUserWorkspaceInitialized(
  user: User,
  defaultTheme: ThemeMode,
  defaultLanguage: LanguageCode = 'en'
): Promise<WorkspacePreferences> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const isSuperAdmin = await checkIsSuperAdmin(user);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      // Only Super Admin may initialize/create the company profile doc if missing
      if (isSuperAdmin) {
        const companyRef = doc(db, 'users', user.uid, 'company', 'profile');
        const companySnap = await getDoc(companyRef);
        if (!companySnap.exists()) {
          await setDoc(
            companyRef,
            companyProfileToFirestorePayload(DEFAULT_COMPANY_PROFILE, user.uid, true)
          );
        }
      }
      const storedRole = (data.activeRole as AccessRole) || 'Admin Assistant';
      const safeRole: AccessRole =
        storedRole === 'Super Admin' && !isSuperAdmin ? 'Admin Assistant' : storedRole;
      const safeLanguage: LanguageCode = isSupportedLanguage(data.language)
        ? data.language
        : defaultLanguage;

      return {
        activeRole: safeRole,
        autoCheckoutConfig: {
          enabled: typeof data.autoCheckoutEnabled === 'boolean' ? data.autoCheckoutEnabled : true,
          defaultDurationMins:
            typeof data.defaultDurationMins === 'number' ? data.defaultDurationMins : 90,
        },
        theme: data.theme === 'dark' ? 'dark' : 'light',
        language: safeLanguage,
        isSuperAdmin,
      };
    }

    const initialRole: AccessRole = isSuperAdmin ? 'Super Admin' : 'Admin Assistant';
    const safeDefaultLang: LanguageCode = isSupportedLanguage(defaultLanguage)
      ? defaultLanguage
      : 'en';

    // Create root workspace doc first so Master Gate (exists(/users/$(userId))) passes for subcollections
    await setDoc(userRef, {
      ownerId: user.uid,
      displayName: clampReqStr(user.displayName || 'Front Desk Coordinator', 120, 'Coordinator'),
      activeRole: initialRole,
      autoCheckoutEnabled: true,
      defaultDurationMins: 90,
      theme: defaultTheme,
      language: safeDefaultLang,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await seedInitialSubcollections(user, isSuperAdmin);

    return {
      activeRole: initialRole,
      autoCheckoutConfig: { enabled: true, defaultDurationMins: 90 },
      theme: defaultTheme,
      language: safeDefaultLang,
      isSuperAdmin,
    };
  } catch (error: unknown) {
    const anyErr = error as { code?: string; message?: string } | null;
    if (
      anyErr?.code === 'unavailable' ||
      anyErr?.code === 'failed-precondition' ||
      anyErr?.message?.includes('the client is offline') ||
      anyErr?.message?.includes('The operation could not be completed') ||
      anyErr?.message?.includes('Could not reach Cloud Firestore backend')
    ) {
      console.warn('Workspace initialization operating in offline mode with cached/default preferences.');
      const isSuperAdmin = user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL;
      return {
        activeRole: isSuperAdmin ? 'Super Admin' : 'Admin Assistant',
        autoCheckoutConfig: { enabled: true, defaultDurationMins: 90 },
        theme: defaultTheme,
        language: defaultLanguage,
        isSuperAdmin,
      };
    }
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveCompanyProfileDoc(userId: string, profile: CompanyProfile) {
  const path = `users/${userId}/company/profile`;
  const ref = doc(db, 'users', userId, 'company', 'profile');
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const { ownerId: _ignoredOwner, ...updatable } = companyProfileToFirestorePayload(
        profile,
        userId,
        false
      );
      await updateDoc(ref, updatable);
    } else {
      await setDoc(ref, companyProfileToFirestorePayload(profile, userId, true));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateWorkspaceDoc(
  userId: string,
  patch: Partial<{
    activeRole: AccessRole;
    autoCheckoutEnabled: boolean;
    defaultDurationMins: number;
    theme: ThemeMode;
    language: LanguageCode;
  }>
) {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetWorkspaceData(
  user: User,
  existingIds: {
    visitors: string[];
    deliveries: string[];
    documents: string[];
    tasks: string[];
    notifications: string[];
    rooms: string[];
    bookings: string[];
    staff: string[];
    shiftNotes: string[];
    keysLedger: string[];
    contractors: string[];
    facilityTickets: string[];
    musterSessions: string[];
  }
) {
  const path = `users/${user.uid}`;
  try {
    const allDeletes: Array<{ col: string; id: string }> = [
      ...existingIds.visitors.map((id) => ({ col: 'visitors', id })),
      ...existingIds.deliveries.map((id) => ({ col: 'deliveries', id })),
      ...existingIds.documents.map((id) => ({ col: 'documents', id })),
      ...existingIds.tasks.map((id) => ({ col: 'tasks', id })),
      ...existingIds.notifications.map((id) => ({ col: 'notifications', id })),
      ...existingIds.rooms.map((id) => ({ col: 'rooms', id })),
      ...existingIds.bookings.map((id) => ({ col: 'bookings', id })),
      ...existingIds.staff.map((id) => ({ col: 'staff', id })),
      ...existingIds.shiftNotes.map((id) => ({ col: 'shiftNotes', id })),
      ...existingIds.keysLedger.map((id) => ({ col: 'keysLedger', id })),
      ...existingIds.contractors.map((id) => ({ col: 'contractors', id })),
      ...existingIds.facilityTickets.map((id) => ({ col: 'facilityTickets', id })),
      ...existingIds.musterSessions.map((id) => ({ col: 'musterLogs', id })),
    ];

    for (let i = 0; i < allDeletes.length; i += 400) {
      const deleteBatch = writeBatch(db);
      for (const item of allDeletes.slice(i, i + 400)) {
        deleteBatch.delete(doc(db, 'users', user.uid, item.col, item.id));
      }
      await deleteBatch.commit();
    }

    await seedInitialSubcollections(user, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createScannedDocumentDoc(userId: string, docItem: ScannedDocument) {
  const id = sanitizeId(docItem.id, 'doc');
  const path = `users/${userId}/documents/${id}`;
  try {
    await setDoc(
      doc(db, 'users', userId, 'documents', id),
      scannedDocumentToFirestorePayload(docItem, userId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteScannedDocumentDoc(userId: string, docId: string) {
  const path = `users/${userId}/documents/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'documents', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createVisitorDoc(userId: string, visitor: Visitor) {
  const id = sanitizeId(visitor.id, 'vis');
  const path = `users/${userId}/visitors/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'visitors', id), visitorToFirestorePayload(visitor, userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVisitorDoc(
  userId: string,
  visitorId: string,
  patch: Record<string, unknown>
) {
  const path = `users/${userId}/visitors/${visitorId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'visitors', visitorId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createDeliveryAndSideEffects(
  userId: string,
  delivery: Delivery,
  notifications: DeskNotification[],
  autoTask: DeskTask | null
) {
  const path = `users/${userId}/deliveries/${delivery.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'users', userId, 'deliveries', sanitizeId(delivery.id, 'del')),
      deliveryToFirestorePayload(delivery, userId)
    );
    for (const n of notifications) {
      batch.set(
        doc(db, 'users', userId, 'notifications', sanitizeId(n.id, 'ntf')),
        notificationToFirestorePayload(n, userId)
      );
    }
    if (autoTask) {
      batch.set(
        doc(db, 'users', userId, 'tasks', sanitizeId(autoTask.id, 'tsk')),
        taskToFirestorePayload(autoTask, userId)
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function importDeliveriesBatch(
  userId: string,
  deliveries: Delivery[],
  autoTasks: DeskTask[],
  notifications: DeskNotification[]
) {
  const path = `users/${userId}/deliveries`;
  try {
    const ops: Array<() => { ref: ReturnType<typeof doc>; payload: Record<string, unknown> }> = [
      ...deliveries.map((d) => () => ({
        ref: doc(db, 'users', userId, 'deliveries', sanitizeId(d.id, 'del')),
        payload: deliveryToFirestorePayload(d, userId),
      })),
      ...autoTasks.map((t) => () => ({
        ref: doc(db, 'users', userId, 'tasks', sanitizeId(t.id, 'tsk')),
        payload: taskToFirestorePayload(t, userId),
      })),
      ...notifications.map((n) => () => ({
        ref: doc(db, 'users', userId, 'notifications', sanitizeId(n.id, 'ntf')),
        payload: notificationToFirestorePayload(n, userId),
      })),
    ];

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const buildOp of ops.slice(i, i + 400)) {
        const { ref, payload } = buildOp();
        batch.set(ref, payload);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDeliveryDoc(
  userId: string,
  deliveryId: string,
  patch: Record<string, unknown>,
  optionalAutoTask?: DeskTask | null,
  optionalNotification?: DeskNotification | null
) {
  const path = `users/${userId}/deliveries/${deliveryId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', userId, 'deliveries', deliveryId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
    if (optionalAutoTask) {
      batch.set(
        doc(db, 'users', userId, 'tasks', sanitizeId(optionalAutoTask.id, 'tsk')),
        taskToFirestorePayload(optionalAutoTask, userId)
      );
    }
    if (optionalNotification) {
      batch.set(
        doc(db, 'users', userId, 'notifications', sanitizeId(optionalNotification.id, 'ntf')),
        notificationToFirestorePayload(optionalNotification, userId)
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createTaskDoc(userId: string, task: DeskTask) {
  const id = sanitizeId(task.id, 'tsk');
  const path = `users/${userId}/tasks/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'tasks', id), taskToFirestorePayload(task, userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskDoc(
  userId: string,
  taskId: string,
  patch: Record<string, unknown>
) {
  const path = `users/${userId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'tasks', taskId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskDoc(userId: string, taskId: string) {
  const path = `users/${userId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markNotificationReadDoc(userId: string, notificationId: string) {
  const path = `users/${userId}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notifications', notificationId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsReadDocs(userId: string, unreadIds: string[]) {
  if (unreadIds.length === 0) return;
  const path = `users/${userId}/notifications`;
  try {
    const batch = writeBatch(db);
    for (const id of unreadIds) {
      batch.update(doc(db, 'users', userId, 'notifications', id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createBookingAndUpdateRoomDoc(
  userId: string,
  booking: RoomBooking,
  newRoomStatus?: Room['status']
) {
  const path = `users/${userId}/bookings/${booking.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'users', userId, 'bookings', sanitizeId(booking.id, 'bk')),
      bookingToFirestorePayload(booking, userId)
    );
    if (newRoomStatus) {
      batch.update(doc(db, 'users', userId, 'rooms', booking.roomId), {
        status: newRoomStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookingAndRoomDoc(
  userId: string,
  bookingId: string,
  bookingStatus: RoomBooking['status'],
  roomId: string,
  newRoomStatus?: Room['status']
) {
  const path = `users/${userId}/bookings/${bookingId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', userId, 'bookings', bookingId), {
      status: bookingStatus,
      updatedAt: serverTimestamp(),
    });
    if (newRoomStatus) {
      batch.update(doc(db, 'users', userId, 'rooms', roomId), {
        status: newRoomStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRoomStatusDoc(
  userId: string,
  roomId: string,
  status: Room['status']
) {
  const path = `users/${userId}/rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'rooms', roomId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStaffAvailabilityDoc(
  userId: string,
  staffId: string,
  availability: StaffMember['availability']
) {
  const path = `users/${userId}/staff/${staffId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'staff', staffId), {
      availability,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createShiftNoteDoc(userId: string, note: ShiftNote) {
  const id = sanitizeId(note.id, 'sn');
  const path = `users/${userId}/shiftNotes/${id}`;
  try {
    await setDoc(
      doc(db, 'users', userId, 'shiftNotes', id),
      shiftNoteToFirestorePayload(note, userId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShiftNoteResolvedDoc(
  userId: string,
  noteId: string,
  resolved: boolean
) {
  const path = `users/${userId}/shiftNotes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'shiftNotes', noteId), {
      resolved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createKeyLedgerDoc(userId: string, item: KeyLedgerItem) {
  const id = sanitizeId(item.id, 'key');
  const path = `users/${userId}/keysLedger/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'keysLedger', id), keyLedgerToFirestorePayload(item, userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateKeyLedgerDoc(
  userId: string,
  keyId: string,
  patch: Record<string, unknown>
) {
  const path = `users/${userId}/keysLedger/${keyId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'keysLedger', keyId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createContractorDoc(userId: string, item: ContractorRecord) {
  const id = sanitizeId(item.id, 'con');
  const path = `users/${userId}/contractors/${id}`;
  try {
    await setDoc(
      doc(db, 'users', userId, 'contractors', id),
      contractorToFirestorePayload(item, userId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContractorDoc(
  userId: string,
  contractorId: string,
  patch: Record<string, unknown>
) {
  const path = `users/${userId}/contractors/${contractorId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'contractors', contractorId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createFacilityTicketDoc(
  userId: string,
  ticket: FacilityTicket,
  optionalTask?: DeskTask | null,
  roomToMaintenanceId?: string
) {
  const id = sanitizeId(ticket.id, 'fac');
  const path = `users/${userId}/facilityTickets/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'users', userId, 'facilityTickets', id),
      facilityTicketToFirestorePayload(ticket, userId)
    );
    if (optionalTask) {
      batch.set(
        doc(db, 'users', userId, 'tasks', sanitizeId(optionalTask.id, 'tsk')),
        taskToFirestorePayload(optionalTask, userId)
      );
    }
    if (roomToMaintenanceId) {
      batch.update(doc(db, 'users', userId, 'rooms', roomToMaintenanceId), {
        status: 'Maintenance',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFacilityTicketDoc(
  userId: string,
  ticketId: string,
  patch: Record<string, unknown>,
  roomToRestoreId?: string
) {
  const path = `users/${userId}/facilityTickets/${ticketId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', userId, 'facilityTickets', ticketId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
    if (roomToRestoreId) {
      batch.update(doc(db, 'users', userId, 'rooms', roomToRestoreId), {
        status: 'Available',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createMusterSessionDoc(userId: string, session: MusterSession) {
  const id = sanitizeId(session.id, 'mst');
  const path = `users/${userId}/musterLogs/${id}`;
  try {
    await setDoc(
      doc(db, 'users', userId, 'musterLogs', id),
      musterSessionToFirestorePayload(session, userId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMusterSessionDoc(
  userId: string,
  musterId: string,
  patch: Record<string, unknown>
) {
  const path = `users/${userId}/musterLogs/${musterId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'musterLogs', musterId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
