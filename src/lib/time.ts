import type { Assignment, ReminderSettings } from '../types';

export interface CountdownInfo {
  label: string;
  shortLabel: string;
  urgency: 'overdue' | 'urgent' | 'soon' | 'nominal' | 'completed';
  diffMs: number;
}

export const REMINDER_OFFSET_OPTIONS: { minutes: number; label: string; shortLabel: string }[] = [
  { minutes: 10080, label: '7 days before', shortLabel: '7d' },
  { minutes: 2880, label: '2 days before', shortLabel: '2d' },
  { minutes: 1440, label: '24 hours before', shortLabel: '24h' },
  { minutes: 120, label: '2 hours before', shortLabel: '2h' },
  { minutes: 30, label: '30 minutes before', shortLabel: '30m' },
  { minutes: 10, label: '10 minutes before', shortLabel: '10m' },
];

export function formatOffsetLabel(minutes: number): string {
  if (minutes === -1) return 'Overdue escalation';
  if (minutes === 0) return 'At deadline';
  const preset = REMINDER_OFFSET_OPTIONS.find((o) => o.minutes === minutes);
  if (preset) return preset.label;
  if (minutes >= 1440) {
    const days = Math.round(minutes / 1440);
    return `${days} day${days === 1 ? '' : 's'} before`;
  }
  if (minutes >= 60) {
    const hrs = Math.round(minutes / 60);
    return `${hrs} hour${hrs === 1 ? '' : 's'} before`;
  }
  return `${minutes} min before`;
}

export function formatOffsetShort(minutes: number): string {
  if (minutes === -1) return 'Overdue';
  const preset = REMINDER_OFFSET_OPTIONS.find((o) => o.minutes === minutes);
  if (preset) return preset.shortLabel;
  if (minutes >= 1440) return `${Math.round(minutes / 1440)}d`;
  if (minutes >= 60) return `${Math.round(minutes / 60)}h`;
  return `${minutes}m`;
}

export function formatDeadlineCountdown(assignment: Assignment, nowMs: number): CountdownInfo {
  if (assignment.status === 'submitted') {
    return {
      label: 'Submitted',
      shortLabel: 'Done',
      urgency: 'completed',
      diffMs: 0,
    };
  }
  const dueMs = new Date(assignment.dueAt).getTime();
  const diffMs = dueMs - nowMs;

  if (diffMs < 0) {
    const absMin = Math.floor(Math.abs(diffMs) / 60000);
    const hrs = Math.floor(absMin / 60);
    const mins = absMin % 60;
    const days = Math.floor(hrs / 24);
    let label = '';
    if (days >= 1) {
      label = `Overdue by ${days}d ${hrs % 24}h`;
    } else if (hrs >= 1) {
      label = `Overdue by ${hrs}h ${mins}m`;
    } else {
      label = `Overdue by ${Math.max(1, absMin)}m`;
    }
    return {
      label,
      shortLabel: days >= 1 ? `-${days}d` : `-${Math.max(1, hrs)}h`,
      urgency: 'overdue',
      diffMs,
    };
  }

  const totalMins = Math.floor(diffMs / 60000);
  const totalHours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;

  let label = '';
  let shortLabel = '';
  if (days >= 2) {
    label = `Due in ${days}d ${remHours}h`;
    shortLabel = `${days}d ${remHours}h`;
  } else if (totalHours >= 1) {
    label = `Due in ${totalHours}h ${remMins}m`;
    shortLabel = `${totalHours}h ${remMins}m`;
  } else {
    label = `Due in ${Math.max(1, totalMins)}m`;
    shortLabel = `${Math.max(1, totalMins)}m`;
  }

  const urgency =
    totalHours < 6 ? 'urgent' : totalHours < 48 ? 'soon' : 'nominal';

  return { label, shortLabel, urgency, diffMs };
}

export function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatDateOnly(isoOrYmd: string): string {
  const normalized = isoOrYmd.length === 10 ? `${isoOrYmd}T12:00:00` : isoOrYmd;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return isoOrYmd;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalDatetimeInput(val: string): string {
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return new Date().toISOString();
  return d.toISOString();
}

export function isWithinQuietHours(settings: ReminderSettings, now: Date): boolean {
  if (!settings.quietHoursEnabled) return false;
  const [sh, sm] = settings.quietHoursStart.split(':').map(Number);
  const [eh, em] = settings.quietHoursEnd.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return false;

  const curMins = now.getHours() * 60 + now.getMinutes();
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  if (startMins <= endMins) {
    return curMins >= startMins && curMins < endMins;
  }
  // Spans midnight (e.g., 23:00 to 07:00)
  return curMins >= startMins || curMins < endMins;
}

export interface ScheduledReminder {
  assignment: Assignment;
  offsetMinutes: number;
  triggerAtMs: number;
  triggerAtIso: string;
}

export function getUpcomingScheduledReminders(
  assignments: Assignment[],
  nowMs: number
): ScheduledReminder[] {
  const list: ScheduledReminder[] = [];
  for (const a of assignments) {
    if (a.status === 'submitted') continue;
    const dueMs = new Date(a.dueAt).getTime();
    if (Number.isNaN(dueMs)) continue;

    for (const offset of a.reminderOffsets) {
      const triggerAtMs = dueMs - offset * 60000;
      if (triggerAtMs > nowMs) {
        list.push({
          assignment: a,
          offsetMinutes: offset,
          triggerAtMs,
          triggerAtIso: new Date(triggerAtMs).toISOString(),
        });
      }
    }
  }
  return list.sort((x, y) => x.triggerAtMs - y.triggerAtMs);
}
