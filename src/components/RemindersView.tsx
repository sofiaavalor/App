import { useState } from 'react';
import { Bell, BellOff, Check, Clock, Send } from 'lucide-react';
import type {
  Assignment,
  Course,
  ReminderEvent,
  ReminderSettings,
} from '../types';
import {
  formatOffsetLabel,
  formatShortDateTime,
  getUpcomingScheduledReminders,
  REMINDER_OFFSET_OPTIONS,
} from '../lib/time';

interface RemindersViewProps {
  courses: Course[];
  assignments: Assignment[];
  settings: ReminderSettings;
  events: ReminderEvent[];
  nowMs: number;
  onUpdateSettings: (patch: Partial<ReminderSettings>) => Promise<void>;
  onDismissEvent: (eventId: string) => void;
  onDismissAll: () => void;
  onSnoozeAssignment: (assignmentId: string, eventId?: string) => void;
  onOpenAssignment: (assignmentId: string) => void;
  onSendTestReminder: () => Promise<void>;
}

export function RemindersView({
  courses,
  assignments,
  settings,
  events,
  nowMs,
  onUpdateSettings,
  onDismissEvent,
  onDismissAll,
  onSnoozeAssignment,
  onOpenAssignment,
  onSendTestReminder,
}: RemindersViewProps) {
  const [testing, setTesting] = useState(false);

  const browserSupported = typeof window !== 'undefined' && 'Notification' in window;
  const permissionState = browserSupported ? Notification.permission : 'unsupported';

  const handleToggleBrowserNotifications = async () => {
    if (!browserSupported) return;
    if (!settings.browserNotificationsEnabled) {
      if (Notification.permission === 'default') {
        const result = await Notification.requestPermission();
        if (result === 'granted') {
          await onUpdateSettings({ browserNotificationsEnabled: true });
        }
        return;
      }
      if (Notification.permission === 'granted') {
        await onUpdateSettings({ browserNotificationsEnabled: true });
      }
    } else {
      await onUpdateSettings({ browserNotificationsEnabled: false });
    }
  };

  const toggleDefaultOffset = (mins: number) => {
    const next = settings.defaultOffsets.includes(mins)
      ? settings.defaultOffsets.filter((m) => m !== mins)
      : [...settings.defaultOffsets, mins].sort((a, b) => b - a);
    void onUpdateSettings({ defaultOffsets: next });
  };

  const upcomingSchedule = getUpcomingScheduledReminders(assignments, nowMs);
  const unreadEvents = events.filter((e) => e.status === 'unread');
  const getCourse = (cid: string) => courses.find((c) => c.id === cid);

  return (
    <div className="space-y-6">
      {/* Automation Rules Card */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Automated Reminder Rules
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Background checks evaluate upcoming deadlines continuously and trigger alerts before due dates.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={async () => {
                setTesting(true);
                try {
                  await onSendTestReminder();
                } finally {
                  setTesting(false);
                }
              }}
              disabled={testing}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              {testing ? 'Sending...' : 'Trigger Test Alert'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ enabled: !settings.enabled })}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                settings.enabled
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              {settings.enabled ? (
                <>
                  <Bell className="h-3.5 w-3.5" />
                  Automation Active
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5" />
                  Automation Paused
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Default Lead Times */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Default Lead-Time Schedule
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Applied automatically whenever you create a new assignment deadline.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {REMINDER_OFFSET_OPTIONS.map((opt) => {
                const active = settings.defaultOffsets.includes(opt.minutes);
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => toggleDefaultOffset(opt.minutes)}
                    className={`h-10 px-3 rounded-lg border text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-blue-700 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Delivery & Quiet Hours */}
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Overdue Deadline Escalation
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Trigger an urgent alert immediately if a deadline passes without submission.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ overdueAlertEnabled: !settings.overdueAlertEnabled })
                }
                className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  settings.overdueAlertEnabled
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {settings.overdueAlertEnabled ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Browser Desktop Notifications
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {permissionState === 'denied'
                    ? 'Blocked in browser settings. Enable notifications in site permissions.'
                    : permissionState === 'unsupported'
                      ? 'Browser notification API unavailable in this environment.'
                      : 'Dispatch native OS alerts in addition to in-app reminder banners.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!browserSupported || permissionState === 'denied'}
                onClick={handleToggleBrowserNotifications}
                className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  settings.browserNotificationsEnabled && permissionState === 'granted'
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {settings.browserNotificationsEnabled && permissionState === 'granted'
                  ? 'Enabled'
                  : 'Enable'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900">Quiet Hours</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Suppress non-overdue reminders during overnight study breaks.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={settings.quietHoursStart}
                  onChange={(e) => onUpdateSettings({ quietHoursStart: e.target.value })}
                  disabled={!settings.quietHoursEnabled}
                  aria-label="Quiet hours start"
                  className="h-8 rounded-md border border-slate-200 px-2 text-xs font-mono tabular-nums disabled:opacity-50"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="time"
                  value={settings.quietHoursEnd}
                  onChange={(e) => onUpdateSettings({ quietHoursEnd: e.target.value })}
                  disabled={!settings.quietHoursEnabled}
                  aria-label="Quiet hours end"
                  className="h-8 rounded-md border border-slate-200 px-2 text-xs font-mono tabular-nums disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ quietHoursEnabled: !settings.quietHoursEnabled })
                  }
                  className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    settings.quietHoursEnabled
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {settings.quietHoursEnabled ? 'Active' : 'Off'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Split: Upcoming Queue & Alert History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Scheduled Queue */}
        <section className="lg:col-span-6 flex flex-col rounded-xl border border-slate-200 bg-white">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Upcoming Reminder Queue
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {upcomingSchedule.length} scheduled trigger{upcomingSchedule.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 flex-1 max-h-[420px] overflow-y-auto">
            {upcomingSchedule.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No pending scheduled triggers. Add an upcoming assignment deadline to populate the queue.
              </div>
            ) : (
              upcomingSchedule.map((item) => {
                const course = getCourse(item.assignment.courseId);
                return (
                  <div
                    key={`${item.assignment.id}-${item.offsetMinutes}`}
                    className="flex items-center justify-between gap-4 px-6 py-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-700">
                          {course?.code ?? 'Course'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatOffsetLabel(item.offsetMinutes)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAssignment(item.assignment.id)}
                        className="mt-0.5 text-left text-sm font-medium text-slate-900 hover:text-blue-700 truncate block max-w-full"
                      >
                        {item.assignment.title}
                      </button>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                      {formatShortDateTime(item.triggerAtIso)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Triggered History */}
        <section className="lg:col-span-6 flex flex-col rounded-xl border border-slate-200 bg-white">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Triggered Alert History
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {unreadEvents.length} unread · {events.length} total recorded
              </p>
            </div>
            {unreadEvents.length > 0 && (
              <button
                type="button"
                onClick={onDismissAll}
                className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Dismiss All
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 flex-1 max-h-[420px] overflow-y-auto">
            {events.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No automated alerts have fired yet.
              </div>
            ) : (
              events.map((evt) => {
                const course = getCourse(evt.courseId);
                const isUnread = evt.status === 'unread';
                return (
                  <div
                    key={evt.id}
                    className={`flex items-start justify-between gap-4 px-6 py-3.5 ${
                      isUnread ? 'bg-amber-50/40' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-700">
                          {course?.code ?? 'Course'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            evt.offsetMinutes === -1
                              ? 'text-red-700 font-medium'
                              : 'text-amber-700 font-medium'
                          }
                        >
                          {formatOffsetLabel(evt.offsetMinutes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatShortDateTime(evt.triggeredAt)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenAssignment(evt.assignmentId)}
                        className="mt-0.5 text-left text-sm font-medium text-slate-900 hover:text-blue-700 truncate block max-w-full"
                      >
                        {evt.title}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isUnread ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onSnoozeAssignment(evt.assignmentId, evt.id)}
                            title="Snooze 1h"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          >
                            <Clock className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDismissEvent(evt.id)}
                            title="Mark read"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400 capitalize">
                          {evt.status}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
