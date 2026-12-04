import {
  ArrowRight,
  Bell,
  CalendarPlus,
  Check,
  IdCard,
  LogIn,
  LogOut,
  Mail,
  PackageCheck,
  UserPlus,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  AccessProfile,
  AutoCheckoutConfig,
  Delivery,
  DeskTask,
  DeskView,
  Room,
  RoomBooking,
  StaffMember,
  Visitor,
} from '../types/frontdesk';
import { Avatar } from './Avatar';
import {
  DeliveryStatusBadge,
  RoomStatusBadge,
  TaskPriorityText,
  VisitorStatusBadge,
} from './StatusText';

interface LobbyOverviewProps {
  visitors: Visitor[];
  deliveries: Delivery[];
  tasks: DeskTask[];
  rooms: Room[];
  bookings: RoomBooking[];
  staff: StaffMember[];
  activeProfile: AccessProfile;
  autoCheckoutConfig: AutoCheckoutConfig;
  nowMs: number;
  onNavigate: (view: DeskView) => void;
  onCheckInVisitor: (id: string) => void;
  onCheckOutVisitor: (id: string) => void;
  onNotifyHost: (visitor: Visitor) => void;
  onEmailHost?: (visitor: Visitor) => void;
  onViewPass: (visitor: Visitor) => void;
  onOpenNewVisitor: () => void;
  onCollectDelivery: (id: string) => void;
  onNotifyRecipient: (delivery: Delivery) => void;
  onEmailRecipient?: (delivery: Delivery) => void;
  onSyncMailToCalendar: (delivery: Delivery) => void;
}

