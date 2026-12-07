export type AssignmentStatus = 'todo' | 'in_progress' | 'submitted';
export type AssignmentPriority = 'low' | 'medium' | 'high';

export interface Course {
  id: string;
  code: string;
  title: string;
  instructor: string;
  schedule: string;
  location: string;
  term: string;
  accentHex: string;
  createdAt: string;
}

export interface ClassNote {
  id: string;
  courseId: string;
  title: string;
  lectureNumber: number | null;
  lectureDate: string; // YYYY-MM-DD
  summary: string;
  content: string;
  keyTakeaways: string[];
  topics: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Assignment {
  id: string;
  courseId: string;
  linkedNoteId: string | null;
  title: string;
  description: string;
  dueAt: string; // ISO string
  status: AssignmentStatus;
  priority: AssignmentPriority;
  estimatedHours: number;
  weightPercent: number | null;
  reminderOffsets: number[]; // minutes before dueAt
  snoozedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderSettings {
  enabled: boolean;
  defaultOffsets: number[]; // minutes before deadline
  overdueAlertEnabled: boolean;
  browserNotificationsEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:MM
  quietHoursEnd: string; // HH:MM
  digestHour: string; // HH:MM
}

export interface ReminderEvent {
  id: string;
  assignmentId: string;
  courseId: string;
  title: string;
  offsetMinutes: number; // -1 means overdue escalation
  scheduledFor: string;
  triggeredAt: string;
  status: 'unread' | 'dismissed' | 'snoozed';
  channel: 'in_app' | 'browser';
}

export interface WorkspaceData {
  courses: Course[];
  notes: ClassNote[];
  assignments: Assignment[];
  reminderSettings: ReminderSettings;
  reminderEvents: ReminderEvent[];
}
