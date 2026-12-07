import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  Assignment,
  AssignmentPriority,
  AssignmentStatus,
  ClassNote,
  Course,
} from '../types';
import {
  fromLocalDatetimeInput,
  REMINDER_OFFSET_OPTIONS,
  toLocalDatetimeInput,
} from '../lib/time';

interface AssignmentModalProps {
  open: boolean;
  courses: Course[];
  notes: ClassNote[];
  defaultOffsets: number[];
  initialAssignment?: Assignment | null;
  prefillCourseId?: string;
  prefillNoteId?: string | null;
  onClose: () => void;
  onSave: (
    payload: Omit<Assignment, 'id' | 'createdAt' | 'updatedAt' | 'snoozedUntil'>,
    existingId?: string
  ) => Promise<void>;
}

export function AssignmentModal({
  open,
  courses,
  notes,
  defaultOffsets,
  initialAssignment,
  prefillCourseId,
  prefillNoteId,
  onClose,
  onSave,
}: AssignmentModalProps) {
  const [courseId, setCourseId] = useState('');
  const [linkedNoteId, setLinkedNoteId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueLocal, setDueLocal] = useState('');
  const [status, setStatus] = useState<AssignmentStatus>('todo');
  const [priority, setPriority] = useState<AssignmentPriority>('medium');
  const [estimatedHours, setEstimatedHours] = useState('2');
  const [weightPercent, setWeightPercent] = useState('');
  const [reminderOffsets, setReminderOffsets] = useState<number[]>(defaultOffsets);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialAssignment) {
      setCourseId(initialAssignment.courseId);
      setLinkedNoteId(initialAssignment.linkedNoteId ?? '');
      setTitle(initialAssignment.title);
      setDescription(initialAssignment.description);
      setDueLocal(toLocalDatetimeInput(initialAssignment.dueAt));
      setStatus(initialAssignment.status);
      setPriority(initialAssignment.priority);
      setEstimatedHours(String(initialAssignment.estimatedHours));
      setWeightPercent(
        initialAssignment.weightPercent !== null ? String(initialAssignment.weightPercent) : ''
      );
      setReminderOffsets(initialAssignment.reminderOffsets);
    } else {
      const defaultCourse = prefillCourseId || courses[0]?.id || '';
      setCourseId(defaultCourse);
      setLinkedNoteId(prefillNoteId ?? '');
      setTitle('');
      setDescription('');
      const defaultDue = new Date(Date.now() + 48 * 3600 * 1000);
      defaultDue.setMinutes(0, 0, 0);
      setDueLocal(toLocalDatetimeInput(defaultDue.toISOString()));
      setStatus('todo');
      setPriority('medium');
      setEstimatedHours('2');
      setWeightPercent('10');
      setReminderOffsets([...defaultOffsets]);
    }
    setError('');
  }, [open, initialAssignment, prefillCourseId, prefillNoteId, courses, defaultOffsets]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const courseNotes = notes.filter((n) => !courseId || n.courseId === courseId);

  const toggleOffset = (mins: number) => {
    setReminderOffsets((prev) =>
      prev.includes(mins)
        ? prev.filter((x) => x !== mins)
        : [...prev, mins].sort((a, b) => b - a)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !courseId || !dueLocal) {
      setError('Please provide a title, course, and deadline date/time.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          courseId,
          linkedNoteId: linkedNoteId || null,
          title: title.trim(),
          description: description.trim(),
          dueAt: fromLocalDatetimeInput(dueLocal),
          status,
          priority,
          estimatedHours: Math.max(0.25, Number(estimatedHours) || 1),
          weightPercent: weightPercent.trim() ? Number(weightPercent) : null,
          reminderOffsets,
        },
        initialAssignment?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save assignment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assignment-modal-title"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <h2 id="assignment-modal-title" className="text-lg font-semibold text-slate-900">
            {initialAssignment ? 'Edit Assignment Deadline' : 'New Assignment Deadline'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="Close assignment dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Assignment Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Problem Set 4: Causal Inference"
              className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Course
              </label>
              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setLinkedNoteId('');
                }}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                required
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Deadline Date & Time
              </label>
              <input
                type="datetime-local"
                value={dueLocal}
                onChange={(e) => setDueLocal(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                <option value="todo">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="submitted">Submitted</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as AssignmentPriority)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Est. Hours
              </label>
              <input
                type="number"
                step="0.5"
                min="0.25"
                max="100"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Grade %
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="100"
                value={weightPercent}
                onChange={(e) => setWeightPercent(e.target.value)}
                placeholder="10"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Linked Lecture Note (optional)
            </label>
            <select
              value={linkedNoteId}
              onChange={(e) => setLinkedNoteId(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="">None</option>
              {courseNotes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.lectureNumber ? `Lecture ${n.lectureNumber}: ` : ''}
                  {n.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Submission Notes / Deliverables
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Required files, grading rubric details, or submission portal notes..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-800">
                Automated Reminder Triggers
              </span>
              <span className="text-xs text-slate-500">
                {reminderOffsets.length} active
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {REMINDER_OFFSET_OPTIONS.map((opt) => {
                const checked = reminderOffsets.includes(opt.minutes);
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => toggleOffset(opt.minutes)}
                    className={`h-9 px-3 rounded-lg border text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      checked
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

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {saving
                ? 'Saving...'
                : initialAssignment
                  ? 'Save Assignment'
                  : 'Create Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
