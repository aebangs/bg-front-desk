import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { CheckCircle2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { BgLogo } from './components/BgLogo';
import { CompanyAndReportsView } from './components/CompanyAndReportsView';
import { DashboardView } from './components/DashboardView';
import { DeliveriesView } from './components/DeliveriesView';
import { DeveloperFooter } from './components/DeveloperFooter';
import { DocumentsView } from './components/DocumentsView';
import { EmergencyMusterView } from './components/EmergencyMusterView';
import { ImportMailCsvModal } from './components/ImportMailCsvModal';
import { KeysLedgerView } from './components/KeysLedgerView';
import { Lobby3DView } from './components/Lobby3DView';
import { LobbyOverview } from './components/LobbyOverview';
import {
  AddTaskModal,
  BookRoomModal,
  CalendarSyncConfirmModal,
  CheckInVisitorModal,
  EmailConfirmModal,
  LogDeliveryModal,
  ParcelStickerModal,
  PendingCalendarSyncItem,
  PendingHostEmailItem,
  VisitorPassModal,
} from './components/Modals';
import { PresentationModal } from './components/PresentationModal';
import { RoomsView } from './components/RoomsView';
import { Sidebar } from './components/Sidebar';
import { StaffAndShiftView } from './components/StaffAndShiftView';
import { TasksView } from './components/TasksView';
import { TopBar } from './components/TopBar';
import { VisitorsView } from './components/VisitorsView';
import {
  ACCESS_PROFILES,
  createInitialDeskState,
  DEFAULT_COMPANY_PROFILE,
} from './data/seedData';
import { useOnlineStatus } from './hooks/usePWA';
import { I18nProvider, loadInitialLanguage } from './i18n/I18nContext';
import { isSupportedLanguage, LanguageCode, translate } from './i18n/translations';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  signOutWorkspace,
  testConnection,
} from './lib/firebase';
import {
  createBookingAndUpdateRoomDoc,
  createDeliveryAndSideEffects,
  createKeyLedgerDoc,
  createMusterSessionDoc,
  createScannedDocumentDoc,
  createShiftNoteDoc,
  createTaskDoc,
  createVisitorDoc,
  deleteScannedDocumentDoc,
  deleteTaskDoc,
  ensureUserWorkspaceInitialized,
  importDeliveriesBatch,
  markAllNotificationsReadDocs,
  markNotificationReadDoc,
  resetWorkspaceData,
  saveCompanyProfileDoc,
  ThemeMode,
  updateBookingAndRoomDoc,
  updateDeliveryDoc,
  updateKeyLedgerDoc,
  updateMusterSessionDoc,
  updateRoomStatusDoc,
  updateShiftNoteResolvedDoc,
  updateStaffAvailabilityDoc,
  updateTaskDoc,
  updateVisitorDoc,
  updateWorkspaceDoc,
} from './lib/firestoreSync';
import {
  clearCalendarAccessToken,
  createGoogleCalendarEvent,
  getCalendarAccessToken,
  initCalendarAuth,
  sendGmailMessage,
  signInForGoogleCalendar,
} from './lib/googleCalendar';
import {
  AccessRole,
  AutoCheckoutConfig,
  Carrier,
  CompanyProfile,
  Delivery,
  DeliveryStatus,
  DeskNotification,
  DeskState,
  DeskTask,
  DeskView,
  DocumentCategory,
  DocumentMimeType,
  DocumentSourceMethod,
  KeyAssetCategory,
  KeyAssetStatus,
  KeyHolderType,
  KeyLedgerItem,
  MailDirection,
  MusterDrillStatus,
  MusterSession,
  PackageType,
  ParsedMailDraft,
  ReferenceMode,
  ReportKind,
  Room,
  RoomBooking,
  ScannedDocument,
  ShiftCategory,
  ShiftNote,
  StaffAvailability,
  StaffMember,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  Visitor,
  VisitorPurpose,
} from './types/frontdesk';

const THEME_PREF_KEY = 'bg_front_desk_theme_v1';

