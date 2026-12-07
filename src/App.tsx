import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  LayoutGrid,
  Menu,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import type {
  Assignment,
  ClassNote,
  Course,
  ReminderEvent,
  ReminderSettings,
  WorkspaceData,
} from './types';
import { api } from './lib/api';
import { formatOffsetLabel, isWithinQuietHours } from './lib/time';
import { OverviewView } from './components/OverviewView';
import { NotesView } from './components/NotesView';
import { AssignmentsView } from './components/AssignmentsView';
import { RemindersView } from './components/RemindersView';
import { CourseModal } from './components/CourseModal';
import { AssignmentModal } from './components/AssignmentModal';
import { ReminderToastStack } from './components/ReminderToastStack';

type WorkspaceTab = 'overview' | 'notes' | 'assignments' | 'reminders';

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Modals
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [prefillNoteId, setPrefillNoteId] = useState<string | null>(null);
  const [prefillCourseId, setPrefillCourseId] = useState<string | undefined>(undefined);

  // Live clock for countdowns & automated reminder evaluation
  const [nowMs, setNowMs] = useState(() => Date.now());
  const triggeredKeysRef = useRef<Set<string>>(new Set());

  const fetchWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.getWorkspace();
      setWorkspace(data);
      for (const evt of data.reminderEvents) {
        triggeredKeysRef.current.add(
          `${evt.assignmentId}:${evt.offsetMinutes}:${evt.scheduledFor}`
        );
      }
      if (data.notes.length > 0) {
        setActiveNoteId((prev) => prev ?? data.notes[0].id);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load academic workspace.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchWorkspace();
  }, [fetchWorkspace]);

  // Update clock every 15 seconds for live countdowns & automated reminder evaluation
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Automated Reminder Engine
  useEffect(() => {
    if (!workspace) return;
    const { reminderSettings, assignments, courses } = workspace;
    if (!reminderSettings.enabled) return;

    const nowDate = new Date(nowMs);
    const inQuietHours = isWithinQuietHours(reminderSettings, nowDate);

    const dispatchNotification = (title: string, body: string) => {
      if (
        reminderSettings.browserNotificationsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, { body });
        } catch {
          // Ignore browser notification errors in restricted iframes
        }
      }
    };

    const evaluate = async () => {
      const newlyTriggered: ReminderEvent[] = [];

      for (const a of assignments) {
        if (a.status === 'submitted') continue;
        if (a.snoozedUntil && new Date(a.snoozedUntil).getTime() > nowMs) continue;

        const dueMs = new Date(a.dueAt).getTime();
        if (Number.isNaN(dueMs)) continue;
        const course = courses.find((c) => c.id === a.courseId);
        const courseLabel = course?.code ?? 'Course';

        // 1. Check overdue escalation
        if (dueMs < nowMs && reminderSettings.overdueAlertEnabled) {
          const scheduledFor = a.dueAt;
          const key = `${a.id}:-1:${scheduledFor}`;
          if (!triggeredKeysRef.current.has(key)) {
            triggeredKeysRef.current.add(key);
            try {
              const created = await api.createReminderEvent({
                assignmentId: a.id,
                courseId: a.courseId,
                title: a.title,
                offsetMinutes: -1,
                scheduledFor,
                triggeredAt: new Date(nowMs).toISOString(),
                status: 'unread',
                channel: reminderSettings.browserNotificationsEnabled ? 'browser' : 'in_app',
              });
              newlyTriggered.push(created);
              dispatchNotification(
                `${courseLabel} — Assignment Overdue`,
                `${a.title} passed its deadline.`
              );
            } catch {
              triggeredKeysRef.current.delete(key);
            }
          }
          continue;
        }

        if (inQuietHours) continue;

        // 2. Check upcoming lead-time offsets that have crossed into their trigger window
        const sortedOffsets = [...a.reminderOffsets].sort((x, y) => x - y); // smallest offset first
        for (const offset of sortedOffsets) {
          const triggerMs = dueMs - offset * 60000;
          // Trigger if we are past triggerMs, before dueMs, and within 12 hours of trigger time
          if (triggerMs <= nowMs && nowMs < dueMs && nowMs - triggerMs <= 12 * 3600 * 1000) {
            const scheduledFor = new Date(triggerMs).toISOString();
            const key = `${a.id}:${offset}:${scheduledFor}`;
            if (!triggeredKeysRef.current.has(key)) {
              triggeredKeysRef.current.add(key);
              try {
                const created = await api.createReminderEvent({
                  assignmentId: a.id,
                  courseId: a.courseId,
                  title: a.title,
                  offsetMinutes: offset,
                  scheduledFor,
                  triggeredAt: new Date(nowMs).toISOString(),
                  status: 'unread',
                  channel: reminderSettings.browserNotificationsEnabled ? 'browser' : 'in_app',
                });
                newlyTriggered.push(created);
                dispatchNotification(
                  `${courseLabel} — ${formatOffsetLabel(offset)}`,
                  `${a.title} is due soon.`
                );
              } catch {
                triggeredKeysRef.current.delete(key);
              }
            }
            // Trigger only the most specific/immediate crossed offset per pass
            break;
          }
        }
      }

      if (newlyTriggered.length > 0) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const existingIds = new Set(prev.reminderEvents.map((e) => e.id));
          const uniqueNew = newlyTriggered.filter((e) => !existingIds.has(e.id));
          if (uniqueNew.length === 0) return prev;
          return {
            ...prev,
            reminderEvents: [...uniqueNew, ...prev.reminderEvents],
          };
        });
      }
    };

    void evaluate();
  }, [workspace, nowMs]);

  // Course CRUD handlers
  const handleSaveCourse = async (
    payload: Omit<Course, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      const updated = await api.updateCourse(existingId, payload);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              courses: prev.courses.map((c) => (c.id === existingId ? updated : c)),
            }
          : prev
      );
    } else {
      const created = await api.createCourse(payload);
      setWorkspace((prev) =>
        prev ? { ...prev, courses: [...prev.courses, created] } : prev
      );
    }
  };

  const handleDeleteCourse = async (id: string) => {
    await api.deleteCourse(id);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            courses: prev.courses.filter((c) => c.id !== id),
            notes: prev.notes.filter((n) => n.courseId !== id),
            assignments: prev.assignments.filter((a) => a.courseId !== id),
            reminderEvents: prev.reminderEvents.filter((e) => e.courseId !== id),
          }
        : prev
    );
    if (selectedCourseId === id) setSelectedCourseId(null);
  };

  // Notes CRUD handlers
  const handleCreateNote = async (courseId: string): Promise<ClassNote | void> => {
    const courseNotes = workspace?.notes.filter((n) => n.courseId === courseId) ?? [];
    const maxLec = courseNotes.reduce(
      (max, n) => (n.lectureNumber && n.lectureNumber > max ? n.lectureNumber : max),
      0
    );
    const created = await api.createNote({
      courseId,
      title: `Untitled Lecture ${maxLec + 1}`,
      lectureNumber: maxLec + 1,
      lectureDate: new Date().toISOString().slice(0, 10),
      summary: '',
      content: '## Key Concepts\n\n- ',
      keyTakeaways: [],
      topics: [],
      pinned: false,
    });
    setWorkspace((prev) =>
      prev ? { ...prev, notes: [created, ...prev.notes] } : prev
    );
    setActiveNoteId(created.id);
    return created;
  };

  const handleUpdateNote = async (id: string, payload: Partial<ClassNote>) => {
    const updated = await api.updateNote(id, payload);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) => (n.id === id ? updated : n)),
          }
        : prev
    );
  };

  const handleDeleteNote = async (id: string) => {
    await api.deleteNote(id);
    setWorkspace((prev) => {
      if (!prev) return prev;
      const remaining = prev.notes.filter((n) => n.id !== id);
      if (activeNoteId === id) {
        setActiveNoteId(remaining[0]?.id ?? null);
      }
      return {
        ...prev,
        notes: remaining,
        assignments: prev.assignments.map((a) =>
          a.linkedNoteId === id ? { ...a, linkedNoteId: null } : a
        ),
      };
    });
  };

  // Assignment CRUD handlers
  const handleSaveAssignment = async (
    payload: Omit<Assignment, 'id' | 'createdAt' | 'updatedAt' | 'snoozedUntil'>,
    existingId?: string
  ) => {
    if (existingId) {
      const updated = await api.updateAssignment(existingId, payload);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              assignments: prev.assignments.map((a) =>
                a.id === existingId ? updated : a
              ),
            }
          : prev
      );
    } else {
      const created = await api.createAssignment(payload);
      setWorkspace((prev) =>
        prev ? { ...prev, assignments: [...prev.assignments, created] } : prev
      );
    }
  };

  const handleToggleAssignmentStatus = async (assignment: Assignment) => {
    const nextStatus = assignment.status === 'submitted' ? 'todo' : 'submitted';
    const updated = await api.updateAssignment(assignment.id, { status: nextStatus });
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            assignments: prev.assignments.map((a) =>
              a.id === assignment.id ? updated : a
            ),
          }
        : prev
    );
  };

  const handleDeleteAssignment = async (id: string) => {
    await api.deleteAssignment(id);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            assignments: prev.assignments.filter((a) => a.id !== id),
            reminderEvents: prev.reminderEvents.filter((e) => e.assignmentId !== id),
          }
        : prev
    );
  };

  const handleSnoozeAssignment = async (assignmentId: string, eventId?: string) => {
    const snoozedUntil = new Date(Date.now() + 3600 * 1000).toISOString();
    const updated = await api.updateAssignment(assignmentId, { snoozedUntil });
    if (eventId) {
      await api.updateReminderEvent(eventId, 'snoozed');
    }
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            assignments: prev.assignments.map((a) =>
              a.id === assignmentId ? updated : a
            ),
            reminderEvents: eventId
              ? prev.reminderEvents.map((e) =>
                  e.id === eventId ? { ...e, status: 'snoozed' } : e
                )
              : prev.reminderEvents,
          }
        : prev
    );
  };

  // Reminder handlers
  const handleUpdateReminderSettings = async (patch: Partial<ReminderSettings>) => {
    const updated = await api.updateReminderSettings(patch);
    setWorkspace((prev) =>
      prev ? { ...prev, reminderSettings: updated } : prev
    );
  };

  const handleDismissReminderEvent = async (eventId: string) => {
    await api.updateReminderEvent(eventId, 'dismissed');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            reminderEvents: prev.reminderEvents.map((e) =>
              e.id === eventId ? { ...e, status: 'dismissed' } : e
            ),
          }
        : prev
    );
  };

  const handleDismissAllReminders = async () => {
    await api.dismissAllReminders();
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            reminderEvents: prev.reminderEvents.map((e) =>
              e.status === 'unread' ? { ...e, status: 'dismissed' } : e
            ),
          }
        : prev
    );
  };

  const handleMarkSubmittedFromToast = async (assignmentId: string, eventId: string) => {
    const updated = await api.updateAssignment(assignmentId, { status: 'submitted' });
    await api.updateReminderEvent(eventId, 'dismissed');
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            assignments: prev.assignments.map((a) =>
              a.id === assignmentId ? updated : a
            ),
            reminderEvents: prev.reminderEvents.map((e) =>
              e.id === eventId ? { ...e, status: 'dismissed' } : e
            ),
          }
        : prev
    );
  };

  const handleSendTestReminder = async () => {
    if (!workspace) return;
    const sample =
      workspace.assignments.find((a) => a.status !== 'submitted') ??
      workspace.assignments[0];
    if (!sample) return;
    const nowIso = new Date().toISOString();
    const evt = await api.createReminderEvent({
      id: `evt_test_${Date.now().toString(36)}`,
      assignmentId: sample.id,
      courseId: sample.courseId,
      title: sample.title,
      offsetMinutes: 120,
      scheduledFor: nowIso,
      triggeredAt: nowIso,
      status: 'unread',
      channel: 'in_app',
    });
    setWorkspace((prev) =>
      prev ? { ...prev, reminderEvents: [evt, ...prev.reminderEvents] } : prev
    );
    if (
      workspace.reminderSettings.browserNotificationsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification('Noteward Test Reminder', {
        body: `Reminder check active for: ${sample.title}`,
      });
    }
  };

  const openNoteInWorkspace = (noteId: string) => {
    setActiveNoteId(noteId);
    setActiveTab('notes');
    setMobileNavOpen(false);
  };

  const openNewAssignmentModal = (courseId?: string, noteId?: string | null) => {
    setEditingAssignment(null);
    setPrefillCourseId(courseId ?? selectedCourseId ?? undefined);
    setPrefillNoteId(noteId ?? null);
    setAssignmentModalOpen(true);
  };

  const openEditAssignmentById = (assignmentId: string) => {
    const found = workspace?.assignments.find((a) => a.id === assignmentId);
    if (!found) return;
    setEditingAssignment(found);
    setPrefillCourseId(undefined);
    setPrefillNoteId(null);
    setAssignmentModalOpen(true);
  };

  const unreadReminderCount =
    workspace?.reminderEvents.filter((e) => e.status === 'unread').length ?? 0;

  const selectedCourse = workspace?.courses.find((c) => c.id === selectedCourseId) ?? null;

  const tabTitles: Record<WorkspaceTab, string> = {
    overview: 'Overview',
    notes: 'Class Notes',
    assignments: 'Assignments & Deadlines',
    reminders: 'Automated Reminders',
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Zone */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <a
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('overview');
            setMobileNavOpen(false);
          }}
          className="text-xl font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Noteward
        </a>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Workspace Nav */}
      <nav aria-label="Workspace Views" className="px-3 py-4 space-y-1">
        {(
          [
            { id: 'overview', label: 'Overview', icon: LayoutGrid },
            { id: 'notes', label: 'Class Notes', icon: BookOpen },
            { id: 'assignments', label: 'Assignments', icon: CalendarClock },
            { id: 'reminders', label: 'Reminders', icon: Bell },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between h-10 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </span>
              {id === 'reminders' && unreadReminderCount > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    isActive ? 'text-amber-300' : 'text-amber-700 font-semibold'
                  }`}
                >
                  {unreadReminderCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Course Filter Directory */}
      <div className="px-3 pt-4 pb-6 border-t border-slate-200 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between px-3 mb-2">
          <span className="text-xs font-medium text-slate-500">Courses</span>
          <button
            type="button"
            onClick={() => {
              setEditingCourse(null);
              setCourseModalOpen(true);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCourseId(null);
              setMobileNavOpen(false);
            }}
            className={`w-full text-left h-9 px-3 rounded-lg text-sm transition-colors flex items-center justify-between ${
              selectedCourseId === null
                ? 'bg-slate-100 font-medium text-slate-900'
                : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
            }`}
          >
            <span>All Courses</span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {workspace?.courses.length ?? 0}
            </span>
          </button>

          {workspace?.courses.map((course) => {
            const isSelected = selectedCourseId === course.id;
            return (
              <div
                key={course.id}
                className={`group flex items-center justify-between rounded-lg transition-colors ${
                  isSelected
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setMobileNavOpen(false);
                  }}
                  className="flex-1 min-w-0 text-left px-3 py-2 flex items-center gap-2.5"
                >
                  <span
                    className="h-2.5 w-1 rounded-full shrink-0"
                    style={{ backgroundColor: course.accentHex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-medium text-slate-800 truncate">
                      {course.code}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {course.title}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCourse(course);
                    setCourseModalOpen(true);
                  }}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 h-7 w-7 mr-1 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-800 transition-opacity shrink-0"
                  aria-label={`Edit ${course.code}`}
                >
                  <Pencil className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 border-r border-slate-200 bg-white sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[85vw] bg-white h-full border-r border-slate-200 z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 bg-white flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="font-display font-semibold text-base text-slate-900 whitespace-nowrap">
                {tabTitles[activeTab]}
              </span>
              {selectedCourse && (
                <>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <span className="font-mono text-xs font-medium text-slate-600 truncate">
                    {selectedCourse.code} · {selectedCourse.title}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={async () => {
                if (!workspace || workspace.courses.length === 0) return;
                const cid = selectedCourseId || workspace.courses[0].id;
                const created = await handleCreateNote(cid);
                if (created) {
                  setActiveTab('notes');
                }
              }}
              disabled={!workspace || workspace.courses.length === 0}
              className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New Note
            </button>
            <button
              type="button"
              onClick={() => openNewAssignmentModal()}
              disabled={!workspace || workspace.courses.length === 0}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Assignment
            </button>
          </div>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1320px] w-full mx-auto">
          {loading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />
                <div className="lg:col-span-5 h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />
              </div>
            </div>
          ) : loadError || !workspace ? (
            <div className="rounded-xl border border-red-200 bg-white p-8 text-center max-w-md mx-auto mt-12">
              <h2 className="text-base font-semibold text-slate-900">
                Unable to load workspace
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">{loadError}</p>
              <button
                type="button"
                onClick={() => void fetchWorkspace()}
                className="mt-4 h-10 px-4 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  courses={workspace.courses}
                  notes={workspace.notes}
                  assignments={workspace.assignments}
                  reminderEvents={workspace.reminderEvents}
                  selectedCourseId={selectedCourseId}
                  nowMs={nowMs}
                  onNavigate={setActiveTab}
                  onOpenNote={openNoteInWorkspace}
                  onNewNote={async () => {
                    const cid = selectedCourseId || workspace.courses[0]?.id;
                    if (!cid) return;
                    const created = await handleCreateNote(cid);
                    if (created) setActiveTab('notes');
                  }}
                  onNewAssignment={() => openNewAssignmentModal()}
                  onToggleAssignmentStatus={handleToggleAssignmentStatus}
                  onEditAssignment={(a) => {
                    setEditingAssignment(a);
                    setAssignmentModalOpen(true);
                  }}
                  onSnoozeAssignment={(id) => void handleSnoozeAssignment(id)}
                />
              )}

              {activeTab === 'notes' && (
                <NotesView
                  courses={workspace.courses}
                  notes={workspace.notes}
                  assignments={workspace.assignments}
                  selectedCourseId={selectedCourseId}
                  activeNoteId={activeNoteId}
                  nowMs={nowMs}
                  onSelectNote={setActiveNoteId}
                  onCreateNote={handleCreateNote}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                  onCreateLinkedAssignment={(cid, nid) => openNewAssignmentModal(cid, nid)}
                  onEditAssignment={(a) => {
                    setEditingAssignment(a);
                    setAssignmentModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'assignments' && (
                <AssignmentsView
                  courses={workspace.courses}
                  notes={workspace.notes}
                  assignments={workspace.assignments}
                  selectedCourseId={selectedCourseId}
                  nowMs={nowMs}
                  onNewAssignment={() => openNewAssignmentModal()}
                  onEditAssignment={(a) => {
                    setEditingAssignment(a);
                    setAssignmentModalOpen(true);
                  }}
                  onToggleStatus={handleToggleAssignmentStatus}
                  onSnoozeAssignment={(id) => void handleSnoozeAssignment(id)}
                  onDeleteAssignment={handleDeleteAssignment}
                  onOpenNote={openNoteInWorkspace}
                />
              )}

              {activeTab === 'reminders' && (
                <RemindersView
                  courses={workspace.courses}
                  assignments={workspace.assignments}
                  settings={workspace.reminderSettings}
                  events={workspace.reminderEvents}
                  nowMs={nowMs}
                  onUpdateSettings={handleUpdateReminderSettings}
                  onDismissEvent={(id) => void handleDismissReminderEvent(id)}
                  onDismissAll={() => void handleDismissAllReminders()}
                  onSnoozeAssignment={(aid, eid) => void handleSnoozeAssignment(aid, eid)}
                  onOpenAssignment={openEditAssignmentById}
                  onSendTestReminder={handleSendTestReminder}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Live Reminder Toasts */}
      <CourseModal
        open={courseModalOpen}
        initialCourse={editingCourse}
        onClose={() => {
          setCourseModalOpen(false);
          setEditingCourse(null);
        }}
        onSave={handleSaveCourse}
        onDelete={handleDeleteCourse}
      />

      {workspace && (
        <AssignmentModal
          open={assignmentModalOpen}
          courses={workspace.courses}
          notes={workspace.notes}
          defaultOffsets={workspace.reminderSettings.defaultOffsets}
          initialAssignment={editingAssignment}
          prefillCourseId={prefillCourseId}
          prefillNoteId={prefillNoteId}
          onClose={() => {
            setAssignmentModalOpen(false);
            setEditingAssignment(null);
            setPrefillCourseId(undefined);
            setPrefillNoteId(null);
          }}
          onSave={handleSaveAssignment}
        />
      )}

      {workspace && (
        <ReminderToastStack
          events={workspace.reminderEvents}
          assignments={workspace.assignments}
          courses={workspace.courses}
          nowMs={nowMs}
          onDismiss={(id) => void handleDismissReminderEvent(id)}
          onSnooze={(aid, eid) => void handleSnoozeAssignment(aid, eid)}
          onMarkSubmitted={(aid, eid) => void handleMarkSubmittedFromToast(aid, eid)}
          onOpenAssignment={openEditAssignmentById}
        />
      )}
    </div>
  );
}
