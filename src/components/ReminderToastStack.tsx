import { BellRing, Check, Clock, X } from 'lucide-react';
import type { Assignment, Course, ReminderEvent } from '../types';
import { formatDeadlineCountdown, formatOffsetLabel } from '../lib/time';

interface ReminderToastStackProps {
  events: ReminderEvent[];
  assignments: Assignment[];
  courses: Course[];
  nowMs: number;
  onDismiss: (eventId: string) => void;
  onSnooze: (assignmentId: string, eventId: string) => void;
  onMarkSubmitted: (assignmentId: string, eventId: string) => void;
  onOpenAssignment: (assignmentId: string) => void;
}

export function ReminderToastStack({
  events,
  assignments,
  courses,
  nowMs,
  onDismiss,
  onSnooze,
  onMarkSubmitted,
  onOpenAssignment,
}: ReminderToastStackProps) {
  const unread = events.filter((e) => e.status === 'unread').slice(0, 3);
  if (unread.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {unread.map((evt) => {
        const assignment = assignments.find((a) => a.id === evt.assignmentId);
        const course = courses.find((c) => c.id === evt.courseId);
        const countdown = assignment ? formatDeadlineCountdown(assignment, nowMs) : null;
        const isOverdue = evt.offsetMinutes === -1 || countdown?.urgency === 'overdue';

        return (
          <div
            key={evt.id}
            className="pointer-events-auto rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    isOverdue
                      ? 'bg-red-50 text-red-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <BellRing className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700">
                      {course?.code ?? 'Course'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={isOverdue ? 'text-red-700 font-medium' : 'text-amber-700 font-medium'}>
                      {formatOffsetLabel(evt.offsetMinutes)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAssignment(evt.assignmentId)}
                    className="mt-0.5 block text-left text-sm font-semibold text-slate-900 hover:text-blue-700 truncate max-w-full"
                  >
                    {evt.title}
                  </button>
                  {countdown && (
                    <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-600">
                      {countdown.label}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(evt.id)}
                className="h-7 w-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
                aria-label="Dismiss reminder"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onMarkSubmitted(evt.assignmentId, evt.id)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" />
                Mark Submitted
              </button>
              <button
                type="button"
                onClick={() => onSnooze(evt.assignmentId, evt.id)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Clock className="h-3.5 w-3.5" />
                Snooze 1h
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
