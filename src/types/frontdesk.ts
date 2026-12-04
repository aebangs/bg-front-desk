export type DeskView =
  | 'lobby'
  | 'dashboard'
  | 'kiosk'
  | 'visitors'
  | 'deliveries'
  | 'documents'
  | 'tasks'
  | 'keys'
  | 'contractors'
  | 'muster'
  | 'facilities'
  | 'rooms'
  | 'staff'
  | 'spatial'
  | 'company';

export type AccessRole =
  | 'Super Admin'
  | 'Admin Assistant'
  | 'Manager'
  | 'Department Lead'
  | 'Front Desk Attendant';

export interface AccessProfile {
  role: AccessRole;
  userName: string;
  department: string;
  permissionsSummary: string;
}

export interface CompanyProfile {
  companyName: string;
  tagline: string;
  logoDataUrl: string;
  portraitLetterheadUrl?: string;
  landscapeLetterheadUrl?: string;
  registrationNumber: string;
  address: string;
  phone: string;
  email: string;
  website: string;
}

export type VisitorPurpose = 'Meeting' | 'Interview' | 'Contractor' | 'Delivery' | 'Tour';
export type VisitorStatus = 'Expected' | 'Checked In' | 'Checked Out';

export interface Visitor {
  id: string;
  badgeCode: string;
  fullName: string;
  company: string;
  email: string;
  phone: string;
  purpose: VisitorPurpose;
  hostId: string;
  hostName: string;
  status: VisitorStatus;
  ndaSigned: boolean;
  expectedTime: string;
  expectedDurationMins: number;
  checkInTime?: string;
  checkInTimestamp?: number;
  checkOutTime?: string;
  autoCheckedOut?: boolean;
  notifiedAt?: string;
  notes?: string;
}

export interface AutoCheckoutConfig {
  enabled: boolean;
  defaultDurationMins: number;
}

export type MailDirection = 'Incoming' | 'Outgoing';
export type ReferenceMode = 'Auto' | 'Custom';
export type Carrier = 'UPS' | 'FedEx' | 'DHL' | 'USPS' | 'Local Courier' | 'Internal Mail';
export type PackageType =
  | 'Mail'
  | 'Parcel'
  | 'Envelope'
  | 'Equipment'
  | 'Perishable'
  | 'Application File';
export type DeliveryStatus =
  | 'Received'
  | 'Action Required'
  | 'Notified'
  | 'Scheduled'
  | 'Overdue'
  | 'Collected'
  | 'Dispatched';

export interface Delivery {
  id: string;
  direction: MailDirection;
  referenceCode: string;
  referenceMode: ReferenceMode;
  trackingCode: string;
  subject: string;
  sender: string;
  carrier: Carrier;
  recipientId: string;
  recipientName: string;
  department: string;
  departmentLeadName: string;
  packageType: PackageType;
  isJobApplication?: boolean;
  applicantName?: string;
  positionApplied?: string;
  applicantEmail?: string;
  applicantPhone?: string;
  storageBay: string;
  arrivedAt: string;
  notifiedAt?: string;
  managerNotifiedAt?: string;
  deptLeadNotifiedAt?: string;
  pickedUpAt?: string;
  status: DeliveryStatus;
  requiresAction: boolean;
  actionDueTime?: string;
  linkedTaskId?: string;
  calendarSyncedAt?: string;
  calendarEventLink?: string;
  notes?: string;
}

export interface ParsedMailDraft {
  direction: MailDirection;
  referenceCode: string;
  referenceMode: ReferenceMode;
  subject: string;
  sender: string;
  recipientName: string;
  department: string;
  carrier: Carrier;
  packageType: PackageType;
  isJobApplication: boolean;
  applicantName?: string;
  positionApplied?: string;
  applicantEmail?: string;
  applicantPhone?: string;
  trackingCode?: string;
  storageBay?: string;
  arrivedAt?: string;
  status: DeliveryStatus;
  requiresAction: boolean;
  notes?: string;
}

export type DocumentCategory =
  | 'Legal & NDA'
  | 'Mail & Parcel Scan'
  | 'HR & Application'
  | 'Invoices & Permits'
  | 'Facilities & Security';

export type DocumentSourceMethod = 'Camera Scan' | 'File Upload';

export type DocumentMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'application/pdf';

export interface ScannedDocument {
  id: string;
  referenceCode: string;
  title: string;
  category: DocumentCategory;
  sourceMethod: DocumentSourceMethod;
  mimeType: DocumentMimeType;
  fileName: string;
  fileSizeBytes: number;
  fileDataUrl: string;
  department: string;
  uploadedBy: string;
  scannedAt: string;
  linkedRef?: string;
  notes?: string;
}

export type TaskStatus = 'To Do' | 'In Progress' | 'Completed';
export type TaskPriority = 'High' | 'Normal' | 'Low';
export type TaskCategory = 'Mail Action' | 'Visitor Prep' | 'Facilities' | 'Admin';

