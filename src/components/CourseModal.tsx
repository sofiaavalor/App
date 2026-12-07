import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Course } from '../types';

const COURSE_COLORS = [
  { label: 'Cobalt', hex: '#1D4ED8' },
  { label: 'Teal', hex: '#0F766E' },
  { label: 'Amber', hex: '#B45309' },
  { label: 'Indigo', hex: '#4338CA' },
  { label: 'Slate', hex: '#334155' },
  { label: 'Crimson', hex: '#B91C1C' },
];

interface CourseModalProps {
  open: boolean;
  initialCourse?: Course | null;
  onClose: () => void;
  onSave: (payload: Omit<Course, 'id' | 'createdAt'>, existingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function CourseModal({
  open,
  initialCourse,
  onClose,
  onSave,
  onDelete,
}: CourseModalProps) {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [instructor, setInstructor] = useState('');
  const [schedule, setSchedule] = useState('');
  const [location, setLocation] = useState('');
  const [term, setTerm] = useState('Fall 2026');
  const [accentHex, setAccentHex] = useState('#1D4ED8');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialCourse) {
      setCode(initialCourse.code);
      setTitle(initialCourse.title);
      setInstructor(initialCourse.instructor);
      setSchedule(initialCourse.schedule);
      setLocation(initialCourse.location);
      setTerm(initialCourse.term);
      setAccentHex(initialCourse.accentHex);
    } else {
      setCode('');
      setTitle('');
      setInstructor('');
      setSchedule('');
      setLocation('');
      setTerm('Fall 2026');
      setAccentHex('#1D4ED8');
    }
    setError('');
  }, [open, initialCourse]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) {
      setError('Please enter both a course code and a course title.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          code: code.trim(),
          title: title.trim(),
          instructor: instructor.trim(),
          schedule: schedule.trim(),
          location: location.trim(),
          term: term.trim() || 'Fall 2026',
          accentHex,
        },
        initialCourse?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save course.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="course-modal-title" className="text-lg font-semibold text-slate-900">
            {initialCourse ? 'Edit Course' : 'Add Course'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-2 focus-visible:outline-blue-700"
            aria-label="Close course dialog"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Course Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS 301"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Course Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Distributed Systems & Consensus"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Instructor
              </label>
              <input
                type="text"
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                placeholder="Prof. Elena Vance"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Term
              </label>
              <input
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Fall 2026"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Meeting Schedule
              </label>
              <input
                type="text"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="Mon / Wed · 10:30 – 11:50"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Room / Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Gates Hall 204"
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">
              Course Marker Color
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {COURSE_COLORS.map((c) => {
                const selected = accentHex === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setAccentHex(c.hex)}
                    className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? 'border-slate-900 bg-slate-100 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: c.hex }}
                      aria-hidden="true"
                    />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            {initialCourse && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onDelete(initialCourse.id);
                    onClose();
                  } finally {
                    setSaving(false);
                  }
                }}
                disabled={saving}
                className="h-10 px-4 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
              >
                Delete Course
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2.5">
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
                {saving ? 'Saving...' : initialCourse ? 'Save Changes' : 'Create Course'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
