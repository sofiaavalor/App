import type {
  Assignment,
  ClassNote,
  Course,
  ReminderEvent,
  ReminderSettings,
  WorkspaceData,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed with status ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getWorkspace: () => request<WorkspaceData>('/api/workspace'),
  resetWorkspace: () => request<WorkspaceData>('/api/workspace/reset', { method: 'POST' }),

  createCourse: (payload: Omit<Course, 'id' | 'createdAt'>) =>
    request<Course>('/api/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCourse: (id: string, payload: Partial<Course>) =>
    request<Course>(`/api/courses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCourse: (id: string) =>
    request<{ deleted: string }>(`/api/courses/${id}`, { method: 'DELETE' }),

  createNote: (payload: Omit<ClassNote, 'id' | 'createdAt' | 'updatedAt'>) =>
    request<ClassNote>('/api/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateNote: (id: string, payload: Partial<ClassNote>) =>
    request<ClassNote>(`/api/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteNote: (id: string) =>
    request<{ deleted: string }>(`/api/notes/${id}`, { method: 'DELETE' }),

  createAssignment: (payload: Omit<Assignment, 'id' | 'createdAt' | 'updatedAt' | 'snoozedUntil'>) =>
    request<Assignment>('/api/assignments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAssignment: (id: string, payload: Partial<Assignment>) =>
    request<Assignment>(`/api/assignments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAssignment: (id: string) =>
    request<{ deleted: string }>(`/api/assignments/${id}`, { method: 'DELETE' }),

  updateReminderSettings: (payload: Partial<ReminderSettings>) =>
    request<ReminderSettings>('/api/reminders/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createReminderEvent: (payload: Omit<ReminderEvent, 'id'> & { id?: string }) =>
    request<ReminderEvent>('/api/reminders/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateReminderEvent: (id: string, status: ReminderEvent['status']) =>
    request<ReminderEvent>(`/api/reminders/events/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  dismissAllReminders: () =>
    request<{ ok: boolean }>('/api/reminders/events/dismiss-all', {
      method: 'POST',
    }),
};
