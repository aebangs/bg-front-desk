import { CalendarPlus, CheckCircle2, Play, Users, Wrench, XCircle } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { Room, RoomBooking } from '../types/frontdesk';
import { BookingStatusBadge, RoomStatusBadge } from './StatusText';

interface RoomsViewProps {
  rooms: Room[];
  bookings: RoomBooking[];
  onOpenBookRoom: (preselectedRoomId?: string) => void;
  onStartBooking: (bookingId: string) => void;
  onCompleteBooking: (bookingId: string) => void;
  onCancelBooking: (bookingId: string) => void;
  onToggleMaintenance: (roomId: string) => void;
}

export function RoomsView({
  rooms,
  bookings,
  onOpenBookRoom,
  onStartBooking,
  onCompleteBooking,
  onCancelBooking,
  onToggleMaintenance,
}: RoomsViewProps) {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('roomsTitle')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('roomsDesc')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenBookRoom()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
          {t('bookRoom')}
        </button>
      </div>

      {/* Room Availability Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.map((room) => {
          const activeBooking = bookings.find(
            (b) => b.roomId === room.id && b.status === 'In Progress'
          );
          const nextBooking = bookings.find(
            (b) => b.roomId === room.id && b.status === 'Confirmed'
          );

          return (
            <div
              key={room.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {room.name}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                      <span>{room.floor}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3 h-3" aria-hidden="true" />
                        {room.capacity} seats
                      </span>
                    </div>
                  </div>
                  <RoomStatusBadge status={room.status} />
                </div>

                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  {room.amenities.join(' · ')}
                </div>

                {(activeBooking || nextBooking) && (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    {activeBooking ? (
                      <div>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          Now: {activeBooking.title}
                        </span>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {activeBooking.startTime}–{activeBooking.endTime} ·{' '}
                          {activeBooking.organizerName}
                        </div>
                      </div>
                    ) : (
                      nextBooking && (
                        <div>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            Next: {nextBooking.title}
                          </span>
                          <div className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {nextBooking.startTime}–{nextBooking.endTime} ·{' '}
                            {nextBooking.organizerName}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onToggleMaintenance(room.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                >
                  <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                  {room.status === 'Maintenance' ? t('restoreSpace') : t('maintenance')}
                </button>

                <button
                  type="button"
                  disabled={room.status === 'Maintenance'}
                  onClick={() => onOpenBookRoom(room.id)}
                  className="px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-40 disabled:pointer-events-none rounded-md transition-colors whitespace-nowrap"
                >
                  {t('bookRoom')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bookings Schedule Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('roomScheduleTitle')}
          </h3>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {bookings.length}
          </span>
        </div>

        {bookings.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
            {t('searchNoResults')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Time Window</th>
                  <th className="py-2.5 px-4">Room</th>
                  <th className="py-2.5 px-4">Meeting</th>
                  <th className="py-2.5 px-4">Organizer</th>
                  <th className="py-2.5 px-4">Attendees</th>
                  <th className="py-2.5 px-4">{t('status')}</th>
                  <th className="py-2.5 px-5 text-end">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {bookings.map((booking) => (
                  <tr
                    key={booking.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors duration-100"
                  >
                    <td className="py-3 px-5 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {booking.startTime} – {booking.endTime}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {booking.roomName}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{booking.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {booking.organizerName}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {booking.attendeesCount}
                    </td>
                    <td className="py-3 px-4">
                      <BookingStatusBadge status={booking.status} />
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        {booking.status === 'Confirmed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onStartBooking(booking.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Play className="w-3 h-3" aria-hidden="true" />
                              Start
                            </button>
                            <button
                              type="button"
                              onClick={() => onCancelBooking(booking.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              {t('cancel')}
                            </button>
                          </>
                        )}
                        {booking.status === 'In Progress' && (
                          <button
                            type="button"
                            onClick={() => onCompleteBooking(booking.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-md transition-colors whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Release Room
                          </button>
                        )}
                        {(booking.status === 'Completed' || booking.status === 'Cancelled') && (
                          <span className="text-xs text-slate-400 dark:text-slate-500">Closed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
