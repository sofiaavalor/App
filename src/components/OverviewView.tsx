import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Pin,
  Plus,
} from 'lucide-react';
import type { Assignment, ClassNote, Course, ReminderEvent } from '../types';
import {
  formatDateOnly,
  formatDeadlineCountdown,
  formatOffsetLabel,
  formatShortDateTime,
  getUpcomingScheduledReminders,
} from '../lib/time';

interface OverviewViewProps {
  courses: Course[];
  notes: ClassNote[];
  assignments: Assignment[];
  reminderEvents: ReminderEvent[];
  selectedCourseId: string | null;
  nowMs: number;
  onNavigate: (tab: 'overview' | 'notes' | 'assignments' | 'reminders') => void;
  onOpenNote: (noteId: string) => void;
  onNewNote: () => void;
  onNewAssignment: () => void;
  onToggleAssignmentStatus: (assignment: Assignment) => void;
  onEditAssignment: (assignment: Assignment) => void;
  onSnoozeAssignment: (assignmentId: string) => void;
}

export function OverviewView({
  courses,
  notes,
  assignments,
  reminderEvents,
  selectedCourseId,
  nowMs,
  onNavigate,
  onOpenNote,
  onNewNote,
  onNewAssignment,
  onToggleAssignmentStatus,
  onEditAssignment,
  onSnoozeAssignment,
}: OverviewViewProps) {
  const filteredNotes = selectedCourseId
    ? notes.filter((n) => n.courseId === selectedCourseId)
    : notes;
  const filteredAssignments = selectedCourseId
    ? assignments.filter((a) => a.courseId === selectedCourseId)
    : assignments;

  const activeAssignments = filteredAssignments
    .filter((a) => a.status !== 'submitted')
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

  const overdueCount = activeAssignments.filter(
    (a) => new Date(a.dueAt).getTime() < nowMs
  ).length;
  const due48hCount = activeAssignments.filter((a) => {
    const diff = new Date(a.dueAt).getTime() - nowMs;
    return diff >= 0 && diff <= 48 * 3600 * 1000;
  }).length;
  const totalEstHours = activeAssignments.reduce((acc, a) => acc + a.estimatedHours, 0);
  const pinnedNotesCount = filteredNotes.filter((n) => n.pinned).length;
  const unreadAlerts = reminderEvents.filter((e) => e.status === 'unread').length;

  const recentNotes = [...filteredNotes]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  const upcomingTriggers = getUpcomingScheduledReminders(filteredAssignments, nowMs).slice(0, 4);

  const getCourse = (courseId: string) => courses.find((c) => c.id === courseId);

  return (
    <div className="space-y-8">
      {/* KPI Row: 4 unboxed tabular columns separated by subtle 1px hairlines */}
      <section
        aria-label="Academic Summary"
        className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-200 bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Due within 48 hours</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight font-display tabular-nums text-slate-900">
            {due48hCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {overdueCount > 0 ? (
              <span className="text-red-700 font-medium">{overdueCount} overdue needing attention</span>
            ) : (
              'No overdue deadlines'
            )}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active assignments</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight font-display tabular-nums text-slate-900">
            {activeAssignments.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totalEstHours.toFixed(1)}h estimated workload
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Lecture notes</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight font-display tabular-nums text-slate-900">
            {filteredNotes.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {pinnedNotesCount} pinned for exam review
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Automated reminders</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight font-display tabular-nums text-slate-900">
            {upcomingTriggers.length > 0 ? upcomingTriggers.length : 0}
            <span className="text-base font-normal text-slate-400 ml-1">queued</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {unreadAlerts > 0 ? (
              <span className="text-amber-700 font-medium">{unreadAlerts} unread alert{unreadAlerts === 1 ? '' : 's'}</span>
            ) : (
              'All alerts reviewed'
            )}
          </p>
        </div>
      </section>

      {/* Main 2-column split: Deadline Radar + Recent Class Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Upcoming Deadlines */}
        <section className="lg:col-span-7 flex flex-col rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Deadline Radar
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sorted by urgency with live automated reminder countdowns
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onNewAssignment}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Deadline
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {activeAssignments.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-900">No active deadlines</p>
                <p className="mt-1 text-xs text-slate-500">
                  Add an assignment to start tracking due dates and automated reminders.
                </p>
                <button
                  type="button"
                  onClick={onNewAssignment}
                  className="mt-4 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create First Assignment
                </button>
              </div>
            ) : (
              activeAssignments.slice(0, 6).map((assignment) => {
                const course = getCourse(assignment.courseId);
                const countdown = formatDeadlineCountdown(assignment, nowMs);
                const statusTone =
                  countdown.urgency === 'overdue'
                    ? 'text-red-700'
                    : countdown.urgency === 'urgent'
                      ? 'text-amber-700'
                      : countdown.urgency === 'soon'
                        ? 'text-amber-700'
                        : 'text-slate-600';

                return (
                  <div
                    key={assignment.id}
                    className="flex items-start justify-between gap-4 px-6 py-3.5 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleAssignmentStatus(assignment)}
                        className="mt-0.5 text-slate-400 hover:text-emerald-700 transition-colors shrink-0"
                        aria-label={`Mark ${assignment.title} as submitted`}
                      >
                        <Circle className="h-4.5 w-4.5" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-medium text-slate-700">
                            {course?.code ?? 'Course'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{assignment.priority} priority</span>
                          {assignment.weightPercent !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{assignment.weightPercent}% grade</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditAssignment(assignment)}
                          className="mt-0.5 text-left text-sm font-medium text-slate-900 hover:text-blue-700 truncate block max-w-full"
                        >
                          {assignment.title}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-right">
                      <div>
                        <p className={`text-xs font-mono font-medium tabular-nums ${statusTone}`}>
                          {countdown.label}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                          {formatShortDateTime(assignment.dueAt)}
                        </p>
                      </div>
                      {(countdown.urgency === 'overdue' || countdown.urgency === 'urgent') && (
                        <button
                          type="button"
                          onClick={() => onSnoozeAssignment(assignment.id)}
                          title="Snooze reminder 1 hour"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                        >
                          <Clock className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Recent Lecture Notes */}
        <section className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Class Notes
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Jump back into lecture summaries and takeaways
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onNewNote}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                New Note
              </button>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                All notes
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {recentNotes.length === 0 ? (
              <div className="p-8 text-center">
                <BookOpen className="h-6 w-6 text-slate-400 mx-auto" />
                <p className="mt-2 text-sm font-medium text-slate-900">No class notes yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Capture structured lecture notes and link follow-up assignments.
                </p>
                <button
                  type="button"
                  onClick={onNewNote}
                  className="mt-4 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Write First Note
                </button>
              </div>
            ) : (
              recentNotes.map((note) => {
                const course = getCourse(note.courseId);
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onOpenNote(note.id)}
                    className="w-full text-left px-6 py-3.5 hover:bg-slate-50/80 transition-colors block"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="font-mono font-medium text-slate-700">
                          {course?.code ?? 'Course'}
                        </span>
                        {note.lectureNumber !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">Lecture {note.lectureNumber}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDateOnly(note.lectureDate)}</span>
                      </div>
                      {note.pinned && (
                        <Pin className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-label="Pinned note" />
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                      {note.title}
                    </p>
                    {note.summary && (
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {note.summary}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Next Scheduled Automated Reminders */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-slate-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Next Automated Reminder Triggers
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reminders')}
            className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
          >
            Configure rules
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {upcomingTriggers.length === 0 ? (
          <div className="px-6 py-5 text-xs text-slate-500 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            All scheduled lead-time reminders for active assignments have already fired or no active deadlines remain.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {upcomingTriggers.map((item) => {
              const course = getCourse(item.assignment.courseId);
              return (
                <div
                  key={`${item.assignment.id}-${item.offsetMinutes}`}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-medium text-slate-700 shrink-0">
                      {course?.code ?? 'Course'}
                    </span>
                    <span className="text-slate-900 font-medium truncate">
                      {item.assignment.title}
                    </span>
                    <span className="text-xs text-slate-500 shrink-0">
                      {formatOffsetLabel(item.offsetMinutes)}
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                    Triggers {formatShortDateTime(item.triggerAtIso)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
