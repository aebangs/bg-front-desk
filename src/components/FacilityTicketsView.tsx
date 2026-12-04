import {
  CheckCircle2,
  Download,
  Play,
  Plus,
  Printer,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { buildCompanyCsvBanner, downloadCsv } from '../lib/csvExport';
import {
  AccessProfile,
  CompanyProfile,
  FacilityTicket,
  FacilityTicketCategory,
  FacilityTicketPriority,
  FacilityTicketStatus,
  ReportKind,
  Room,
  StaffMember,
} from '../types/frontdesk';

interface FacilityTicketsViewProps {
  tickets: FacilityTicket[];
  rooms: Room[];
  staff: StaffMember[];
  companyProfile: CompanyProfile;
  activeProfile: AccessProfile;
  initialSearchQuery?: string;
  onCreateTicket: (payload: {
    title: string;
    location: string;
    roomId?: string;
    category: FacilityTicketCategory;
    priority: FacilityTicketPriority;
    assignedTo: string;
    notes: string;
    placeRoomInMaintenance: boolean;
    createLinkedTask: boolean;
  }) => Promise<void> | void;
  onUpdateTicketStatus: (
    ticket: FacilityTicket,
    status: FacilityTicketStatus,
    restoreRoom?: boolean
  ) => Promise<void> | void;
  onOpenReport: (kind: ReportKind) => void;
  onExportComplete?: (message: string) => void;
}

type TicketTab = 'All' | FacilityTicketStatus;

export function FacilityTicketsView({
  tickets,
  rooms,
  staff,
  companyProfile,
  activeProfile,
  initialSearchQuery = '',
  onCreateTicket,
  onUpdateTicketStatus,
  onOpenReport,
  onExportComplete,
}: FacilityTicketsViewProps) {
  const { t, tStatus } = useI18n();
  const [tab, setTab] = useState<TicketTab>('All');
  const [query, setQuery] = useState(initialSearchQuery);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [roomId, setRoomId] = useState('');
  const [category, setCategory] = useState<FacilityTicketCategory>('Access & Doors');
  const [priority, setPriority] = useState<FacilityTicketPriority>('High');
  const [assignedTo, setAssignedTo] = useState(
    staff.find((s) => s.department === 'Facilities')?.name ?? staff[0]?.name ?? 'David Morales'
  );
  const [notes, setNotes] = useState('');
  const [placeRoomInMaintenance, setPlaceRoomInMaintenance] = useState(false);
  const [createLinkedTask, setCreateLinkedTask] = useState(true);

  const counts = useMemo(
    () => ({
      All: tickets.length,
      Open: tickets.filter((f) => f.status === 'Open').length,
      'In Progress': tickets.filter((f) => f.status === 'In Progress').length,
      Resolved: tickets.filter((f) => f.status === 'Resolved').length,
      Urgent: tickets.filter((f) => f.priority === 'Urgent' && f.status !== 'Resolved').length,
    }),
    [tickets]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((f) => {
      if (tab !== 'All' && f.status !== tab) return false;
      if (!q) return true;
      return (
        f.ticketCode.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q) ||
        f.location.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.assignedTo.toLowerCase().includes(q) ||
        f.status.toLowerCase().includes(q)
      );
    });
  }, [tickets, tab, query]);

  const handleRoomChange = (nextRoomId: string) => {
    setRoomId(nextRoomId);
    const room = rooms.find((r) => r.id === nextRoomId);
    if (room) {
      setLocation(`${room.floor} · ${room.name}`);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) return;
    await onCreateTicket({
      title: title.trim().slice(0, 160),
      location: location.trim().slice(0, 120),
      roomId: roomId || undefined,
      category,
      priority,
      assignedTo: assignedTo.trim().slice(0, 120) || 'Facilities Lead',
      notes: notes.trim().slice(0, 500),
      placeRoomInMaintenance: Boolean(roomId && placeRoomInMaintenance),
      createLinkedTask,
    });
    setTitle('');
    setLocation('');
    setRoomId('');
    setNotes('');
    setPlaceRoomInMaintenance(false);
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'Ticket Code',
      'Issue Title',
      'Location',
      'Category',
      'Priority',
      'Reported By',
      'Assigned To',
      'Created',
      'Resolved',
      'Status',
      'Notes',
    ];
    const rows = filtered.map((f) => [
      f.ticketCode,
      f.title,
      f.location,
      f.category,
      f.priority,
      f.reportedBy,
      f.assignedTo,
      f.createdAtLabel,
      f.resolvedAtLabel ?? '',
      f.status,
      f.notes ?? '',
    ]);
    downloadCsv(
      'bg-front-desk-facility-tickets.csv',
      headers,
      rows,
      buildCompanyCsvBanner(companyProfile, 'Maintenance & Facility Ticketing Register')
    );
    onExportComplete?.(`Exported ${filtered.length} facility tickets to CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Tickets</div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {counts.Open}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">In Progress</div>
          <div className="font-display text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {counts['In Progress']}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Urgent Active</div>
          <div className="font-display text-2xl font-bold text-red-700 dark:text-red-400 mt-1 tabular-nums">
            {counts.Urgent}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Resolved</div>
          <div className="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {counts.Resolved}
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start overflow-x-auto max-w-full"
          role="tablist"
        >
          {(['All', 'Open', 'In Progress', 'Resolved'] as TicketTab[]).map((itemTab) => {
            const active = tab === itemTab;
            return (
              <button
                key={itemTab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(itemTab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {itemTab === 'All' ? t('all') : tStatus(itemTab)}{' '}
                <span className="font-mono tabular-nums text-slate-400 ms-1">
                  {counts[itemTab]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ticket #FC, location, assignee..."
              className="w-full ps-9 pe-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t('exportCsv')}
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('facilities')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            {t('printReport')}
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Log Facility Ticket
          </button>
        </div>
      </div>

      {/* Ticket Queue */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Wrench className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-2">
              No facility tickets match this filter
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Log Facility Ticket
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((ticket) => {
              const linkedRoom = ticket.roomId
                ? rooms.find((r) => r.id === ticket.roomId)
                : undefined;
              return (
                <div
                  key={ticket.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs flex-wrap">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        #{ticket.ticketCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          ticket.priority === 'Urgent'
                            ? 'text-red-700 dark:text-red-400'
                            : ticket.priority === 'High'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {tStatus(ticket.priority)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-600 dark:text-slate-400">{ticket.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-medium ${
                          ticket.status === 'Resolved'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : ticket.status === 'In Progress'
                              ? 'text-blue-700 dark:text-blue-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {tStatus(ticket.status)}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {ticket.title}
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                      <span>Location: {ticket.location}</span>
                      <span aria-hidden="true">·</span>
                      <span>Assigned: {ticket.assignedTo}</span>
                      <span aria-hidden="true">·</span>
                      <span>Reported by {ticket.reportedBy}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ticket.createdAtLabel}</span>
                    </div>

                    {ticket.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 pt-0.5">
                        {ticket.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ticket.status === 'Open' && (
                      <button
                        type="button"
                        onClick={() => onUpdateTicketStatus(ticket, 'In Progress')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 rounded-md"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        Start Work
                      </button>
                    )}
                    {ticket.status !== 'Resolved' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTicketStatus(
                            ticket,
                            'Resolved',
                            Boolean(linkedRoom && linkedRoom.status === 'Maintenance')
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 rounded-md"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {linkedRoom && linkedRoom.status === 'Maintenance'
                          ? 'Resolve & Restore Room'
                          : 'Mark Resolved'}
                      </button>
                    )}
                    {ticket.status === 'Resolved' && (
                      <span className="text-xs font-mono text-slate-400">
                        Resolved {ticket.resolvedAtLabel || ''}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Log Facility Ticket Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="facility-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 id="facility-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Log Maintenance &amp; Facility Ticket
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label htmlFor="f-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Issue Summary *
                </label>
                <input
                  id="f-title"
                  required
                  maxLength={160}
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Lobby reception badge printer paper jam / HVAC leak"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="f-room" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Linked Conference Room (Optional)
                  </label>
                  <select
                    id="f-room"
                    value={roomId}
                    onChange={(e) => handleRoomChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="">General Area / Not Room Specific</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.floor})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="f-loc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Location *
                  </label>
                  <input
                    id="f-loc"
                    required
                    maxLength={120}
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ground Lobby · West Desk"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="f-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    id="f-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FacilityTicketCategory)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="Access & Doors">Access &amp; Doors</option>
                    <option value="HVAC & Climate">HVAC &amp; Climate</option>
                    <option value="IT & AV">IT &amp; AV</option>
                    <option value="Lighting & Electrical">Lighting &amp; Electrical</option>
                    <option value="Janitorial">Janitorial</option>
                    <option value="Safety & Security">Safety &amp; Security</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="f-pri" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    id="f-pri"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as FacilityTicketPriority)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="f-assign" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Assign To
                  </label>
                  <input
                    id="f-assign"
                    maxLength={120}
                    list="facility-assignees"
                    type="text"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <datalist id="facility-assignees">
                    {staff.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.department}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label htmlFor="f-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Inspection Notes ({activeProfile.userName})
                </label>
                <textarea
                  id="f-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional details or vendor escalation notes"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>

              <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createLinkedTask}
                    onChange={(e) => setCreateLinkedTask(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                  />
                  Also add follow-up task in Admin Task Manager
                </label>

                {roomId && (
                  <label className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={placeRoomInMaintenance}
                      onChange={(e) => setPlaceRoomInMaintenance(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-amber-700 focus:ring-amber-600"
                    />
                    Switch linked room to Maintenance mode immediately
                  </label>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Create Facility Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