function getFormattedTime(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getHeaderClockLabel(date: Date, lang: LanguageCode = 'en'): string {
  return date.toLocaleString(lang, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_PREF_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [language, setLanguage] = useState<LanguageCode>(loadInitialLanguage);
  const [state, setState] = useState<DeskState>(() => createInitialDeskState());
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [activeRole, setActiveRole] = useState<AccessRole>('Admin Assistant');
  const [activeView, setActiveView] = useState<DeskView>('lobby');
  const [searchFilterQuery, setSearchFilterQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { isOnline } = useOnlineStatus();
  const [pendingSyncSources, setPendingSyncSources] = useState<Record<string, boolean>>({});
  const hasPendingSync = useMemo(
    () => Object.values(pendingSyncSources).some(Boolean),
    [pendingSyncSources]
  );
  const wasOfflineRef = useRef(false);

  const [checkInModalOpen, setCheckInModalOpen] = useState(false);
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [importCsvModalOpen, setImportCsvModalOpen] = useState(false);
  const [addTaskModalOpen, setAddTaskModalOpen] = useState(false);
  const [bookRoomModalOpen, setBookRoomModalOpen] = useState(false);
  const [preselectedRoomId, setPreselectedRoomId] = useState<string | undefined>(undefined);
  const [activePassVisitor, setActivePassVisitor] = useState<Visitor | null>(null);
  const [activeStickerDelivery, setActiveStickerDelivery] = useState<Delivery | null>(null);
  const [presentationModalOpen, setPresentationModalOpen] = useState(false);
  const [reportKind, setReportKind] = useState<ReportKind>('mail-all');

  // Google Calendar OAuth state (token cached in memory via googleCalendar.ts)
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [calendarUserEmail, setCalendarUserEmail] = useState<string | null>(null);
  const [calendarAuthLoading, setCalendarAuthLoading] = useState(false);
  const [pendingCalendarItem, setPendingCalendarItem] =
    useState<PendingCalendarSyncItem | null>(null);
  const [calendarSyncSubmitting, setCalendarSyncSubmitting] = useState(false);
  const [pendingEmailItem, setPendingEmailItem] =
    useState<PendingHostEmailItem | null>(null);
  const [emailSending, setEmailSending] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const stateRef = useRef(state);
  stateRef.current = state;

  const activeProfile = useMemo(
    () => ACCESS_PROFILES.find((p) => p.role === activeRole) ?? ACCESS_PROFILES[0],
    [activeRole]
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const surfaceAsyncFirestoreError = useCallback(
    (err: unknown, op: OperationType, path: string | null) => {
      const anyErr = err as { code?: string; message?: string } | null;
      if (
        anyErr?.code === 'unavailable' ||
        anyErr?.code === 'failed-precondition' ||
        anyErr?.message?.includes('the client is offline') ||
        anyErr?.message?.includes('The operation could not be completed') ||
        anyErr?.message?.includes('Could not reach Cloud Firestore backend')
      ) {
        // Normal offline state: Firestore continues operating in local offline cache mode
        console.warn(
          `Firestore ${op} at ${path} operating in offline cache mode: ${anyErr?.message || anyErr?.code}`
        );
        return;
      }
      try {
        handleFirestoreError(err, op, path);
      } catch (wrapped) {
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
    []
  );

  // Sync Tailwind dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_PREF_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Notify when connection transitions offline <-> online
  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      showToast('Offline mode active — changes will auto-sync when online.');
    } else if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      showToast('Back online — queued changes auto-syncing to cloud.');
    }
  }, [isOnline, showToast]);

  // Boot connection test & Firebase Auth listener
  useEffect(() => {
    testConnection().catch(() => {});
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setWorkspaceReady(false);
        setIsSuperAdmin(false);
        setPendingSyncSources({});
        clearCalendarAccessToken();
        return;
      }

      try {
        const prefs = await ensureUserWorkspaceInitialized(
          user,
          loadInitialTheme(),
          loadInitialLanguage()
        );
        setIsSuperAdmin(prefs.isSuperAdmin);
        setActiveRole(prefs.activeRole);
        setTheme(prefs.theme);
        setLanguage(prefs.language);
        setState((prev) => ({ ...prev, autoCheckoutConfig: prefs.autoCheckoutConfig }));
        setWorkspaceReady(true);
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    });

    return () => unsubAuth();
  }, []);

  // Keep Google Calendar OAuth token UI state synced
  useEffect(() => {
    const unsubscribe = initCalendarAuth(
      (user) => {
        setCalendarConnected(true);
        setCalendarUserEmail(user.email);
      },
      () => {
        setCalendarConnected(Boolean(getCalendarAccessToken()));
        if (!getCalendarAccessToken()) {
          setCalendarUserEmail(null);
        }
      }
    );
    return () => unsubscribe();
  }, []);

  // Attach real-time Firestore listeners once authenticated and workspace initialized
  useEffect(() => {
    if (!authReady || !workspaceReady || !firebaseUser) return;
    const uid = firebaseUser.uid;

    const markSyncPending = (source: string, pending: boolean) => {
      setPendingSyncSources((prev) => {
        if (Boolean(prev[source]) === pending) return prev;
        return { ...prev, [source]: pending };
      });
    };

    const unsubWorkspace = onSnapshot(
      doc(db, 'users', uid),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('workspace', snap.metadata.hasPendingWrites);
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.activeRole) {
          const role = data.activeRole as AccessRole;
          setActiveRole(role === 'Super Admin' && !isSuperAdmin ? 'Admin Assistant' : role);
        }
        if (data.theme === 'light' || data.theme === 'dark') setTheme(data.theme);
        if (isSupportedLanguage(data.language)) setLanguage(data.language);
        setState((prev) => ({
          ...prev,
          autoCheckoutConfig: {
            enabled:
              typeof data.autoCheckoutEnabled === 'boolean'
                ? data.autoCheckoutEnabled
                : prev.autoCheckoutConfig.enabled,
            defaultDurationMins:
              typeof data.defaultDurationMins === 'number'
                ? data.defaultDurationMins
                : prev.autoCheckoutConfig.defaultDurationMins,
          },
        }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubCompany = onSnapshot(
      doc(db, 'users', uid, 'company', 'profile'),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('company', snap.metadata.hasPendingWrites);
        if (!snap.exists()) return;
        const raw = snap.data();
        setState((prev) => ({
          ...prev,
          companyProfile: {
            companyName: String(raw.companyName || DEFAULT_COMPANY_PROFILE.companyName),
            tagline: String(raw.tagline ?? DEFAULT_COMPANY_PROFILE.tagline),
            logoDataUrl: String(raw.logoDataUrl ?? ''),
            portraitLetterheadUrl: String(raw.portraitLetterheadUrl ?? ''),
            landscapeLetterheadUrl: String(raw.landscapeLetterheadUrl ?? ''),
            registrationNumber: String(
              raw.registrationNumber ?? DEFAULT_COMPANY_PROFILE.registrationNumber
            ),
            address: String(raw.address ?? DEFAULT_COMPANY_PROFILE.address),
            phone: String(raw.phone ?? DEFAULT_COMPANY_PROFILE.phone),
            email: String(raw.email ?? DEFAULT_COMPANY_PROFILE.email),
            website: String(raw.website ?? DEFAULT_COMPANY_PROFILE.website),
          },
        }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.GET, `users/${uid}/company/profile`)
    );

    const subQuery = (colName: string) =>
      query(collection(db, 'users', uid, colName), where('ownerId', '==', uid));

    const unsubVisitors = onSnapshot(
      subQuery('visitors'),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('visitors', snap.metadata.hasPendingWrites);
        const items: Visitor[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              badgeCode: String(raw.badgeCode || ''),
              fullName: String(raw.fullName || ''),
              company: String(raw.company || ''),
              email: String(raw.email || ''),
              phone: String(raw.phone || ''),
              purpose: raw.purpose as VisitorPurpose,
              hostId: String(raw.hostId || ''),
              hostName: String(raw.hostName || ''),
              status: raw.status as Visitor['status'],
              ndaSigned: Boolean(raw.ndaSigned),
              expectedTime: String(raw.expectedTime || ''),
              expectedDurationMins: Number(raw.expectedDurationMins || 90),
              checkInTime: raw.checkInTime as string | undefined,
              checkInTimestamp:
                typeof raw.checkInTimestamp === 'number' ? raw.checkInTimestamp : undefined,
              checkOutTime: raw.checkOutTime as string | undefined,
              autoCheckedOut:
                typeof raw.autoCheckedOut === 'boolean' ? raw.autoCheckedOut : undefined,
              notifiedAt: raw.notifiedAt as string | undefined,
              notes: raw.notes as string | undefined,
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, visitors: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/visitors`)
    );

    const unsubDeliveries = onSnapshot(
      subQuery('deliveries'),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('deliveries', snap.metadata.hasPendingWrites);
        const items: Delivery[] = snap.docs
          .map((d) => {
            const raw = d.data();
            const pkgType = (raw.packageType as PackageType) || 'Mail';
            return {
              id: d.id,
              direction: (raw.direction === 'Outgoing' ? 'Outgoing' : 'Incoming') as MailDirection,
              referenceCode: String(raw.referenceCode || raw.trackingCode || ''),
              referenceMode: (raw.referenceMode === 'Custom' ? 'Custom' : 'Auto') as ReferenceMode,
              trackingCode: String(raw.trackingCode || raw.referenceCode || ''),
              subject: String(raw.subject || ''),
              sender: String(raw.sender || ''),
              carrier: raw.carrier as Carrier,
              recipientId: String(raw.recipientId || ''),
              recipientName: String(raw.recipientName || ''),
              department: String(raw.department || ''),
              departmentLeadName: String(raw.departmentLeadName || ''),
              packageType: pkgType,
              isJobApplication:
                typeof raw.isJobApplication === 'boolean'
                  ? raw.isJobApplication
                  : pkgType === 'Application File',
              applicantName: raw.applicantName as string | undefined,
              positionApplied: raw.positionApplied as string | undefined,
              applicantEmail: raw.applicantEmail as string | undefined,
              applicantPhone: raw.applicantPhone as string | undefined,
              storageBay: String(raw.storageBay || ''),
              arrivedAt: String(raw.arrivedAt || ''),
              notifiedAt: raw.notifiedAt as string | undefined,
              managerNotifiedAt: raw.managerNotifiedAt as string | undefined,
              deptLeadNotifiedAt: raw.deptLeadNotifiedAt as string | undefined,
              pickedUpAt: raw.pickedUpAt as string | undefined,
              status: raw.status as DeliveryStatus,
              requiresAction: Boolean(raw.requiresAction),
              actionDueTime: raw.actionDueTime as string | undefined,
              linkedTaskId: raw.linkedTaskId as string | undefined,
              calendarSyncedAt: raw.calendarSyncedAt as string | undefined,
              calendarEventLink: raw.calendarEventLink as string | undefined,
              notes: raw.notes as string | undefined,
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, deliveries: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/deliveries`)
    );

    const unsubTasks = onSnapshot(
      subQuery('tasks'),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('tasks', snap.metadata.hasPendingWrites);
        const items: DeskTask[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              title: String(raw.title || ''),
              description: String(raw.description || ''),
              category: raw.category as TaskCategory,
              priority: raw.priority as TaskPriority,
              status: raw.status as TaskStatus,
              department: String(raw.department || ''),
              assigneeName: String(raw.assigneeName || ''),
              createdBy: String(raw.createdBy || ''),
              createdAt: String(raw.createdAtLabel || ''),
              dueTime: String(raw.dueTime || ''),
              sourceMailId: raw.sourceMailId as string | undefined,
              autoSyncedFromMail:
                typeof raw.autoSyncedFromMail === 'boolean' ? raw.autoSyncedFromMail : undefined,
              calendarSyncedAt: raw.calendarSyncedAt as string | undefined,
              calendarEventLink: raw.calendarEventLink as string | undefined,
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, tasks: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/tasks`)
    );

    const unsubNotifications = onSnapshot(
      subQuery('notifications'),
      (snap) => {
        const items: DeskNotification[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              recipientRole: raw.recipientRole as DeskNotification['recipientRole'],
              department: raw.department as string | undefined,
              title: String(raw.title || ''),
              message: String(raw.message || ''),
              createdAt: String(raw.createdAtLabel || ''),
              read: Boolean(raw.read),
              relatedMailId: raw.relatedMailId as string | undefined,
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, notifications: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`)
    );

    const unsubRooms = onSnapshot(
      subQuery('rooms'),
      (snap) => {
        const items: Room[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              name: String(raw.name || ''),
              floor: String(raw.floor || ''),
              capacity: Number(raw.capacity || 4),
              amenities: Array.isArray(raw.amenities) ? (raw.amenities as string[]) : [],
              status: raw.status as Room['status'],
            };
          })
          .sort((a, b) => a.id.localeCompare(b.id));
        setState((prev) => ({ ...prev, rooms: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/rooms`)
    );

    const unsubBookings = onSnapshot(
      subQuery('bookings'),
      (snap) => {
        const items: RoomBooking[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              roomId: String(raw.roomId || ''),
              roomName: String(raw.roomName || ''),
              title: String(raw.title || ''),
              organizerName: String(raw.organizerName || ''),
              startTime: String(raw.startTime || ''),
              endTime: String(raw.endTime || ''),
              attendeesCount: Number(raw.attendeesCount || 1),
              status: raw.status as RoomBooking['status'],
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, bookings: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/bookings`)
    );

    const unsubStaff = onSnapshot(
      subQuery('staff'),
      (snap) => {
        const items: StaffMember[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              name: String(raw.name || ''),
              role: String(raw.role || ''),
              department: String(raw.department || ''),
              isDepartmentLead:
                typeof raw.isDepartmentLead === 'boolean' ? raw.isDepartmentLead : undefined,
              email: String(raw.email || ''),
              extension: String(raw.extension || ''),
              deskLocation: String(raw.deskLocation || ''),
              avatarUrl: raw.avatarUrl as string | undefined,
              availability: raw.availability as StaffAvailability,
            };
          })
          .sort((a, b) => a.id.localeCompare(b.id));
        setState((prev) => ({ ...prev, staff: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/staff`)
    );

    const unsubShiftNotes = onSnapshot(
      subQuery('shiftNotes'),
      (snap) => {
        const items: ShiftNote[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              authorName: String(raw.authorName || ''),
              shiftLabel: raw.shiftLabel as ShiftNote['shiftLabel'],
              createdAt: String(raw.createdAtLabel || ''),
              category: raw.category as ShiftCategory,
              message: String(raw.message || ''),
              resolved: Boolean(raw.resolved),
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, shiftNotes: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/shiftNotes`)
    );

    const unsubDocuments = onSnapshot(
      subQuery('documents'),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('documents', snap.metadata.hasPendingWrites);
        const items: ScannedDocument[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              title: String(raw.title || ''),
              referenceCode: String(raw.referenceCode || ''),
              category: (raw.category as DocumentCategory) || 'Mail & Parcel Scan',
              department: String(raw.department || 'Operations'),
              uploadedBy: String(raw.uploadedBy || 'Front Desk'),
              scannedAt: String(raw.scannedAt || ''),
              sourceMethod: (raw.sourceMethod as DocumentSourceMethod) || 'Upload',
              mimeType: (raw.mimeType as DocumentMimeType) || 'image/jpeg',
              fileName: String(raw.fileName || 'document.jpg'),
              fileSizeBytes: Number(raw.fileSizeBytes || 0),
              fileDataUrl: String(raw.fileDataUrl || ''),
              linkedRef: raw.linkedRef as string | undefined,
              notes: raw.notes as string | undefined,
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, documents: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/documents`)
    );

    const unsubKeysLedger = onSnapshot(
      subQuery('keysLedger'),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('keysLedger', snap.metadata.hasPendingWrites);
        const items: KeyLedgerItem[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              code: String(raw.code || ''),
              label: String(raw.label || ''),
              category: (raw.category as KeyAssetCategory) || 'Physical Key',
              holderName: String(raw.holderName || ''),
              holderType: (raw.holderType as KeyHolderType) || 'Staff',
              linkedRef: raw.linkedRef as string | undefined,
              issuedAt: String(raw.issuedAt || ''),
              expectedReturnTime: String(raw.expectedReturnTime || '17:00'),
              returnedAt: raw.returnedAt as string | undefined,
              status: (raw.status as KeyAssetStatus) || 'Issued',
              notes: raw.notes as string | undefined,
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, keysLedger: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/keysLedger`)
    );

    const unsubMusterLogs = onSnapshot(
      subQuery('musterLogs'),
      { includeMetadataChanges: true },
      (snap) => {
        markSyncPending('musterLogs', snap.metadata.hasPendingWrites);
        const items: MusterSession[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              drillCode: String(raw.drillCode || ''),
              reason: String(raw.reason || ''),
              startedAtLabel: String(raw.startedAtLabel || ''),
              completedAtLabel: raw.completedAtLabel as string | undefined,
              initiatedBy: String(raw.initiatedBy || 'Safety Officer'),
              status: (raw.status as MusterDrillStatus) || 'Active',
              totalExpected: Number(raw.totalExpected || 0),
              accountedIds: Array.isArray(raw.accountedIds)
                ? (raw.accountedIds as unknown[]).map((v) => String(v))
                : [],
              missingNames: Array.isArray(raw.missingNames)
                ? (raw.missingNames as unknown[]).map((v) => String(v))
                : [],
              notes: raw.notes as string | undefined,
            };
          })
          .sort((a, b) => b.id.localeCompare(a.id));
        setState((prev) => ({ ...prev, musterSessions: items }));
      },
      (err) => surfaceAsyncFirestoreError(err, OperationType.LIST, `users/${uid}/musterLogs`)
    );

    return () => {
      unsubWorkspace();
      unsubCompany();
      unsubVisitors();
      unsubDeliveries();
      unsubTasks();
      unsubNotifications();
      unsubRooms();
      unsubBookings();
      unsubStaff();
      unsubShiftNotes();
      unsubDocuments();
      unsubKeysLedger();
      unsubMusterLogs();
    };
  }, [authReady, workspaceReady, firebaseUser, isSuperAdmin, surfaceAsyncFirestoreError]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Auto-Checkout sweep logic persisted to Firestore
  const runAutoCheckoutSweep = useCallback(
    async (manualTrigger = false) => {
      const currentMs = Date.now();
      setNow(new Date(currentMs));

      const currentState = stateRef.current;
      if (!firebaseUser || !workspaceReady) return;
      if (!currentState.autoCheckoutConfig.enabled && !manualTrigger) return;

      const expired = currentState.visitors.filter((visitor) => {
        if (visitor.status !== 'Checked In' || !visitor.checkInTimestamp) return false;
        const durationMins =
          visitor.expectedDurationMins || currentState.autoCheckoutConfig.defaultDurationMins;
        return currentMs >= visitor.checkInTimestamp + durationMins * 60_000;
      });

      if (expired.length === 0) {
        if (manualTrigger) {
          showToast('No checked-in visitors have exceeded their visit duration.');
        }
        return;
      }

      const timeStr = getFormattedTime(new Date(currentMs));
      try {
        await Promise.all(
          expired.map((v) =>
            updateVisitorDoc(firebaseUser.uid, v.id, {
              status: 'Checked Out',
              checkOutTime: timeStr,
              autoCheckedOut: true,
            })
          )
        );
        const names = expired.map((v) => v.fullName);
        showToast(
          names.length === 1
            ? `Auto-Checkout completed for ${names[0]}.`
            : `Auto-Checkout completed for ${names.length} visitors: ${names.join(', ')}.`
        );
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [firebaseUser, workspaceReady, showToast]
  );

  useEffect(() => {
    if (!firebaseUser || !workspaceReady) return;
    runAutoCheckoutSweep(false);
    const interval = window.setInterval(() => runAutoCheckoutSweep(false), 15000);
    return () => window.clearInterval(interval);
  }, [firebaseUser, workspaceReady, runAutoCheckoutSweep]);

  const sidebarCounts = useMemo(() => {
    const activeMuster = state.musterSessions.find((m) => m.status === 'Active');
    const activeMusterMissing = activeMuster
      ? Math.max(
          0,
          activeMuster.missingNames.length ||
            activeMuster.totalExpected - activeMuster.accountedIds.length
        )
      : 0;
    return {
      onSiteVisitors: state.visitors.filter((v) => v.status === 'Checked In').length,
      expectedVisitors: state.visitors.filter((v) => v.status === 'Expected').length,
      pendingDeliveries: state.deliveries.filter((d) => d.status !== 'Collected').length,
      scannedDocuments: state.documents.length,
      openTasks: state.tasks.filter((t) => t.status !== 'Completed').length,
      availableRooms: state.rooms.filter((r) => r.status === 'Available').length,
      openShiftNotes: state.shiftNotes.filter((n) => !n.resolved).length,
      activeKeys: state.keysLedger.filter((k) => k.status !== 'Returned').length,
      overdueKeys: state.keysLedger.filter((k) => {
        if (k.status === 'Returned') return false;
        if (k.status === 'Overdue') return true;
        if (!k.expectedReturnTime) return false;
        const [hh, mm] = k.expectedReturnTime.split(':').map(Number);
        if (isNaN(hh) || isNaN(mm)) return false;
        const currentMins = now.getHours() * 60 + now.getMinutes();
        return currentMins > (hh * 60 + mm);
      }).length,
      activeMusterMissing,
    };
  }, [state, now]);

  // Throw fatal Firestore errors so ErrorBoundary renders them cleanly
  if (fatalError) {
    throw fatalError;
  }

  const handleSignIn = async () => {
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    clearCalendarAccessToken();
    await signOutWorkspace();
  };

  const handleToggleTheme = async () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (firebaseUser && workspaceReady) {
      try {
        await updateWorkspaceDoc(firebaseUser.uid, { theme: nextTheme });
      } catch (err) {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const handleChangeLanguage = useCallback(
    async (nextLang: LanguageCode) => {
      setLanguage(nextLang);
      if (firebaseUser && workspaceReady) {
        try {
          await updateWorkspaceDoc(firebaseUser.uid, { language: nextLang });
        } catch (err) {
          surfaceAsyncFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
    },
    [firebaseUser, workspaceReady, surfaceAsyncFirestoreError]
  );

  if (!authReady || (firebaseUser && !workspaceReady)) {
    return (
      <I18nProvider language={language} onLanguageChange={handleChangeLanguage}>
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center gap-4 p-6 select-none">
          <div className="relative flex items-center justify-center">
            <div className="absolute w-20 h-20 rounded-2xl bg-blue-500/20 dark:bg-blue-500/30 animate-ping pointer-events-none" />
            <img
              src="/assets/aistudio/Royal_Blue_Orbital_B_Icon_85b164ac.png"
              alt="bg Soft"
              className="relative w-16 h-16 rounded-2xl object-contain shadow-lg shadow-blue-500/20 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 animate-pulse"
            />
          </div>
          <div className="flex flex-col items-center gap-1 text-center">
            <span className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200 tracking-tight">
              bg Front Desk
            </span>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {translate(language, 'connectingWorkspace')}
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono mt-1">
              bg Soft · +237 683768563
            </div>
          </div>
        </div>
      </I18nProvider>
    );
  }

  if (!firebaseUser) {
    return (
      <I18nProvider language={language} onLanguageChange={handleChangeLanguage}>
        <AuthGate
          loading={authSubmitting}
          errorMessage={authError}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onSignIn={handleSignIn}
        />
      </I18nProvider>
    );
  }

  const uid = firebaseUser.uid;

  // Visitor actions
  const handleUpdateAutoCheckout = async (config: AutoCheckoutConfig) => {
    setState((prev) => ({ ...prev, autoCheckoutConfig: config }));
    try {
      await updateWorkspaceDoc(uid, {
        autoCheckoutEnabled: config.enabled,
        defaultDurationMins: config.defaultDurationMins,
      });
      showToast(
        config.enabled
          ? `Auto-Checkout enabled (${config.defaultDurationMins}m default).`
          : 'Auto-Checkout paused.'
      );
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleCheckInVisitor = async (id: string) => {
    const target = state.visitors.find((v) => v.id === id);
    if (!target) return;
    const currentMs = Date.now();
    const timeStr = getFormattedTime(new Date(currentMs));
    try {
      await updateVisitorDoc(uid, id, {
        status: 'Checked In',
        checkInTime: timeStr,
        checkInTimestamp: currentMs,
        autoCheckedOut: false,
        notifiedAt: timeStr,
      });
      showToast(`Checked in ${target.fullName} (${timeStr}).`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleCheckOutVisitor = async (id: string) => {
    const target = state.visitors.find((v) => v.id === id);
    if (!target) return;
    const timeStr = getFormattedTime();
    try {
      await updateVisitorDoc(uid, id, {
        status: 'Checked Out',
        checkOutTime: timeStr,
        autoCheckedOut: false,
      });
      showToast(`Signed out ${target.fullName} at ${timeStr}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleNotifyHost = async (visitor: Visitor) => {
    const timeStr = getFormattedTime();
    try {
      await updateVisitorDoc(uid, visitor.id, { notifiedAt: timeStr });
      showToast(`Notified ${visitor.hostName} that ${visitor.fullName} is in the lobby.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleToggleNda = async (id: string) => {
    const target = state.visitors.find((v) => v.id === id);
    if (!target || target.status === 'Checked Out') return;
    try {
      await updateVisitorDoc(uid, id, { ndaSigned: !target.ndaSigned });
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleCreateVisitor = async (payload: {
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
  }) => {
    const host = state.staff.find((s) => s.id === payload.hostId);
    const currentMs = Date.now();
    const timeStr = getFormattedTime(new Date(currentMs));
    const badgeNum = 4817 + state.visitors.length;
    const newVisitor: Visitor = {
      id: `vis-${currentMs}`,
      badgeCode: `BG-${badgeNum}`,
      fullName: payload.fullName,
      company: payload.company,
      email: payload.email,
      phone: payload.phone,
      purpose: payload.purpose,
      hostId: payload.hostId,
      hostName: host?.name ?? 'Front Desk Host',
      status: payload.checkInImmediately ? 'Checked In' : 'Expected',
      ndaSigned: payload.ndaSigned,
      expectedTime: payload.expectedTime,
      expectedDurationMins: payload.expectedDurationMins,
      checkInTime: payload.checkInImmediately ? timeStr : undefined,
      checkInTimestamp: payload.checkInImmediately ? currentMs : undefined,
      notifiedAt: payload.checkInImmediately ? timeStr : undefined,
      notes: payload.notes || undefined,
    };

    try {
      await createVisitorDoc(uid, newVisitor);
      showToast(
        payload.checkInImmediately
          ? `Issued badge ${newVisitor.badgeCode} for ${newVisitor.fullName} (Auto-checkout in ${payload.expectedDurationMins}m).`
          : `Scheduled expected arrival for ${newVisitor.fullName}.`
      );
      if (payload.emailHostOnSave) {
        void requestEmailForVisitor(newVisitor);
      }
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  // Mail & Delivery actions + Auto-Sync to Task Manager + Manager & Dept In-Charge Notifications
  const handleLogDelivery = async (payload: {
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
  }) => {
    const recipient = state.staff.find((s) => s.id === payload.recipientId);
    const department = recipient?.department ?? 'Operations';
    const deptLead =
      state.staff.find((s) => s.department === department && s.isDepartmentLead) ??
      recipient;
    const deptLeadName = deptLead?.name ?? 'Department In-Charge';
    const timeStr = getFormattedTime();
    const ts = Date.now();
    const mailId = `del-${ts}`;
    const taskId = payload.requiresAction ? `tsk-${ts}` : undefined;
    const refCode =
      payload.referenceCode.trim() ||
      `BG-${payload.direction === 'Outgoing' ? 'OUT' : 'IN'}-${2610 + state.deliveries.length}`;

    const newDelivery: Delivery = {
      id: mailId,
      direction: payload.direction,
      referenceCode: refCode,
      referenceMode: payload.referenceMode,
      trackingCode: payload.trackingCode || refCode,
      subject: payload.subject,
      sender: payload.sender,
      carrier: payload.carrier,
      recipientId: payload.recipientId,
      recipientName: recipient?.name ?? 'Staff Member',
      department,
      departmentLeadName: deptLeadName,
      packageType: payload.packageType,
      isJobApplication: payload.isJobApplication,
      applicantName: payload.applicantName,
      positionApplied: payload.positionApplied,
      applicantEmail: payload.applicantEmail,
      applicantPhone: payload.applicantPhone,
      storageBay: payload.storageBay,
      arrivedAt: timeStr,
      managerNotifiedAt: timeStr,
      deptLeadNotifiedAt: timeStr,
      status: payload.status,
      requiresAction: payload.requiresAction,
      actionDueTime: payload.requiresAction ? payload.actionDueTime : undefined,
      linkedTaskId: taskId,
      notes: payload.notes || undefined,
    };

    const flowPrefix = payload.direction === 'Outgoing' ? 'Outgoing dispatch' : 'Incoming mail';
    const managerNotif: DeskNotification = {
      id: `ntf-mgr-${ts}`,
      recipientRole: 'Manager',
      title: payload.isJobApplication
        ? `Job Application File logged (${department})`
        : payload.requiresAction
          ? `Action-required ${payload.direction.toLowerCase()} ${department} mail`
          : `${flowPrefix} logged (${department})`,
      message: `${payload.subject} [${refCode}] (${payload.carrier}) · ${payload.storageBay}.${
        payload.requiresAction ? ' Auto-synced to Task Manager.' : ''
      }`,
      createdAt: timeStr,
      read: false,
      relatedMailId: mailId,
    };

    const deptLeadNotif: DeskNotification = {
      id: `ntf-dept-${ts + 1}`,
      recipientRole: 'Department Lead',
      department,
      title: payload.isJobApplication
        ? `Candidate Application File: ${payload.applicantName || payload.sender}`
        : `Department ${payload.direction.toLowerCase()} mail: ${department}`,
      message: `${deptLeadName} (Dept In-Charge): "${payload.subject}" [${refCode}] in ${payload.storageBay}.`,
      createdAt: timeStr,
      read: false,
      relatedMailId: mailId,
    };

    const autoTask: DeskTask | null = payload.requiresAction
      ? {
          id: taskId!,
          title: `Mail Action [${refCode}]: ${payload.subject}`,
          description: `Auto-synced (${payload.direction}) from ${payload.carrier} ${refCode} (${payload.sender}). Bay: ${payload.storageBay}. ${payload.notes}`.trim(),
          category: 'Mail Action',
          priority: 'High',
          status: 'To Do',
          department,
          assigneeName: 'Jordan Reyes',
          createdBy: 'Mail Auto-Sync',
          createdAt: timeStr,
          dueTime: payload.actionDueTime || '16:00',
          sourceMailId: mailId,
          autoSyncedFromMail: true,
        }
      : null;

    try {
      await createDeliveryAndSideEffects(
        uid,
        newDelivery,
        [deptLeadNotif, managerNotif],
        autoTask
      );
      showToast(
        payload.requiresAction
          ? `${payload.direction} mail [${refCode}] logged, synced to Task Manager, and notified ${deptLeadName}.`
          : `${payload.direction} mail [${refCode}] logged and notified Manager & ${deptLeadName}.`
      );
      if (payload.emailRecipientOnSave) {
        void requestEmailForDelivery(newDelivery);
      }
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleImportMailDrafts = async (drafts: ParsedMailDraft[]) => {
    const baseTs = Date.now();
    const timeStr = getFormattedTime();
    const newDeliveries: Delivery[] = [];
    const autoTasks: DeskTask[] = [];
    const deptSummaryCounts = new Map<string, number>();

    drafts.forEach((draft, idx) => {
      const matchedStaff =
        state.staff.find(
          (s) => s.name.toLowerCase() === draft.recipientName.toLowerCase()
        ) ??
        state.staff.find(
          (s) => s.department.toLowerCase() === draft.department.toLowerCase()
        ) ??
        state.staff[0];

      const department = draft.department || matchedStaff?.department || 'Operations';
      const deptLead =
        state.staff.find((s) => s.department === department && s.isDepartmentLead) ??
        matchedStaff;
      const mailId = `del-imp-${baseTs}-${idx}`;
      const needsAction = draft.requiresAction || draft.status === 'Action Required';
      const taskId = needsAction ? `tsk-imp-${baseTs}-${idx}` : undefined;
      const refCode =
        draft.referenceCode.trim() ||
        `BG-${draft.direction === 'Outgoing' ? 'OUT' : 'IN'}-${2610 + state.deliveries.length + idx}`;

      newDeliveries.push({
        id: mailId,
        direction: draft.direction,
        referenceCode: refCode,
        referenceMode: draft.referenceMode,
        trackingCode: draft.trackingCode || refCode,
        subject: draft.subject,
        sender: draft.sender,
        carrier: draft.carrier,
        recipientId: matchedStaff?.id ?? 'st-1',
        recipientName: draft.recipientName || matchedStaff?.name || 'Staff Member',
        department,
        departmentLeadName: deptLead?.name ?? 'Department In-Charge',
        packageType: draft.packageType,
        isJobApplication: draft.isJobApplication || draft.packageType === 'Application File',
        applicantName: draft.applicantName,
        positionApplied: draft.positionApplied,
        applicantEmail: draft.applicantEmail,
        applicantPhone: draft.applicantPhone,
        storageBay: draft.storageBay || (draft.direction === 'Outgoing' ? 'Dispatch Archive' : 'Archive Tray'),
        arrivedAt: draft.arrivedAt || timeStr,
        managerNotifiedAt: timeStr,
        deptLeadNotifiedAt: timeStr,
        status: draft.status,
        requiresAction: needsAction,
        linkedTaskId: taskId,
        notes: draft.notes,
      });

      if (needsAction && taskId) {
        autoTasks.push({
          id: taskId,
          title: `Imported Mail Action [${refCode}]: ${draft.subject}`,
          description: `Imported via AI CSV agent (${draft.direction}) from ${draft.sender}. ${draft.notes || ''}`.trim(),
          category: 'Mail Action',
          priority: 'High',
          status: 'To Do',
          department,
          assigneeName: 'Jordan Reyes',
          createdBy: 'CSV AI Import',
          createdAt: timeStr,
          dueTime: '16:00',
          sourceMailId: mailId,
          autoSyncedFromMail: true,
        });
      }

      deptSummaryCounts.set(department, (deptSummaryCounts.get(department) ?? 0) + 1);
    });

    const notifications: DeskNotification[] = [
      {
        id: `ntf-imp-mgr-${baseTs}`,
        recipientRole: 'Manager',
        title: `Imported ${newDeliveries.length} legacy mail record${newDeliveries.length === 1 ? '' : 's'}`,
        message: `AI CSV agent populated ${newDeliveries.length} mail entries (${autoTasks.length} synced to Task Manager).`,
        createdAt: timeStr,
        read: false,
      },
      ...Array.from(deptSummaryCounts.entries()).map(([dept, count], i) => ({
        id: `ntf-imp-dept-${baseTs}-${i}`,
        recipientRole: 'Department Lead' as const,
        department: dept,
        title: `${count} imported mail record${count === 1 ? '' : 's'} for ${dept}`,
        message: `Historical mail CSV import added ${count} item${count === 1 ? '' : 's'} assigned to ${dept}.`,
        createdAt: timeStr,
        read: false,
      })),
    ];

    await importDeliveriesBatch(uid, newDeliveries, autoTasks, notifications);
    showToast(
      `Imported ${newDeliveries.length} mail record${newDeliveries.length === 1 ? '' : 's'} into database${
        autoTasks.length > 0 ? ` (${autoTasks.length} auto-synced to Task Manager)` : ''
      }.`
    );
  };

  const handleUpdateMailStatus = async (id: string, newStatus: DeliveryStatus) => {
    const target = state.deliveries.find((d) => d.id === id);
    if (!target || target.status === 'Collected') return;

    const timeStr = getFormattedTime();
    const needsAutoTask =
      newStatus === 'Action Required' &&
      !target.linkedTaskId &&
      !state.tasks.some((t) => t.sourceMailId === id);

    const newTaskId = needsAutoTask ? `tsk-${Date.now()}` : target.linkedTaskId;

    const newTask: DeskTask | null = needsAutoTask
      ? {
          id: newTaskId!,
          title: `Mail Action: ${target.subject}`,
          description: `Auto-synced from ${target.carrier} ${target.trackingCode} (${target.sender}). Bay: ${target.storageBay}.`,
          category: 'Mail Action',
          priority: 'High',
          status: 'To Do',
          department: target.department,
          assigneeName: 'Jordan Reyes',
          createdBy: 'Mail Auto-Sync',
          createdAt: timeStr,
          dueTime: target.actionDueTime || '16:00',
          sourceMailId: target.id,
          autoSyncedFromMail: true,
        }
      : null;

    try {
      await updateDeliveryDoc(
        uid,
        id,
        {
          status: newStatus,
          requiresAction: newStatus === 'Action Required' ? true : target.requiresAction,
          linkedTaskId: newTaskId,
          pickedUpAt: newStatus === 'Collected' ? timeStr : target.pickedUpAt,
        },
        newTask
      );
      if (needsAutoTask) {
        showToast(`"${target.subject}" marked Action Required & auto-synced to Task Manager.`);
      } else {
        showToast(`Updated "${target.subject}" status to ${newStatus}.`);
      }
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleNotifyRecipient = async (delivery: Delivery) => {
    if (delivery.status === 'Collected') return;
    const timeStr = getFormattedTime();
    const deptNotif: DeskNotification = {
      id: `ntf-rem-${Date.now()}`,
      recipientRole: 'Department Lead',
      department: delivery.department,
      title: `Pickup reminder: ${delivery.subject}`,
      message: `${delivery.departmentLeadName} & ${delivery.recipientName}: Parcel ${delivery.trackingCode} is waiting in ${delivery.storageBay}.`,
      createdAt: timeStr,
      read: false,
      relatedMailId: delivery.id,
    };

    try {
      await updateDeliveryDoc(
        uid,
        delivery.id,
        {
          status: delivery.status === 'Received' ? 'Notified' : delivery.status,
          notifiedAt: timeStr,
          deptLeadNotifiedAt: timeStr,
        },
        null,
        deptNotif
      );
      showToast(
        `Notified ${delivery.recipientName} & ${delivery.departmentLeadName} (${delivery.department}).`
      );
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleCollectDelivery = async (id: string) => {
    const target = state.deliveries.find((d) => d.id === id);
    if (!target || target.status === 'Collected') return;
    const timeStr = getFormattedTime();
    try {
      await updateDeliveryDoc(uid, id, {
        status: 'Collected',
        pickedUpAt: timeStr,
      });
      showToast(`Confirmed mail pickup by ${target.recipientName} at ${timeStr}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  // Google Workspace (Calendar + Gmail) Sign-In & Confirmation Flows
  const handleGoogleSignIn = async (): Promise<boolean> => {
    setCalendarAuthLoading(true);
    try {
      const res = await signInForGoogleCalendar();
      if (res) {
        setCalendarConnected(true);
        setCalendarUserEmail(res.user.email);
        showToast(`Connected Google Workspace (${res.user.email ?? 'Calendar & Gmail ready'}).`);
        return true;
      }
      return false;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in cancelled or failed.';
      showToast(msg);
      return false;
    } finally {
      setCalendarAuthLoading(false);
    }
  };

  const requestEmailForVisitor = async (visitor: Visitor) => {
    if (!getCalendarAccessToken()) {
      const ok = await handleGoogleSignIn();
      if (!ok) return;
    }
    const host = stateRef.current.staff.find((s) => s.id === visitor.hostId);
    const brandName = stateRef.current.companyProfile.companyName || 'bg Front Desk';
    const recipientName = host?.name || visitor.hostName || 'Host';
    const hostEmail = host?.email || stateRef.current.companyProfile.email || '';
    const isCheckedIn = visitor.status === 'Checked In';

    setPendingEmailItem({
      kind: 'visitor-arrival',
      recordId: visitor.id,
      recipientName,
      toEmail: hostEmail,
      subject: isCheckedIn
        ? `[${brandName}] Lobby Arrival: ${visitor.fullName} (${visitor.company})`
        : `[${brandName}] Visitor Scheduled: ${visitor.fullName} at ${visitor.expectedTime}`,
      bodyText: [
        `Hello ${recipientName},`,
        '',
        isCheckedIn
          ? `Your visitor ${visitor.fullName} from ${visitor.company} has checked in at reception and is waiting in the lobby.`
          : `Reception has scheduled ${visitor.fullName} from ${visitor.company} for ${visitor.expectedTime}.`,
        '',
        `Badge Code: ${visitor.badgeCode}`,
        `Purpose: ${visitor.purpose}`,
        `NDA Status: ${visitor.ndaSigned ? 'Signed on file' : 'Pending'}`,
        visitor.notes ? `Desk Notes: ${visitor.notes}` : null,
        '',
        `Regards,`,
        `${brandName} Reception Desk`,
      ]
        .filter((line) => line !== null)
        .join('\n'),
      contextLabel: `Visitor ${visitor.badgeCode} · ${visitor.fullName}`,
    });
  };

  const requestEmailForDelivery = async (delivery: Delivery) => {
    if (!getCalendarAccessToken()) {
      const ok = await handleGoogleSignIn();
      if (!ok) return;
    }
    const recipient = stateRef.current.staff.find((s) => s.id === delivery.recipientId);
    const deptLead = stateRef.current.staff.find(
      (s) => s.department === delivery.department && s.isDepartmentLead
    );
    const brandName = stateRef.current.companyProfile.companyName || 'bg Front Desk';
    const refCode = delivery.referenceCode || delivery.trackingCode;
    const toEmail =
      recipient?.email || deptLead?.email || stateRef.current.companyProfile.email || '';
    const ccEmail =
      deptLead?.email && deptLead.email !== toEmail ? deptLead.email : '';

    setPendingEmailItem({
      kind: 'mail-pickup',
      recordId: delivery.id,
      recipientName: delivery.recipientName,
      toEmail,
      ccEmail,
      subject: `[${brandName}] ${delivery.direction} ${delivery.packageType} [${refCode}]: ${delivery.subject}`,
      bodyText: [
        `Hello ${delivery.recipientName},`,
        '',
        `Reception has logged a ${delivery.direction.toLowerCase()} ${delivery.packageType.toLowerCase()} for ${delivery.department}.`,
        '',
        `Reference: ${refCode}`,
        `Subject: ${delivery.subject}`,
        `Sender / Courier: ${delivery.sender} via ${delivery.carrier}`,
        `Storage Bay: ${delivery.storageBay}`,
        delivery.requiresAction
          ? `Action Required By: ${delivery.actionDueTime || 'Today'}`
          : null,
        delivery.notes ? `Handling Notes: ${delivery.notes}` : null,
        '',
        `Please collect or confirm handling with the front desk.`,
        '',
        `Regards,`,
        `${brandName} Mailroom & Reception`,
      ]
        .filter((line) => line !== null)
        .join('\n'),
      contextLabel: `${delivery.direction} ${refCode} · ${delivery.department}`,
    });
  };

  const handleConfirmHostEmail = async (finalPayload: {
    toEmail: string;
    ccEmail: string;
    subject: string;
    bodyText: string;
  }) => {
    if (!pendingEmailItem) return;
    setEmailSending(true);
    try {
      await sendGmailMessage({
        to: finalPayload.toEmail,
        cc: finalPayload.ccEmail || undefined,
        subject: finalPayload.subject,
        bodyText: finalPayload.bodyText,
      });

      const timeStr = getFormattedTime();
      if (pendingEmailItem.kind === 'visitor-arrival') {
        await updateVisitorDoc(uid, pendingEmailItem.recordId, {
          notifiedAt: `Email ${timeStr}`,
        });
      } else {
        const target = stateRef.current.deliveries.find(
          (d) => d.id === pendingEmailItem.recordId
        );
        await updateDeliveryDoc(uid, pendingEmailItem.recordId, {
          status: target?.status === 'Received' ? 'Notified' : target?.status,
          notifiedAt: `Email ${timeStr}`,
          deptLeadNotifiedAt: timeStr,
        });
      }

      showToast(`Sent Gmail notification to ${finalPayload.toEmail}.`);
      setPendingEmailItem(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send Gmail notification.';
      showToast(msg);
      if (!getCalendarAccessToken()) {
        setCalendarConnected(false);
      }
    } finally {
      setEmailSending(false);
    }
  };

  const requestCalendarSyncForMail = async (delivery: Delivery) => {
    if (!getCalendarAccessToken()) {
      const ok = await handleGoogleSignIn();
      if (!ok) return;
    }
    setPendingCalendarItem({
      kind: 'mail',
      id: delivery.id,
      summary: `Mail Follow-Up: ${delivery.subject}`,
      description: `Carrier: ${delivery.carrier} (${delivery.trackingCode}) · Sender: ${delivery.sender} · Dept: ${delivery.department} (${delivery.departmentLeadName}) · Bay: ${delivery.storageBay}`,
      location: `bg Front Desk — ${delivery.storageBay}`,
      timeHint: delivery.actionDueTime || '14:00',
    });
  };

  const requestCalendarSyncForTask = async (task: DeskTask) => {
    if (!getCalendarAccessToken()) {
      const ok = await handleGoogleSignIn();
      if (!ok) return;
    }
    setPendingCalendarItem({
      kind: 'task',
      id: task.id,
      summary: task.title,
      description: `${task.description} · Dept: ${task.department} · Priority: ${task.priority}`,
      location: 'bg Front Desk',
      timeHint: task.dueTime || '15:00',
    });
  };

  const handleConfirmCalendarSync = async (
    dateStr: string,
    startTime: string,
    durationMins: number
  ) => {
    if (!pendingCalendarItem) return;
    setCalendarSyncSubmitting(true);
    try {
      const startDate = new Date(`${dateStr}T${startTime}:00`);
      const endDate = new Date(startDate.getTime() + durationMins * 60_000);
      const created = await createGoogleCalendarEvent({
        summary: pendingCalendarItem.summary,
        description: pendingCalendarItem.description,
        location: pendingCalendarItem.location,
        startIso: startDate.toISOString(),
        endIso: endDate.toISOString(),
      });

      const syncedLabel = `${startTime}`;
      if (pendingCalendarItem.kind === 'mail') {
        const target = state.deliveries.find((d) => d.id === pendingCalendarItem.id);
        await updateDeliveryDoc(uid, pendingCalendarItem.id, {
          status: target?.status === 'Received' ? 'Scheduled' : target?.status,
          calendarSyncedAt: syncedLabel,
          calendarEventLink: created.htmlLink,
        });
      } else {
        await updateTaskDoc(uid, pendingCalendarItem.id, {
          calendarSyncedAt: syncedLabel,
          calendarEventLink: created.htmlLink,
        });
      }

      showToast(`Synced "${pendingCalendarItem.summary}" to Google Calendar.`);
      setPendingCalendarItem(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create Google Calendar event.';
      showToast(msg);
      if (!getCalendarAccessToken()) {
        setCalendarConnected(false);
      }
    } finally {
      setCalendarSyncSubmitting(false);
    }
  };

  // Task Manager actions
  const handleAddTask = async (payload: {
    title: string;
    description: string;
    category: TaskCategory;
    priority: TaskPriority;
    department: string;
    assigneeName: string;
    dueTime: string;
  }) => {
    const newTask: DeskTask = {
      id: `tsk-${Date.now()}`,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      priority: payload.priority,
      status: 'To Do',
      department: payload.department,
      assigneeName: payload.assigneeName,
      createdBy: activeProfile.userName,
      createdAt: getFormattedTime(),
      dueTime: payload.dueTime,
    };
    try {
      await createTaskDoc(uid, newTask);
      showToast(`Added task "${newTask.title}" to Task Manager.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, status: TaskStatus) => {
    try {
      await updateTaskDoc(uid, taskId, { status });
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteTaskDoc(uid, taskId);
      showToast('Removed task from Task Manager.');
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  // Notifications
  const handleMarkNotificationRead = async (id: string) => {
    try {
      await markNotificationReadDoc(uid, id);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const unreadIds = state.notifications.filter((n) => !n.read).map((n) => n.id);
    try {
      await markAllNotificationsReadDocs(uid, unreadIds);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  // Room & booking actions
  const handleOpenBookRoom = (roomId?: string) => {
    setPreselectedRoomId(roomId);
    setBookRoomModalOpen(true);
  };

  const handleBookRoom = async (payload: {
    roomId: string;
    title: string;
    organizerName: string;
    startTime: string;
    endTime: string;
    attendeesCount: number;
  }) => {
    const room = state.rooms.find((r) => r.id === payload.roomId);
    if (!room) return;
    const newBooking: RoomBooking = {
      id: `bk-${Date.now()}`,
      roomId: room.id,
      roomName: room.name,
      title: payload.title,
      organizerName: payload.organizerName,
      startTime: payload.startTime,
      endTime: payload.endTime,
      attendeesCount: payload.attendeesCount,
      status: 'Confirmed',
    };

    try {
      await createBookingAndUpdateRoomDoc(
        uid,
        newBooking,
        room.status === 'Available' ? 'Reserved' : undefined
      );
      showToast(`Reserved ${room.name} (${payload.startTime}–${payload.endTime}).`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleStartBooking = async (bookingId: string) => {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    try {
      await updateBookingAndRoomDoc(uid, bookingId, 'In Progress', booking.roomId, 'Occupied');
      showToast(`Started session in ${booking.roomName}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleCompleteBooking = async (bookingId: string) => {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    const room = state.rooms.find((r) => r.id === booking.roomId);
    const remaining = state.bookings.filter((b) => b.id !== bookingId && b.roomId === booking.roomId);
    const hasActive = remaining.some((b) => b.status === 'In Progress');
    const hasConfirmed = remaining.some((b) => b.status === 'Confirmed');
    const nextRoomStatus =
      room && room.status !== 'Maintenance'
        ? hasActive
          ? 'Occupied'
          : hasConfirmed
            ? 'Reserved'
            : 'Available'
        : undefined;

    try {
      await updateBookingAndRoomDoc(uid, bookingId, 'Completed', booking.roomId, nextRoomStatus);
      showToast(`Released ${booking.roomName}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    const room = state.rooms.find((r) => r.id === booking.roomId);
    const remaining = state.bookings.filter((b) => b.id !== bookingId && b.roomId === booking.roomId);
    const hasActive = remaining.some((b) => b.status === 'In Progress');
    const hasConfirmed = remaining.some((b) => b.status === 'Confirmed');
    const nextRoomStatus =
      room && room.status !== 'Maintenance'
        ? hasActive
          ? 'Occupied'
          : hasConfirmed
            ? 'Reserved'
            : 'Available'
        : undefined;

    try {
      await updateBookingAndRoomDoc(uid, bookingId, 'Cancelled', booking.roomId, nextRoomStatus);
      showToast(`Cancelled booking for ${booking.roomName}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleToggleMaintenance = async (roomId: string) => {
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room) return;
    const nextStatus = room.status === 'Maintenance' ? 'Available' : 'Maintenance';
    try {
      await updateRoomStatusDoc(uid, roomId, nextStatus);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  // Staff & Shift actions
  const handleUpdateStaffAvailability = async (
    staffId: string,
    availability: StaffAvailability
  ) => {
    try {
      await updateStaffAvailabilityDoc(uid, staffId, availability);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleAddShiftNote = async (category: ShiftCategory, message: string) => {
    const newNote: ShiftNote = {
      id: `sn-${Date.now()}`,
      authorName: activeProfile.userName,
      shiftLabel: 'Morning',
      createdAt: getFormattedTime(),
      category,
      message,
      resolved: false,
    };
    try {
      await createShiftNoteDoc(uid, newNote);
      showToast('Added note to shift handover log.');
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleToggleShiftNoteResolved = async (noteId: string) => {
    const note = state.shiftNotes.find((n) => n.id === noteId);
    if (!note) return;
    try {
      await updateShiftNoteResolvedDoc(uid, noteId, !note.resolved);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleCreateDocument = async (docItem: ScannedDocument) => {
    try {
      await createScannedDocumentDoc(uid, docItem);
      showToast(
        isOnline
          ? `Stored "${docItem.title}" in online Documents Vault.`
          : `Saved "${docItem.title}" offline — will auto-sync when online.`
      );
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await deleteScannedDocumentDoc(uid, docId);
      showToast('Removed document from vault.');
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleResetSampleData = async () => {
    try {
      await resetWorkspaceData(firebaseUser, {
        visitors: state.visitors.map((v) => v.id),
        deliveries: state.deliveries.map((d) => d.id),
        documents: state.documents.map((d) => d.id),
        tasks: state.tasks.map((t) => t.id),
        notifications: state.notifications.map((n) => n.id),
        rooms: state.rooms.map((r) => r.id),
        bookings: state.bookings.map((b) => b.id),
        staff: state.staff.map((s) => s.id),
        shiftNotes: state.shiftNotes.map((sn) => sn.id),
        keysLedger: state.keysLedger.map((k) => k.id),
        contractors: state.contractors.map((c) => c.id),
        facilityTickets: state.facilityTickets.map((ft) => ft.id),
        musterSessions: state.musterSessions.map((m) => m.id),
      });
      showToast('Restored initial bg Front Desk sample data.');
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleChangeRole = async (role: AccessRole) => {
    if (role === 'Super Admin' && !isSuperAdmin) {
      showToast('Super Admin role is restricted to authorized administrators.');
      return;
    }
    setActiveRole(role);
    try {
      await updateWorkspaceDoc(uid, { activeRole: role });
      showToast(`Switched access level to ${role}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleSaveCompanyProfile = async (profile: CompanyProfile) => {
    const canAdmin = isSuperAdmin || activeRole === 'Super Admin' || activeRole === 'Admin Assistant';
    if (!canAdmin) {
      showToast('Administrator privileges required to edit Company Information and Letterheads.');
      return;
    }
    try {
      await saveCompanyProfileDoc(uid, profile);
      setState((prev) => ({ ...prev, companyProfile: profile }));
      showToast(`Saved company profile & letterheads for ${profile.companyName}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleIssueKey = async (item: KeyLedgerItem) => {
    setState((prev) => ({ ...prev, keysLedger: [item, ...prev.keysLedger] }));
    if (firebaseUser) {
      try {
        await createKeyLedgerDoc(firebaseUser.uid, item);
      } catch (err) {
        surfaceAsyncFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}/keysLedger/${item.id}`);
      }
    }
    showToast(`Key/Asset ${item.code} issued to ${item.holderName} (${item.holderType}).`);
  };

  const handleReturnKey = async (id: string) => {
    const returnNow = new Date();
    const timeStr = `${String(returnNow.getHours()).padStart(2, '0')}:${String(returnNow.getMinutes()).padStart(2, '0')}`;
    const returnedAt = `Today, ${timeStr}`;
    setState((prev) => ({
      ...prev,
      keysLedger: prev.keysLedger.map((k) =>
        k.id === id ? { ...k, status: 'Returned', returnedAt } : k
      ),
    }));
    if (firebaseUser) {
      try {
        await updateKeyLedgerDoc(firebaseUser.uid, id, { status: 'Returned', returnedAt });
      } catch (err) {
        surfaceAsyncFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/keysLedger/${id}`);
      }
    }
    showToast('Key asset returned and custody cleared.');
  };

  const handleFlagKeyOverdue = async (id: string) => {
    setState((prev) => ({
      ...prev,
      keysLedger: prev.keysLedger.map((k) =>
        k.id === id ? { ...k, status: 'Overdue' } : k
      ),
    }));
    if (firebaseUser) {
      try {
        await updateKeyLedgerDoc(firebaseUser.uid, id, { status: 'Overdue' });
      } catch (err) {
        surfaceAsyncFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/keysLedger/${id}`);
      }
    }
    showToast('Key asset flagged as Overdue.');
  };

  const handleStartMuster = async (
    reason: string,
    totalExpected: number,
    missingNames: string[]
  ) => {
    if (!firebaseUser) return;
    const drillNum = stateRef.current.musterSessions.length + 1;
    const session: MusterSession = {
      id: `mst-${Date.now()}`,
      drillCode: `MST-${String(drillNum).padStart(2, '0')}`,
      reason: reason.trim() || 'Emergency Evacuation Drill',
      startedAtLabel: getFormattedTime(),
      initiatedBy: `${activeProfile.userName} (${activeProfile.role})`,
      status: 'Active',
      totalExpected,
      accountedIds: [],
      missingNames,
    };
    setState((prev) => ({
      ...prev,
      musterSessions: [session, ...prev.musterSessions],
    }));
    try {
      await createMusterSessionDoc(firebaseUser.uid, session);
    } catch (err) {
      surfaceAsyncFirestoreError(
        err,
        OperationType.CREATE,
        `users/${firebaseUser.uid}/musterLogs/${session.id}`
      );
    }
    showToast(`Emergency Muster ${session.drillCode} started (${totalExpected} expected).`);
  };

  const handleTogglePersonAccounted = async (
    session: MusterSession,
    personId: string,
    allRoster: Array<{ id: string; name: string }>
  ) => {
    if (!firebaseUser) return;
    const accountedSet = new Set(session.accountedIds);
    if (accountedSet.has(personId)) {
      accountedSet.delete(personId);
    } else {
      accountedSet.add(personId);
    }
    const nextAccountedIds = Array.from(accountedSet);
    const nextMissingNames = allRoster
      .filter((person) => !accountedSet.has(person.id))
      .map((person) => person.name);
    const nextTotalExpected = allRoster.length;

    setState((prev) => ({
      ...prev,
      musterSessions: prev.musterSessions.map((m) =>
        m.id === session.id
          ? {
              ...m,
              accountedIds: nextAccountedIds,
              missingNames: nextMissingNames,
              totalExpected: nextTotalExpected,
            }
          : m
      ),
    }));

    try {
      await updateMusterSessionDoc(firebaseUser.uid, session.id, {
        accountedIds: nextAccountedIds,
        missingNames: nextMissingNames,
        totalExpected: nextTotalExpected,
      });
    } catch (err) {
      surfaceAsyncFirestoreError(
        err,
        OperationType.UPDATE,
        `users/${firebaseUser.uid}/musterLogs/${session.id}`
      );
    }
  };

  const handleCompleteMuster = async (
    session: MusterSession,
    allRoster: Array<{ id: string; name: string }>
  ) => {
    if (!firebaseUser) return;
    const accountedSet = new Set(session.accountedIds);
    const nextMissingNames = allRoster
      .filter((person) => !accountedSet.has(person.id))
      .map((person) => person.name);
    const completedAtLabel = getFormattedTime();
    const notes =
      nextMissingNames.length === 0
        ? 'All on-site personnel accounted for safely at assembly point.'
        : `Closed with ${nextMissingNames.length} unaccounted person(s): ${nextMissingNames.join(', ')}.`;

    setState((prev) => ({
      ...prev,
      musterSessions: prev.musterSessions.map((m) =>
        m.id === session.id
          ? {
              ...m,
              status: 'Completed',
              completedAtLabel,
              totalExpected: allRoster.length,
              missingNames: nextMissingNames,
              notes,
            }
          : m
      ),
    }));

    try {
      await updateMusterSessionDoc(firebaseUser.uid, session.id, {
        status: 'Completed',
        completedAtLabel,
        accountedIds: session.accountedIds,
        missingNames: nextMissingNames,
        totalExpected: allRoster.length,
        notes,
      });
    } catch (err) {
      surfaceAsyncFirestoreError(
        err,
        OperationType.UPDATE,
        `users/${firebaseUser.uid}/musterLogs/${session.id}`
      );
    }
    showToast(`Emergency Muster ${session.drillCode} completed and archived.`);
  };

  const handleOpenReport = (kind: ReportKind) => {
    setReportKind(kind);
    setSearchFilterQuery('');
    setActiveView('company');
  };

  const handleSelectView = (view: DeskView) => {
    setSearchFilterQuery('');
    setActiveView(view);
  };

  const handleSelectSearchResult = (view: DeskView, filterQuery: string) => {
    setSearchFilterQuery(filterQuery);
    setActiveView(view);
  };

  return (
    <I18nProvider language={language} onLanguageChange={handleChangeLanguage}>
      <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-150">
        <Sidebar
          activeView={activeView}
          onSelectView={handleSelectView}
          companyProfile={state.companyProfile}
          activeProfile={activeProfile}
          isSuperAdmin={isSuperAdmin}
          onChangeRole={handleChangeRole}
          counts={sidebarCounts}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          userEmail={firebaseUser.email}
          onSignOut={handleSignOut}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onResetData={handleResetSampleData}
          onShowToast={showToast}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <TopBar
            activeView={activeView}
            companyProfile={state.companyProfile}
            activeProfile={activeProfile}
            visitors={state.visitors}
            deliveries={state.deliveries}
            documents={state.documents}
            tasks={state.tasks}
            notifications={state.notifications}
            theme={theme}
            isOnline={isOnline}
            hasPendingSync={hasPendingSync}
            onToggleTheme={handleToggleTheme}
            onSelectSearchResult={handleSelectSearchResult}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenCheckIn={() => setCheckInModalOpen(true)}
            onOpenLogDelivery={() => setDeliveryModalOpen(true)}
            onShowToast={showToast}
            currentTimeLabel={getHeaderClockLabel(now, language)}
          />

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {activeView === 'lobby' && (
            <LobbyOverview
              visitors={state.visitors}
              deliveries={state.deliveries}
              tasks={state.tasks}
              rooms={state.rooms}
              bookings={state.bookings}
              staff={state.staff}
              activeProfile={activeProfile}
              autoCheckoutConfig={state.autoCheckoutConfig}
              nowMs={now.getTime()}
              onNavigate={setActiveView}
              onCheckInVisitor={handleCheckInVisitor}
              onCheckOutVisitor={handleCheckOutVisitor}
              onNotifyHost={handleNotifyHost}
              onEmailHost={requestEmailForVisitor}
              onViewPass={setActivePassVisitor}
              onOpenNewVisitor={() => setCheckInModalOpen(true)}
              onCollectDelivery={handleCollectDelivery}
              onNotifyRecipient={handleNotifyRecipient}
              onEmailRecipient={requestEmailForDelivery}
              onSyncMailToCalendar={requestCalendarSyncForMail}
            />
          )}

          {activeView === 'dashboard' && (
            <DashboardView
              visitors={state.visitors}
              deliveries={state.deliveries}
              theme={theme}
              onOpenVisitors={() => handleSelectView('visitors')}
              onOpenDeliveries={() => handleSelectView('deliveries')}
              onOpenReport={handleOpenReport}
            />
          )}

          {activeView === 'visitors' && (
            <VisitorsView
              visitors={state.visitors}
              staff={state.staff}
              companyProfile={state.companyProfile}
              activeProfile={activeProfile}
              autoCheckoutConfig={state.autoCheckoutConfig}
              nowMs={now.getTime()}
              initialSearchQuery={searchFilterQuery}
              onUpdateAutoCheckout={handleUpdateAutoCheckout}
              onRunAutoCheckoutNow={() => runAutoCheckoutSweep(true)}
              onCheckInVisitor={handleCheckInVisitor}
              onCheckOutVisitor={handleCheckOutVisitor}
              onNotifyHost={handleNotifyHost}
              onEmailHost={requestEmailForVisitor}
              onToggleNda={handleToggleNda}
              onViewPass={setActivePassVisitor}
              onOpenNewVisitor={() => setCheckInModalOpen(true)}
              onOpenReport={handleOpenReport}
              onExportComplete={showToast}
            />
          )}

          {activeView === 'deliveries' && (
            <DeliveriesView
              deliveries={state.deliveries}
              companyProfile={state.companyProfile}
              activeProfile={activeProfile}
              calendarConnected={calendarConnected}
              calendarUserEmail={calendarUserEmail}
              calendarAuthLoading={calendarAuthLoading}
              initialSearchQuery={searchFilterQuery}
              onGoogleSignIn={handleGoogleSignIn}
              onSyncMailToCalendar={requestCalendarSyncForMail}
              onUpdateMailStatus={handleUpdateMailStatus}
              onNotifyRecipient={handleNotifyRecipient}
              onEmailRecipient={requestEmailForDelivery}
              onCollectDelivery={handleCollectDelivery}
              onOpenLogDelivery={() => setDeliveryModalOpen(true)}
              onOpenImportCsv={() => setImportCsvModalOpen(true)}
              onOpenReport={handleOpenReport}
              onNavigateToTasks={() => handleSelectView('tasks')}
              onPrintParcelSticker={setActiveStickerDelivery}
              onExportComplete={showToast}
            />
          )}

          {activeView === 'tasks' && (
            <TasksView
              tasks={state.tasks}
              activeProfile={activeProfile}
              calendarConnected={calendarConnected}
              calendarUserEmail={calendarUserEmail}
              calendarAuthLoading={calendarAuthLoading}
              initialSearchQuery={searchFilterQuery}
              onGoogleSignIn={handleGoogleSignIn}
              onSyncTaskToCalendar={requestCalendarSyncForTask}
              onOpenAddTask={() => setAddTaskModalOpen(true)}
              onOpenReport={handleOpenReport}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onDeleteTask={handleDeleteTask}
              onNavigateToMail={() => handleSelectView('deliveries')}
            />
          )}

          {activeView === 'rooms' && (
            <RoomsView
              rooms={state.rooms}
              bookings={state.bookings}
              onOpenBookRoom={handleOpenBookRoom}
              onStartBooking={handleStartBooking}
              onCompleteBooking={handleCompleteBooking}
              onCancelBooking={handleCancelBooking}
              onToggleMaintenance={handleToggleMaintenance}
            />
          )}

          {activeView === 'spatial' && (
            <Lobby3DView
              rooms={state.rooms}
              visitors={state.visitors}
              deliveries={state.deliveries}
              theme={theme}
              onNavigateZone={(view) => handleSelectView(view)}
            />
          )}

          {activeView === 'staff' && (
            <StaffAndShiftView
              staff={state.staff}
              shiftNotes={state.shiftNotes}
              activeProfile={activeProfile}
              onUpdateAvailability={handleUpdateStaffAvailability}
              onAddShiftNote={handleAddShiftNote}
              onToggleShiftNoteResolved={handleToggleShiftNoteResolved}
            />
          )}

          {activeView === 'documents' && (
            <DocumentsView
              documents={state.documents}
              staff={state.staff}
              companyProfile={state.companyProfile}
              activeProfile={activeProfile}
              isOnline={isOnline}
              hasPendingSync={hasPendingSync}
              initialSearchQuery={searchFilterQuery}
              getAuthToken={() => firebaseUser.getIdToken()}
              onCreateDocument={handleCreateDocument}
              onDeleteDocument={handleDeleteDocument}
              onOpenReport={() => handleOpenReport('documents')}
            />
          )}

          {activeView === 'keys' && (
            <KeysLedgerView
              items={state.keysLedger}
              visitors={state.visitors}
              staff={state.staff}
              contractors={state.contractors}
              companyProfile={state.companyProfile}
              initialSearchQuery={searchFilterQuery}
              onIssueKey={handleIssueKey}
              onReturnKey={handleReturnKey}
              onFlagOverdue={handleFlagKeyOverdue}
              onOpenReport={handleOpenReport}
              onExportComplete={showToast}
            />
          )}

          {activeView === 'muster' && (
            <EmergencyMusterView
              visitors={state.visitors}
              staff={state.staff}
              musterSessions={state.musterSessions}
              companyProfile={state.companyProfile}
              activeProfile={activeProfile}
              onStartMuster={handleStartMuster}
              onTogglePersonAccounted={handleTogglePersonAccounted}
              onCompleteMuster={handleCompleteMuster}
              onOpenReport={handleOpenReport}
              onExportComplete={showToast}
            />
          )}

          {activeView === 'company' && (
            <CompanyAndReportsView
              companyProfile={state.companyProfile}
              activeProfile={activeProfile}
              isSuperAdmin={isSuperAdmin}
              visitors={state.visitors}
              deliveries={state.deliveries}
              documents={state.documents}
              tasks={state.tasks}
              rooms={state.rooms}
              keysLedger={state.keysLedger}
              contractors={state.contractors}
              facilityTickets={state.facilityTickets}
              musterSessions={state.musterSessions}
              staff={state.staff}
              initialReportKind={reportKind}
              onSaveCompanyProfile={handleSaveCompanyProfile}
              onSwitchToSuperAdmin={() => handleChangeRole('Super Admin')}
              onOpenPresentation={() => setPresentationModalOpen(true)}
              onExportComplete={showToast}
            />
          )}
        </main>
        <DeveloperFooter variant="window" />
      </div>

      {/* Modals */}
      <CheckInVisitorModal
        open={checkInModalOpen}
        defaultDurationMins={state.autoCheckoutConfig.defaultDurationMins}
        staff={state.staff}
        onClose={() => setCheckInModalOpen(false)}
        onSubmit={handleCreateVisitor}
      />

      <VisitorPassModal
        visitor={activePassVisitor}
        companyProfile={state.companyProfile}
        onClose={() => setActivePassVisitor(null)}
        onToast={showToast}
      />

      <ParcelStickerModal
        delivery={activeStickerDelivery}
        companyProfile={state.companyProfile}
        onClose={() => setActiveStickerDelivery(null)}
        onToast={showToast}
      />

      <PresentationModal
        open={presentationModalOpen}
        deckInput={{
          companyProfile: state.companyProfile,
          activeProfile,
          visitors: state.visitors,
          deliveries: state.deliveries,
          documents: state.documents,
          tasks: state.tasks,
          rooms: state.rooms,
          keysLedger: state.keysLedger,
          contractors: state.contractors,
          facilityTickets: state.facilityTickets,
          musterSessions: state.musterSessions,
          staff: state.staff,
        }}
        onClose={() => setPresentationModalOpen(false)}
        onExportComplete={showToast}
      />

      <LogDeliveryModal
        open={deliveryModalOpen}
        staff={state.staff}
        nextAutoRefNumber={2610 + state.deliveries.length}
        getAuthToken={() => firebaseUser.getIdToken()}
        onClose={() => setDeliveryModalOpen(false)}
        onSubmit={handleLogDelivery}
      />

      <ImportMailCsvModal
        open={importCsvModalOpen}
        staff={state.staff}
        getAuthToken={() => firebaseUser.getIdToken()}
        onClose={() => setImportCsvModalOpen(false)}
        onConfirmImport={handleImportMailDrafts}
      />

      <AddTaskModal
        open={addTaskModalOpen}
        staff={state.staff}
        onClose={() => setAddTaskModalOpen(false)}
        onSubmit={handleAddTask}
      />

      <CalendarSyncConfirmModal
        item={pendingCalendarItem}
        submitting={calendarSyncSubmitting}
        onCancel={() => setPendingCalendarItem(null)}
        onConfirm={handleConfirmCalendarSync}
      />

      <EmailConfirmModal
        item={pendingEmailItem}
        submitting={emailSending}
        connectedEmail={calendarUserEmail}
        onCancel={() => setPendingEmailItem(null)}
        onConfirm={handleConfirmHostEmail}
      />

      <BookRoomModal
        open={bookRoomModalOpen}
        rooms={state.rooms}
        staff={state.staff}
        preselectedRoomId={preselectedRoomId}
        onClose={() => setBookRoomModalOpen(false)}
        onSubmit={handleBookRoom}
      />

      {/* Action Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg border border-slate-800 dark:border-slate-700 max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="flex-1">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
    </I18nProvider>
  );
}