export function LobbyOverview({
  visitors,
  deliveries,
  tasks,
  rooms,
  bookings,
  staff,
  activeProfile,
  autoCheckoutConfig,
  nowMs,
  onNavigate,
  onCheckInVisitor,
  onCheckOutVisitor,
  onNotifyHost,
  onEmailHost,
  onViewPass,
  onOpenNewVisitor,
  onCollectDelivery,
  onNotifyRecipient,
  onEmailRecipient,
  onSyncMailToCalendar,
}: LobbyOverviewProps) {
  const { t, tStatus } = useI18n();
  const onSiteCount = visitors.filter((v) => v.status === 'Checked In').length;
  const expectedCount = visitors.filter((v) => v.status === 'Expected').length;
  const pendingDeliveries = deliveries.filter((d) => d.status !== 'Collected');
  const actionMailCount = pendingDeliveries.filter(
    (d) => d.status === 'Action Required' || d.requiresAction
  ).length;
  const openTasks = tasks.filter((t) => t.status !== 'Completed');
  const availableRoomsCount = rooms.filter((r) => r.status === 'Available').length;

  const activeVisitors = visitors
    .filter((v) => v.status !== 'Checked Out')
    .sort((a, b) => {
      if (a.status === b.status) return a.expectedTime.localeCompare(b.expectedTime);
      return a.status === 'Expected' ? -1 : 1;
    });

  const activeBookings = bookings.filter(
    (b) => b.status === 'In Progress' || b.status === 'Confirmed'
  );

  const canCheckInOut = activeProfile.role !== 'Department Lead';
  const isAdminAssistant = activeProfile.role === 'Admin Assistant';

  const getHostAvatar = (hostId: string) =>
    staff.find((member) => member.id === hostId)?.avatarUrl;

  const getAutoCheckoutHint = (visitor: Visitor) => {
    if (!autoCheckoutConfig.enabled || !visitor.checkInTimestamp) return null;
    const mins = visitor.expectedDurationMins || autoCheckoutConfig.defaultDurationMins;
    const left = Math.ceil((visitor.checkInTimestamp + mins * 60_000 - nowMs) / 60_000);
    return left > 0 ? `${left}m left` : 'Due';
  };

  return (
    <div className="space-y-6">
      {/* 4-column flat operational metric strip */}
      <section
        aria-label="Daily front desk summary"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('onSiteVisitors')}</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {onSiteCount}
            </span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              {autoCheckoutConfig.enabled
                ? `Auto-out ${autoCheckoutConfig.defaultDurationMins}m`
                : `${expectedCount} ${tStatus('Expected')}`}
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('mailParcelsHeld')}</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {pendingDeliveries.length}
            </span>
            <span
              className={`text-xs font-medium ${
                actionMailCount > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {actionMailCount > 0
                ? `${actionMailCount} ${tStatus('Action Required')}`
                : tStatus('Received')}
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('openAdminTasks')}</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {openTasks.length}
            </span>
            <span className="text-xs text-blue-700 dark:text-blue-400 font-medium">
              {openTasks.filter((tItem) => tItem.autoSyncedFromMail).length} {t('navDeliveries')}
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('availableRooms')}</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {availableRoomsCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              / {rooms.length}
            </span>
          </div>
        </div>
      </section>

      {/* Main operational workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Active Lobby & Expected Arrivals + Admin Task Queue */}
        <div className="xl:col-span-8 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t('activeLobbyTitle')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('activeLobbyDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('visitors')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
              >
                {t('fullVisitorLog')}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {activeVisitors.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t('noActiveVisitors')}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t('activeLobbyDesc')}
                </p>
                {canCheckInOut && (
                  <button
                    type="button"
                    onClick={onOpenNewVisitor}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('checkInFirstVisitor')}
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-5">{t('visitorCol')}</th>
                      <th className="py-2.5 px-4">{t('hostCol')}</th>
                      <th className="py-2.5 px-4">{t('timeLimitCol')}</th>
                      <th className="py-2.5 px-4">{t('status')}</th>
                      <th className="py-2.5 px-5 text-end">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {activeVisitors.map((visitor) => {
                      const hint = getAutoCheckoutHint(visitor);
                      return (
                        <tr
                          key={visitor.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors duration-100"
                        >
                          <td className="py-3 px-5">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{visitor.fullName}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span>{visitor.company}</span>
                              <span aria-hidden="true">·</span>
                              <span>{visitor.purpose}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                {visitor.badgeCode}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                name={visitor.hostName}
                                src={getHostAvatar(visitor.hostId)}
                                size="sm"
                              />
                              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {visitor.hostName}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {visitor.status === 'Checked In' ? (
                              <span>
                                In {visitor.checkInTime}
                                {hint ? ` · ${hint}` : ''}
                              </span>
                            ) : (
                              `ETA ${visitor.expectedTime}`
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <VisitorStatusBadge
                              status={visitor.status}
                              autoCheckedOut={visitor.autoCheckedOut}
                            />
                          </td>

                          <td className="py-3 px-5">
                            <div className="flex items-center justify-end gap-1.5">
                              {visitor.status === 'Expected' && canCheckInOut ? (
                                <button
                                  type="button"
                                  onClick={() => onCheckInVisitor(visitor.id)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                                  Check In
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onNotifyHost(visitor)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                                  >
                                    <Bell className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                                    Notify
                                  </button>
                                  {onEmailHost && (
                                    <button
                                      type="button"
                                      onClick={() => onEmailHost(visitor)}
                                      title="Send host notification via Gmail"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition-colors whitespace-nowrap"
                                    >
                                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                      Email
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onViewPass(visitor)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                                  >
                                    <IdCard className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                                    Pass
                                  </button>
                                  {canCheckInOut && (
                                    <button
                                      type="button"
                                      onClick={() => onCheckOutVisitor(visitor.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                                    >
                                      <LogOut className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                                      Sign Out
                                    </button>
                                  )}
                                </>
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

          {/* Task Manager Summary Panel */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t('adminTaskManager')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('navDeliveries')} → {t('navTasks')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap"
              >
                {t('navTasks')}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {openTasks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {tStatus('Completed')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {openTasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <TaskPriorityText priority={task.priority} />
                        <span aria-hidden="true">·</span>
                        <span>{task.department}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Due {task.dueTime}</span>
                        {task.autoSyncedFromMail && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700 dark:text-blue-400 font-medium">Mail Auto-Sync</span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('tasks')}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      {t('navTasks')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Mailroom Hold Queue & Room Status */}
        <div className="xl:col-span-4 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t('pendingMailRouting')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('deliveries')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap"
              >
                {t('openMailroom')}
              </button>
            </div>

            {pendingDeliveries.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {tStatus('Collected')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {pendingDeliveries.slice(0, 4).map((delivery) => (
                  <div key={delivery.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {delivery.subject}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{delivery.department}</span>
                          <span aria-hidden="true">·</span>
                          <span>{delivery.recipientName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-700 dark:text-slate-300">{delivery.storageBay}</span>
                        </div>
                      </div>
                      <DeliveryStatusBadge status={delivery.status} />
                    </div>

                    <div className="flex items-center justify-end gap-1.5">
                      {isAdminAssistant && !delivery.calendarSyncedAt && (
                        <button
                          type="button"
                          onClick={() => onSyncMailToCalendar(delivery)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded transition-colors whitespace-nowrap"
                        >
                          <CalendarPlus className="w-3 h-3" aria-hidden="true" />
                          Calendar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNotifyRecipient(delivery)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded transition-colors whitespace-nowrap"
                      >
                        <Bell className="w-3 h-3" aria-hidden="true" />
                        Notify
                      </button>
                      {onEmailRecipient && (
                        <button
                          type="button"
                          onClick={() => onEmailRecipient(delivery)}
                          title="Send pickup notification via Gmail"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded transition-colors whitespace-nowrap"
                        >
                          <Mail className="w-3 h-3" aria-hidden="true" />
                          Email
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCollectDelivery(delivery.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded transition-colors whitespace-nowrap"
                      >
                        <PackageCheck className="w-3 h-3" aria-hidden="true" />
                        Collect
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t('roomScheduleTitle')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('rooms')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap"
              >
                {t('manageRooms')}
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {rooms.slice(0, 5).map((room) => {
                const currentBooking = activeBookings.find((b) => b.roomId === room.id);
                return (
                  <div key={room.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{room.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {currentBooking ? (
                          <span className="tabular-nums">
                            {currentBooking.startTime}–{currentBooking.endTime} ·{' '}
                            {currentBooking.organizerName}
                          </span>
                        ) : (
                          <span>
                            {room.floor} · {room.capacity} seats
                          </span>
                        )}
                      </div>
                    </div>
                    <RoomStatusBadge status={room.status} />
                  </div>
                );
              })}
            </div>
          </section>

          <div className="px-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {t('accessLevel')}: {tStatus(activeProfile.role)}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('staff')}
              className="text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium"
            >
              {t('navStaff')} →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
