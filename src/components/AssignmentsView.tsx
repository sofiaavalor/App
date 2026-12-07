import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  FileText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Assignment, ClassNote, Course } from '../types';
import {
  formatDeadlineCountdown,
  formatOffsetShort,
  formatShortDateTime,
} from '../lib/time';

type DeadlineFilter = 'all' | 'active' | 'due_soon' | 'overdue' | 'submitted';

interface AssignmentsViewProps {
  courses: Course[];
  notes: ClassNote[];
  assignments: Assignment[];
  selectedCourseId: string | null;
  nowMs: number;
  onNewAssignment: () => void;
  onEditAssignment: (assignment: Assignment) => void;
  onToggleStatus: (assignment: Assignment) => void;
  onSnoozeAssignment: (assignmentId: string) => void;
  onDeleteAssignment: (id: string) => void;
  onOpenNote: (noteId: string) => void;
}

export function AssignmentsView({
  courses,
  notes,
  assignments,
  selectedCourseId,
  nowMs,
  onNewAssignment,
  onEditAssignment,
  onToggleStatus,
  onSnoozeAssignment,
  onDeleteAssignment,
  onOpenNote,
}: AssignmentsViewProps) {
  const [filter, setFilter] = useState<DeadlineFilter>('active');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const scoped = useMemo(() => {
    return assignments.filter((a) => (selectedCourseId ? a.courseId === selectedCourseId : true));
  }, [assignments, selectedCourseId]);

  const counts = useMemo(() => {
    let active = 0;
    let dueSoon = 0;
    let overdue = 0;
    let submitted = 0;

    for (const a of scoped) {
      if (a.status === 'submitted') {
        submitted += 1;
        continue;
      }
      active += 1;
      const diff = new Date(a.dueAt).getTime() - nowMs;
      if (diff < 0) overdue += 1;
      else if (diff <= 48 * 3600 * 1000) dueSoon += 1;
    }
    return { all: scoped.length, active, dueSoon, overdue, submitted };
  }, [scoped, nowMs]);

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scoped
      .filter((a) => {
        if (filter === 'active') return a.status !== 'submitted';
        if (filter === 'submitted') return a.status === 'submitted';
        if (filter === 'overdue') {
          return a.status !== 'submitted' && new Date(a.dueAt).getTime() < nowMs;
        }
        if (filter === 'due_soon') {
          const diff = new Date(a.dueAt).getTime() - nowMs;
          return a.status !== 'submitted' && diff >= 0 && diff <= 48 * 3600 * 1000;
        }
        return true;
      })
      .filter((a) => (priorityFilter === 'all' ? true : a.priority === priorityFilter))
      .filter((a) => {
        if (!q) return true;
        const c = courses.find((x) => x.id === a.courseId);
        return (
          a.title.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          (c?.code.toLowerCase().includes(q) ?? false) ||
          (c?.title.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.status === 'submitted' && b.status !== 'submitted') return 1;
        if (a.status !== 'submitted' && b.status === 'submitted') return -1;
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
      });
  }, [scoped, filter, priorityFilter, searchQuery, courses, nowMs]);

  const getCourse = (cid: string) => courses.find((c) => c.id === cid);
  const getNote = (nid: string | null) => (nid ? notes.find((n) => n.id === nid) : undefined);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/70">
          {(
            [
              ['active', `Active (${counts.active})`],
              ['due_soon', `Due 48h (${counts.dueSoon})`],
              ['overdue', `Overdue (${counts.overdue})`],
              ['submitted', `Submitted (${counts.submitted})`],
              ['all', `All (${counts.all})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter assignments..."
              className="h-10 w-52 rounded-lg border border-slate-200 bg-white pl-8.5 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'all' | 'high' | 'medium' | 'low')
            }
            aria-label="Filter by priority"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-700 focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <button
            type="button"
            onClick={onNewAssignment}
            disabled={courses.length === 0}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Assignment
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No assignments match this filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your filter criteria or log a new assignment deadline with automated reminders.
            </p>
            <button
              type="button"
              onClick={onNewAssignment}
              className="mt-4 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Assignment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-2 w-10">Done</th>
                  <th className="py-3 px-3">Assignment & Course</th>
                  <th className="py-3 px-3">Deadline & Status</th>
                  <th className="py-3 px-3">Automated Reminders</th>
                  <th className="py-3 px-3 text-right">Effort / Grade</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rows.map((assignment) => {
                  const course = getCourse(assignment.courseId);
                  const linkedNote = getNote(assignment.linkedNoteId);
                  const countdown = formatDeadlineCountdown(assignment, nowMs);
                  const isDone = assignment.status === 'submitted';

                  const urgencyTextClass =
                    countdown.urgency === 'overdue'
                      ? 'text-red-700 font-medium'
                      : countdown.urgency === 'urgent' || countdown.urgency === 'soon'
                        ? 'text-amber-700 font-medium'
                        : countdown.urgency === 'completed'
                          ? 'text-emerald-700 font-medium'
                          : 'text-slate-700';

                  const sortedOffsets = [...assignment.reminderOffsets].sort((a, b) => b - a);

                  return (
                    <tr
                      key={assignment.id}
                      className="hover:bg-slate-50/70 transition-colors align-top"
                    >
                      <td className="py-3.5 pl-5 pr-2">
                        <button
                          type="button"
                          onClick={() => onToggleStatus(assignment)}
                          className={`mt-0.5 transition-colors ${
                            isDone
                              ? 'text-emerald-700 hover:text-emerald-800'
                              : 'text-slate-400 hover:text-blue-700'
                          }`}
                          aria-label={isDone ? 'Reopen assignment' : 'Mark as submitted'}
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-4.5 w-4.5" />
                          ) : (
                            <Circle className="h-4.5 w-4.5" />
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-3 min-w-[260px]">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <span className="font-mono font-medium text-slate-700">
                            {course?.code ?? 'Course'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{assignment.priority} priority</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {assignment.status === 'in_progress'
                              ? 'In progress'
                              : assignment.status === 'submitted'
                                ? 'Submitted'
                                : 'Not started'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditAssignment(assignment)}
                          className={`mt-0.5 text-left font-medium hover:text-blue-700 block ${
                            isDone ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {assignment.title}
                        </button>
                        {linkedNote && (
                          <button
                            type="button"
                            onClick={() => onOpenNote(linkedNote.id)}
                            className="mt-1 inline-flex items-center gap-1 text-xs text-blue-700 hover:text-blue-800"
                          >
                            <FileText className="h-3 w-3 shrink-0" />
                            <span className="truncate max-w-[260px]">
                              Note: {linkedNote.title}
                            </span>
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <p className={`text-xs font-mono tabular-nums ${urgencyTextClass}`}>
                          {countdown.label}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                          {formatShortDateTime(assignment.dueAt)}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 min-w-[160px]">
                        {isDone ? (
                          <span className="text-xs text-slate-400">Paused (submitted)</span>
                        ) : sortedOffsets.length === 0 ? (
                          <span className="text-xs text-slate-400">No reminders set</span>
                        ) : (
                          <div className="text-xs font-mono tabular-nums text-slate-600">
                            {sortedOffsets.map((o) => formatOffsetShort(o)).join(' · ')}
                          </div>
                        )}
                        {assignment.snoozedUntil &&
                          new Date(assignment.snoozedUntil).getTime() > nowMs && (
                            <p className="text-[11px] text-amber-700 mt-0.5 font-mono tabular-nums">
                              Snoozed until {formatShortDateTime(assignment.snoozedUntil)}
                            </p>
                          )}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                        <div>{assignment.estimatedHours.toFixed(1)}h</div>
                        <div className="text-slate-400 mt-0.5">
                          {assignment.weightPercent !== null ? `${assignment.weightPercent}% wt` : '—'}
                        </div>
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => onSnoozeAssignment(assignment.id)}
                              title="Snooze reminders 1 hour"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                              aria-label="Snooze reminders 1 hour"
                            >
                              <Clock className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditAssignment(assignment)}
                            title="Edit assignment"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            aria-label="Edit assignment"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAssignment(assignment.id)}
                            title="Delete assignment"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors"
                            aria-label="Delete assignment"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
