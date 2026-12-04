import { CheckCircle2, Circle, Plus, Search } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  AccessProfile,
  ShiftCategory,
  ShiftNote,
  StaffAvailability,
  StaffMember,
} from '../types/frontdesk';
import { Avatar } from './Avatar';
import { StaffStatusText } from './StatusText';

interface StaffAndShiftViewProps {
  staff: StaffMember[];
  shiftNotes: ShiftNote[];
  activeProfile: AccessProfile;
  onUpdateAvailability: (staffId: string, availability: StaffAvailability) => void;
  onAddShiftNote: (category: ShiftCategory, message: string) => void;
  onToggleShiftNoteResolved: (noteId: string) => void;
}

export function StaffAndShiftView({
  staff,
  shiftNotes,
  activeProfile,
  onUpdateAvailability,
  onAddShiftNote,
  onToggleShiftNoteResolved,
}: StaffAndShiftViewProps) {
  const { t, tStatus } = useI18n();
  const [query, setQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [noteCategory, setNoteCategory] = useState<ShiftCategory>('Handover');
  const [noteMessage, setNoteMessage] = useState('');

  const canEditStaffStatus =
    activeProfile.role === 'Admin Assistant' || activeProfile.role === 'Manager';

  const departments = useMemo(
    () => ['All', ...Array.from(new Set(staff.map((s) => s.department)))],
    [staff]
  );

  const filteredStaff = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff.filter((member) => {
      if (departmentFilter !== 'All' && member.department !== departmentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        member.role.toLowerCase().includes(q) ||
        member.department.toLowerCase().includes(q) ||
        member.extension.toLowerCase().includes(q)
      );
    });
  }, [staff, query, departmentFilter]);

  const handleSubmitNote = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = noteMessage.trim().slice(0, 600);
    if (!trimmed) return;
    onAddShiftNote(noteCategory, trimmed);
    setNoteMessage('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Staff & Host Directory */}
      <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('staffDirectoryTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('staffDirectoryDesc')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-48">
              <Search
                className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter staff..."
                aria-label="Filter staff directory"
                className="w-full ps-8 pe-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept === 'All' ? t('allDepts') : dept}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filteredStaff.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No staff members match the current filter.
            </div>
          ) : (
            filteredStaff.map((member) => (
              <div
                key={member.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar name={member.name} src={member.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {member.name}
                      </span>
                      {member.isDepartmentLead && (
                        <>
                          <span className="text-xs text-slate-400 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                            Dept In-Charge
                          </span>
                        </>
                      )}
                      <span className="text-xs text-slate-400 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <StaffStatusText availability={member.availability} />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{member.role}</span>
                      <span aria-hidden="true">·</span>
                      <span>{member.deskLocation}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {member.extension}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 self-end sm:self-center">
                  <select
                    value={member.availability}
                    disabled={!canEditStaffStatus}
                    onChange={(e) =>
                      onUpdateAvailability(member.id, e.target.value as StaffAvailability)
                    }
                    aria-label={`Availability status for ${member.name}`}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="On Site">{tStatus('On Site')}</option>
                    <option value="In Meeting">{tStatus('In Meeting')}</option>
                    <option value="Remote">{tStatus('Remote')}</option>
                    <option value="Out of Office">{tStatus('Out of Office')}</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Shift Handover & Desk Log */}
      <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('shiftHandoverTitle')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Record keycard holds, VIP instructions, and facilities escalations for the next shift.
          </p>
        </div>

        <form onSubmit={handleSubmitNote} className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="shift-category" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              New Desk Entry ({activeProfile.userName})
            </label>
            <select
              id="shift-category"
              value={noteCategory}
              onChange={(e) => setNoteCategory(e.target.value as ShiftCategory)}
              className="px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="Handover">Handover</option>
              <option value="VIP">VIP</option>
              <option value="Facilities">Facilities</option>
              <option value="Security">Security</option>
            </select>
          </div>

          <textarea
            value={noteMessage}
            maxLength={600}
            onChange={(e) => setNoteMessage(e.target.value)}
            rows={2}
            placeholder="Write a clear note for the incoming desk coordinator..."
            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!noteMessage.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 disabled:opacity-40 disabled:pointer-events-none rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {t('postNote')}
            </button>
          </div>
        </form>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {shiftNotes.map((note) => (
            <div key={note.id} className="p-5 flex items-start gap-3">
              <button
                type="button"
                onClick={() => onToggleShiftNoteResolved(note.id)}
                aria-label={note.resolved ? 'Mark note unresolved' : 'Mark note resolved'}
                className="mt-0.5 text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors shrink-0"
              >
                {note.resolved ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Circle className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                  <span
                    className={`font-medium ${
                      note.category === 'Security'
                        ? 'text-red-700 dark:text-red-400'
                        : note.category === 'VIP'
                          ? 'text-blue-700 dark:text-blue-400'
                          : note.category === 'Facilities'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {note.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{note.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{note.createdAt}</span>
                  {note.resolved && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">Resolved</span>
                    </>
                  )}
                </div>

                <p
                  className={`mt-1.5 text-sm leading-relaxed ${
                    note.resolved
                      ? 'text-slate-400 dark:text-slate-500 line-through'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {note.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
