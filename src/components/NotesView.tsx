import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  CalendarPlus,
  Code,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Assignment, ClassNote, Course } from '../types';
import { formatDateOnly, formatDeadlineCountdown } from '../lib/time';
import { MarkdownRenderer } from './MarkdownRenderer';

interface NotesViewProps {
  courses: Course[];
  notes: ClassNote[];
  assignments: Assignment[];
  selectedCourseId: string | null;
  activeNoteId: string | null;
  nowMs: number;
  onSelectNote: (noteId: string | null) => void;
  onCreateNote: (courseId: string) => Promise<ClassNote | void>;
  onUpdateNote: (id: string, payload: Partial<ClassNote>) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onCreateLinkedAssignment: (courseId: string, noteId: string) => void;
  onEditAssignment: (assignment: Assignment) => void;
}

export function NotesView({
  courses,
  notes,
  assignments,
  selectedCourseId,
  activeNoteId,
  nowMs,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateLinkedAssignment,
  onEditAssignment,
}: NotesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pinned'>('all');
  const [editorMode, setEditorMode] = useState<'read' | 'edit'>('read');

  // Draft state for active note
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [lectureNumber, setLectureNumber] = useState('');
  const [lectureDate, setLectureDate] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [topicsInput, setTopicsInput] = useState('');
  const [keyTakeaways, setKeyTakeaways] = useState<string[]>([]);
  const [newTakeaway, setNewTakeaway] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const loadedNoteIdRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((n) => (selectedCourseId ? n.courseId === selectedCourseId : true))
      .filter((n) => (filterMode === 'pinned' ? n.pinned : true))
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.topics.some((t) => t.toLowerCase().includes(q)) ||
          n.keyTakeaways.some((k) => k.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.lectureDate.localeCompare(a.lectureDate);
      });
  }, [notes, selectedCourseId, filterMode, searchQuery]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) ?? filteredNotes[0] ?? null,
    [notes, activeNoteId, filteredNotes]
  );

  // Sync draft state when activeNote changes
  useEffect(() => {
    if (!activeNote) {
      loadedNoteIdRef.current = null;
      dirtyRef.current = false;
      return;
    }
    if (loadedNoteIdRef.current !== activeNote.id) {
      loadedNoteIdRef.current = activeNote.id;
      dirtyRef.current = false;
      setTitle(activeNote.title);
      setCourseId(activeNote.courseId);
      setLectureNumber(activeNote.lectureNumber !== null ? String(activeNote.lectureNumber) : '');
      setLectureDate(activeNote.lectureDate);
      setSummary(activeNote.summary);
      setContent(activeNote.content);
      setTopicsInput(activeNote.topics.join(', '));
      setKeyTakeaways(activeNote.keyTakeaways);
      setSaveState('idle');
    }
  }, [activeNote]);

  const persistDraft = async (noteId: string) => {
    if (!title.trim()) return;
    setSaveState('saving');
    const topics = topicsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await onUpdateNote(noteId, {
      courseId,
      title: title.trim(),
      lectureNumber: lectureNumber.trim() ? Number(lectureNumber) : null,
      lectureDate,
      summary: summary.trim(),
      content,
      topics,
      keyTakeaways,
    });
    dirtyRef.current = false;
    setSaveState('saved');
  };

  // Debounced autosave when editing
  useEffect(() => {
    if (!activeNote || !dirtyRef.current) return;
    const timer = window.setTimeout(() => {
      void persistDraft(activeNote.id);
    }, 800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, courseId, lectureNumber, lectureDate, summary, content, topicsInput, keyTakeaways]);

  const markDirty = () => {
    dirtyRef.current = true;
    setSaveState('idle');
  };

  const insertFormat = (prefix: string, suffix = '', placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const updated = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(updated);
    markDirty();
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + prefix.length + selected.length + suffix.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleAddTakeaway = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTakeaway.trim();
    if (!text) return;
    setKeyTakeaways((prev) => [...prev, text]);
    setNewTakeaway('');
    markDirty();
  };

  const handleRemoveTakeaway = (idx: number) => {
    setKeyTakeaways((prev) => prev.filter((_, i) => i !== idx));
    markDirty();
  };

  const handleCreateNewNote = async () => {
    const targetCourseId = selectedCourseId || courses[0]?.id;
    if (!targetCourseId) return;
    const created = await onCreateNote(targetCourseId);
    if (created) {
      onSelectNote(created.id);
      setEditorMode('edit');
    }
  };

  const linkedAssignments = activeNote
    ? assignments.filter((a) => a.linkedNoteId === activeNote.id)
    : [];

  const getCourse = (cid: string) => courses.find((c) => c.id === cid);
  const activeCourse = activeNote ? getCourse(activeNote.courseId) : undefined;

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col lg:flex-row min-h-[680px]">
      {/* Left List Pane */}
      <aside className="w-full lg:w-[340px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col bg-slate-50/40">
        <div className="p-4 border-b border-slate-200 space-y-3 bg-white">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Notes ({notes.filter((n) => (selectedCourseId ? n.courseId === selectedCourseId : true)).length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('pinned')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === 'pinned'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pinned
              </button>
            </div>
            <button
              type="button"
              onClick={handleCreateNewNote}
              disabled={courses.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New Note
            </button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lectures, topics, terms..."
              className="w-full h-9 rounded-lg border border-slate-200 bg-white pl-8.5 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70 max-h-[340px] lg:max-h-none">
          {filteredNotes.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-slate-900">No matching notes</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your search or create a new lecture note.
              </p>
            </div>
          ) : (
            filteredNotes.map((note) => {
              const c = getCourse(note.courseId);
              const isSelected = activeNote?.id === note.id;
              const linkedCount = assignments.filter((a) => a.linkedNoteId === note.id).length;

              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onSelectNote(note.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors block ${
                    isSelected
                      ? 'bg-white border-r-2 border-r-blue-700'
                      : 'hover:bg-white/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="font-mono font-medium text-slate-700">
                        {c?.code ?? 'Course'}
                      </span>
                      {note.lectureNumber !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Lec {note.lectureNumber}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateOnly(note.lectureDate)}</span>
                    </div>
                    {note.pinned && (
                      <Pin className="h-3 w-3 text-blue-700 shrink-0" aria-label="Pinned" />
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                    {note.title}
                  </p>
                  {note.summary && (
                    <p className="mt-0.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {note.summary}
                    </p>
                  )}
                  {linkedCount > 0 && (
                    <p className="mt-1.5 text-[11px] font-medium text-blue-700 tabular-nums">
                      {linkedCount} linked assignment{linkedCount === 1 ? '' : 's'}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Workspace Pane */}
      <div className="flex-1 min-w-0 flex flex-col bg-white">
        {!activeNote ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <h3 className="text-lg font-semibold text-slate-900">
              Select or create a class note
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md">
              Organize lecture notes by course, highlight key takeaways, and link assignments with automated deadline reminders.
            </p>
            <button
              type="button"
              onClick={handleCreateNewNote}
              disabled={courses.length === 0}
              className="mt-5 inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Create Lecture Note
            </button>
          </div>
        ) : (
          <>
            {/* Note Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-b border-slate-200 bg-white">
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditorMode('read')}
                    className={`h-7 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      editorMode === 'read'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Read
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('edit')}
                    className={`h-7 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      editorMode === 'edit'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Edit
                  </button>
                </div>

                {saveState === 'saving' && (
                  <span className="text-xs text-slate-500">Saving...</span>
                )}
                {saveState === 'saved' && (
                  <span className="text-xs text-emerald-700">Saved</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onCreateLinkedAssignment(activeNote.courseId, activeNote.id)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <CalendarPlus className="h-3.5 w-3.5 text-blue-700" />
                  Add Linked Assignment
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateNote(activeNote.id, { pinned: !activeNote.pinned })}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeNote.pinned
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                  {activeNote.pinned ? 'Pinned' : 'Pin'}
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteNote(activeNote.id)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors"
                  aria-label="Delete note"
                  title="Delete note"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">
              {editorMode === 'read' ? (
                <article className="space-y-6 max-w-3xl">
                  <header className="space-y-2 pb-5 border-b border-slate-200">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-800">
                        {activeCourse?.code ?? 'Course'}
                      </span>
                      {activeCourse?.title && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeCourse.title}</span>
                        </>
                      )}
                      {activeNote.lectureNumber !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Lecture {activeNote.lectureNumber}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateOnly(activeNote.lectureDate)}</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                      {activeNote.title}
                    </h1>

                    {activeNote.summary && (
                      <p className="text-base text-slate-600 leading-relaxed pt-1">
                        {activeNote.summary}
                      </p>
                    )}

                    {activeNote.topics.length > 0 && (
                      <p className="text-xs text-slate-500 pt-1">
                        Topics: {activeNote.topics.join(' · ')}
                      </p>
                    )}
                  </header>

                  <MarkdownRenderer content={activeNote.content} />

                  {activeNote.keyTakeaways.length > 0 && (
                    <section className="pt-5 border-t border-slate-200">
                      <h3 className="text-sm font-semibold text-slate-900 mb-3">
                        Key Takeaways for Review
                      </h3>
                      <ol className="space-y-2 text-sm text-slate-700 list-decimal ml-5">
                        {activeNote.keyTakeaways.map((item, idx) => (
                          <li key={idx} className="pl-1 leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}
                </article>
              ) : (
                <div className="space-y-5 max-w-3xl">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Course
                      </label>
                      <select
                        value={courseId}
                        onChange={(e) => {
                          setCourseId(e.target.value);
                          markDirty();
                        }}
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                      >
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Lecture #
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={lectureNumber}
                        onChange={(e) => {
                          setLectureNumber(e.target.value);
                          markDirty();
                        }}
                        placeholder="14"
                        className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Lecture Date
                      </label>
                      <input
                        type="date"
                        value={lectureDate}
                        onChange={(e) => {
                          setLectureDate(e.target.value);
                          markDirty();
                        }}
                        className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Lecture Title
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        markDirty();
                      }}
                      className="w-full h-11 rounded-lg border border-slate-300 px-3 text-lg font-display font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      1-Line Summary
                    </label>
                    <input
                      type="text"
                      value={summary}
                      onChange={(e) => {
                        setSummary(e.target.value);
                        markDirty();
                      }}
                      placeholder="Concise thesis or primary concept covered in this lecture..."
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-medium text-slate-600">
                        Lecture Notes (Markdown supported)
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => insertFormat('\n## ', '', 'Section Heading')}
                          className="h-7 px-2 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Heading 2"
                        >
                          <Heading2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertFormat('\n### ', '', 'Subsection')}
                          className="h-7 px-2 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Heading 3"
                        >
                          <Heading3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertFormat('\n- ', '', 'Bullet point')}
                          className="h-7 px-2 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Bullet list"
                        >
                          <List className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertFormat('\n1. ', '', 'Step item')}
                          className="h-7 px-2 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Numbered list"
                        >
                          <ListOrdered className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertFormat('**', '**', 'important term')}
                          className="h-7 px-2 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Bold"
                        >
                          <Bold className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertFormat('`', '`', 'code')}
                          className="h-7 px-2 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Inline code"
                        >
                          <Code className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      ref={textareaRef}
                      rows={12}
                      value={content}
                      onChange={(e) => {
                        setContent(e.target.value);
                        markDirty();
                      }}
                      placeholder="Capture lecture explanations, definitions, formulas, and reading notes..."
                      className="w-full rounded-lg border border-slate-300 p-3.5 text-sm leading-relaxed text-slate-900 font-sans focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Topics (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={topicsInput}
                      onChange={(e) => {
                        setTopicsInput(e.target.value);
                        markDirty();
                      }}
                      placeholder="Consensus, Raft, Fault Tolerance"
                      className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-200">
                    <span className="block text-xs font-medium text-slate-700 mb-2">
                      Key Takeaways
                    </span>
                    <ul className="space-y-1.5 mb-2.5">
                      {keyTakeaways.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
                        >
                          <span>{item}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTakeaway(idx)}
                            className="text-xs text-slate-500 hover:text-red-700 shrink-0"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                    <form onSubmit={handleAddTakeaway} className="flex gap-2">
                      <input
                        type="text"
                        value={newTakeaway}
                        onChange={(e) => setNewTakeaway(e.target.value)}
                        placeholder="Add a key concept to remember..."
                        className="flex-1 h-9 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        Add Takeaway
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* Linked Assignments Footer */}
              <section className="max-w-3xl pt-5 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Assignments Linked to This Lecture
                  </h3>
                  <button
                    type="button"
                    onClick={() => onCreateLinkedAssignment(activeNote.courseId, activeNote.id)}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    + Link assignment
                  </button>
                </div>

                {linkedAssignments.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No assignments linked to this lecture yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {linkedAssignments.map((a) => {
                      const cd = formatDeadlineCountdown(a, nowMs);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => onEditAssignment(a)}
                          className="w-full text-left flex items-center justify-between gap-4 px-4 py-2.5 hover:bg-slate-50 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {a.title}
                            </p>
                            <p className="text-xs text-slate-500 capitalize">
                              {a.status.replace('_', ' ')} · {a.priority} priority
                            </p>
                          </div>
                          <span
                            className={`text-xs font-mono tabular-nums shrink-0 ${
                              cd.urgency === 'overdue'
                                ? 'text-red-700 font-medium'
                                : cd.urgency === 'completed'
                                  ? 'text-emerald-700'
                                  : 'text-amber-700 font-medium'
                            }`}
                          >
                            {cd.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