export interface DeskTask {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  department: string;
  assigneeName: string;
  createdBy: string;
  createdAt: string;
  dueTime: string;
  sourceMailId?: string;
  autoSyncedFromMail?: boolean;
  calendarSyncedAt?: string;
  calendarEventLink?: string;
}

export type NotificationRecipientRole = 'Manager' | 'Department Lead' | 'Admin Assistant';

export interface DeskNotification {
  id: string;
  recipientRole: NotificationRecipientRole;
  department?: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  relatedMailId?: string;
}

export type RoomStatus = 'Available' | 'Occupied' | 'Reserved' | 'Maintenance';

export interface Room {
  id: string;
  name: string;
  floor: string;
  capacity: number;
  amenities: string[];
  status: RoomStatus;
}

export type BookingStatus = 'Confirmed' | 'In Progress' | 'Completed' | 'Cancelled';

export interface RoomBooking {
  id: string;
  roomId: string;
  roomName: string;
  title: string;
  organizerName: string;
  startTime: string;
  endTime: string;
  attendeesCount: number;
  status: BookingStatus;
}

export type StaffAvailability = 'On Site' | 'In Meeting' | 'Remote' | 'Out of Office';

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  department: string;
  isDepartmentLead?: boolean;
  email: string;
  phone?: string;
  extension: string;
  deskLocation: string;
  avatarUrl?: string;
  availability: StaffAvailability;
}

export type ShiftCategory = 'Handover' | 'VIP' | 'Facilities' | 'Security';

export interface ShiftNote {
  id: string;
  authorName: string;
  shiftLabel: 'Morning' | 'Afternoon' | 'Evening';
  createdAt: string;
  category: ShiftCategory;
  message: string;
  resolved: boolean;
}

export type KeyAssetCategory =
  | 'Physical Key'
  | 'RFID Access Card'
  | 'Loaner Equipment'
  | 'Parking Pass';

export type KeyAssetStatus = 'Issued' | 'Overdue' | 'Returned';
export type KeyHolderType = 'Visitor' | 'Contractor' | 'Staff';

export interface KeyLedgerItem {
  id: string;
  code: string;
  label: string;
  category: KeyAssetCategory;
  holderName: string;
  holderType: KeyHolderType;
  linkedRef?: string;
  issuedAt: string;
  expectedReturnTime: string;
  returnedAt?: string;
  status: KeyAssetStatus;
  notes?: string;
}

export type ContractorComplianceStatus =
  | 'Compliant'
  | 'Expiring Soon'
  | 'Expired'
  | 'Suspended';

export interface ContractorRecord {
  id: string;
  contractorName: string;
  company: string;
  trade: string;
  phone: string;
  email: string;
  insurancePolicy: string;
  insuranceExpiry: string;
  inductionPassed: boolean;
  inductionExpiry: string;
  workPermitRef?: string;
  status: ContractorComplianceStatus;
  notes?: string;
}

export type FacilityTicketCategory =
  | 'HVAC & Climate'
  | 'Access & Doors'
  | 'IT & AV'
  | 'Lighting & Electrical'
  | 'Janitorial'
  | 'Safety & Security';

export type FacilityTicketPriority = 'Urgent' | 'High' | 'Normal';
export type FacilityTicketStatus = 'Open' | 'In Progress' | 'Resolved';

export interface FacilityTicket {
  id: string;
  ticketCode: string;
  title: string;
  location: string;
  roomId?: string;
  category: FacilityTicketCategory;
  priority: FacilityTicketPriority;
  reportedBy: string;
  assignedTo: string;
  status: FacilityTicketStatus;
  createdAtLabel: string;
  resolvedAtLabel?: string;
  linkedTaskId?: string;
  notes?: string;
}

export type MusterDrillStatus = 'Active' | 'Completed';

export interface MusterSession {
  id: string;
  drillCode: string;
  reason: string;
  startedAtLabel: string;
  completedAtLabel?: string;
  initiatedBy: string;
  status: MusterDrillStatus;
  totalExpected: number;
  accountedIds: string[];
  missingNames: string[];
  notes?: string;
}

export type ReportKind =
  | 'mail-all'
  | 'mail-incoming'
  | 'mail-outgoing'
  | 'mail-applications'
  | 'visitors'
  | 'tasks'
  | 'documents'
  | 'keys'
  | 'contractors'
  | 'muster'
  | 'facilities'
  | 'operations';

export interface DeskState {
  companyProfile: CompanyProfile;
  visitors: Visitor[];
  autoCheckoutConfig: AutoCheckoutConfig;
  deliveries: Delivery[];
  documents: ScannedDocument[];
  tasks: DeskTask[];
  notifications: DeskNotification[];
  rooms: Room[];
  bookings: RoomBooking[];
  staff: StaffMember[];
  shiftNotes: ShiftNote[];
  keysLedger: KeyLedgerItem[];
  contractors: ContractorRecord[];
  facilityTickets: FacilityTicket[];
  musterSessions: MusterSession[];
}
