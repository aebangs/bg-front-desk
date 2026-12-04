import {
  AlertTriangle,
  Bell,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  LogOut,
  PackageCheck,
  Send,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  BookingStatus,
  DeliveryStatus,
  RoomStatus,
  StaffAvailability,
  TaskPriority,
  TaskStatus,
  VisitorStatus,
} from '../types/frontdesk';

export function VisitorStatusBadge({
  status,
  autoCheckedOut,
}: {
  status: VisitorStatus;
  autoCheckedOut?: boolean;
}) {
  const { tStatus } = useI18n();
  if (status === 'Checked In') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Expected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
      <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {tStatus(status, autoCheckedOut)}
    </span>
  );
}

export function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  const { tStatus } = useI18n();
  if (status === 'Collected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <PackageCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Dispatched') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
        <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Action Required') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Scheduled') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
        <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Notified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
        <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
      <Inbox className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {tStatus(status)}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const { tStatus } = useI18n();
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {tStatus(status)}
    </span>
  );
}

export function TaskPriorityText({ priority }: { priority: TaskPriority }) {
  const { tStatus } = useI18n();
  if (priority === 'High') {
    return (
      <span className="text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
        {tStatus(priority)}
      </span>
    );
  }
  if (priority === 'Normal') {
    return (
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
        {tStatus(priority)}
      </span>
    );
  }
  return (
    <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
      {tStatus(priority)}
    </span>
  );
}

export function RoomStatusBadge({ status }: { status: RoomStatus }) {
  const { tStatus } = useI18n();
  if (status === 'Available') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Occupied') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Reserved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
        <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
      <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {tStatus(status)}
    </span>
  );
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { tStatus } = useI18n();
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
        <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {tStatus(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {tStatus(status)}
    </span>
  );
}

export function StaffStatusText({ availability }: { availability: StaffAvailability }) {
  const { tStatus } = useI18n();
  if (availability === 'On Site') {
    return (
      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        {tStatus(availability)}
      </span>
    );
  }
  if (availability === 'In Meeting') {
    return (
      <span className="text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        {tStatus(availability)}
      </span>
    );
  }
  if (availability === 'Remote') {
    return (
      <span className="text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
        {tStatus(availability)}
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
      {tStatus(availability)}
    </span>
  );
}
