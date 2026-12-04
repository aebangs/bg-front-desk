import {
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Mail,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  AccessProfile,
  DeskTask,
  ReportKind,
  TaskPriority,
  TaskStatus,
} from '../types/frontdesk';
import { GoogleSignInButton } from './GoogleSignInButton';
import { TaskPriorityText, TaskStatusBadge } from './StatusText';

interface TasksViewProps {
  tasks: DeskTask[];
  activeProfile: AccessProfile;
  calendarConnected: boolean;
  calendarUserEmail?: string | null;
  calendarAuthLoading: boolean;
  initialSearchQuery?: string;
  onGoogleSignIn: () => void;
  onSyncTaskToCalendar: (task: DeskTask) => void;
  onOpenAddTask: () => void;
  onOpenReport: (kind: ReportKind) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onDeleteTask: (taskId: string) => void;
  onNavigateToMail: () => void;
}

type StatusFilter = 'All' | TaskStatus;

export function TasksView({
  tasks,
  activeProfile,
  calendarConnected,
  calendarUserEmail,
  calendarAuthLoading,
  initialSearchQuery = '',
  onGoogleSignIn,
  onSyncTaskToCalendar,
  onOpenAddTask,
  onOpenReport,
  onUpdateTaskStatus,
  onDeleteTask,
  onNavigateToMail,
}: TasksViewProps) {
  const { t, tStatus } = useI18n();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | TaskPriority>('All');
  const [query, setQuery] = useState(initialSearchQuery);

  useEffect(() => {
    if (initialSearchQuery) {
      setStatusFilter('All');
      setPriorityFilter('All');
      setQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  const canCreateOrSync =
    activeProfile.role === 'Admin Assistant' || activeProfile.role === 'Manager';
  const canDeleteTask =
    activeProfile.role === 'Admin Assistant' || activeProfile.role === 'Manager';

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (
        activeProfile.role === 'Department Lead' &&
        t.department !== activeProfile.department
      ) {
        return false;
      }
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
      );
    });
  }, [tasks, activeProfile, statusFilter, priorityFilter, query]);

  const counts = useMemo(() => {
    const scoped =
      activeProfile.role === 'Department Lead'
        ? tasks.filter((t) => t.department === activeProfile.department)
        : tasks;
    return {
      All: scoped.length,
      'To Do': scoped.filter((t) => t.status === 'To Do').length,
      'In Progress': scoped.filter((t) => t.status === 'In Progress').length,
      Completed: scoped.filter((t) => t.status === 'Completed').length,
    };
  }, [tasks, activeProfile]);

  const tabs: StatusFilter[] = ['All', 'To Do', 'In Progress', 'Completed'];

  return (
    <div className="space-y-5">
      {/* Admin Task Manager Header & Calendar Status */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('adminTaskManager')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('navDeliveries')} → {t('navTasks')}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {activeProfile.role === 'Admin Assistant' && (
            calendarConnected ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <CalendarCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Calendar &amp; Gmail ready{calendarUserEmail ? ` (${calendarUserEmail})` : ''}
              </span>
            ) : (
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                loading={calendarAuthLoading}
                label="Connect Google (Calendar & Gmail)"
              />
            )
          )}

          <button
            type="button"
            onClick={() => onOpenReport('tasks')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            {t('printTaskReport')}
          </button>

          {canCreateOrSync ? (
            <button
              type="button"
              onClick={onOpenAddTask}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {t('addTask')}
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {tStatus(activeProfile.role)}
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Filter tasks by status"
        >
          {tabs.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab === 'All' ? t('all') : tStatus(tab)}{' '}
                <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 ms-1">
                  {counts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 sm:w-56">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchTasksPlaceholder')}
              aria-label={t('searchTasksPlaceholder')}
              className="w-full ps-9 pe-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | TaskPriority)}
            aria-label="Filter by priority"
            className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="All">{t('all')}</option>
            <option value="High">{tStatus('High')}</option>
            <option value="Normal">{tStatus('Normal')}</option>
            <option value="Low">{tStatus('Low')}</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {visibleTasks.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{t('searchNoResults')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Action-required mail will automatically appear here, or you can add a new task.
            </p>
            {canCreateOrSync && (
              <button
                type="button"
                onClick={onOpenAddTask}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {t('addTask')}
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {visibleTasks.map((task) => (
              <div
                key={task.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <TaskStatusBadge status={task.status} />
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <TaskPriorityText priority={task.priority} />
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-400">{task.category}</span>
                    {task.autoSyncedFromMail && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={onNavigateToMail}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                        >
                          <Mail className="w-3 h-3" aria-hidden="true" />
                          Auto-synced from Mail
                        </button>
                      </>
                    )}
                  </div>

                  <h3
                    className={`text-sm font-semibold ${
                      task.status === 'Completed'
                        ? 'text-slate-400 dark:text-slate-500 line-through'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {task.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                    {task.description}
                  </p>

                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap pt-0.5">
                    <span>Dept: {task.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>Assignee: {task.assigneeName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Due {task.dueTime}</span>
                    {task.calendarSyncedAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Synced to Calendar ({task.calendarSyncedAt})
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {activeProfile.role === 'Admin Assistant' && !task.calendarSyncedAt && (
                    <button
                      type="button"
                      onClick={() => onSyncTaskToCalendar(task)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition-colors whitespace-nowrap"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Sync to Calendar
                    </button>
                  )}

                  {task.status === 'To Do' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTaskStatus(task.id, 'In Progress')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      Start
                    </button>
                  )}

                  {task.status !== 'Completed' ? (
                    <button
                      type="button"
                      onClick={() => onUpdateTaskStatus(task.id, 'Completed')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-md transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Complete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onUpdateTaskStatus(task.id, 'To Do')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      Reopen
                    </button>
                  )}

                  {canDeleteTask && (
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete task ${task.title}`}
                      className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
