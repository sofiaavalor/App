import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  Assignment,
  ClassNote,
  Course,
  ReminderEvent,
  ReminderSettings,
  WorkspaceData,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'noteward-db.json');

function createInitialWorkspace(): WorkspaceData {
  const now = Date.now();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();
  const daysAgoDate = (d: number) => {
    const dt = new Date(now - d * 86400 * 1000);
    return dt.toISOString().slice(0, 10);
  };
  const created = new Date(now - 14 * 86400 * 1000).toISOString();

  const courses: Course[] = [
    {
      id: 'crs_cs301',
      code: 'CS 301',
      title: 'Distributed Systems & Consensus',
      instructor: 'Prof. Elena Vance',
      schedule: 'Mon / Wed · 10:30 – 11:50',
      location: 'Gates Hall 204',
      term: 'Fall 2026',
      accentHex: '#1D4ED8',
      createdAt: created,
    },
    {
      id: 'crs_econ214',
      code: 'ECON 214',
      title: 'Econometrics & Causal Inference',
      instructor: 'Dr. Marcus Chen',
      schedule: 'Tue / Thu · 13:30 – 14:50',
      location: 'Sterling Wing 112',
      term: 'Fall 2026',
      accentHex: '#0F766E',
      createdAt: created,
    },
    {
      id: 'crs_bio205',
      code: 'BIO 205',
      title: 'Molecular Cell Physiology',
      instructor: 'Prof. Nadia Okafor',
      schedule: 'Mon / Wed / Fri · 09:00 – 09:50',
      location: 'Bioscience Lab 3B',
      term: 'Fall 2026',
      accentHex: '#B45309',
      createdAt: created,
    },
    {
      id: 'crs_hist180',
      code: 'HIST 180',
      title: 'History of Scientific Thought',
      instructor: 'Prof. Arthur Pendelton',
      schedule: 'Tue / Thu · 15:30 – 16:50',
      location: 'Old Main 308',
      term: 'Fall 2026',
      accentHex: '#4338CA',
      createdAt: created,
    },
  ];

  const notes: ClassNote[] = [
    {
      id: 'note_raft_14',
      courseId: 'crs_cs301',
      title: 'Raft Leader Election & Split-Vote Prevention',
      lectureNumber: 14,
      lectureDate: daysAgoDate(1),
      summary: 'How randomized election timeouts and term monotonic counters guarantee safety under network partitions.',
      content: `## Core Safety Invariant
Every server stores a monotonically increasing \`currentTerm\` on stable storage before responding to RPCs. If a candidate or leader discovers its term is out of date, it immediately reverts to follower state.

### Election Timeout Calibration
- Broadcast time << election timeout << MTBF
- Typical timeout window: **150ms – 300ms** chosen uniformly at random
- Heartbeat interval should be at least 3x shorter than minimum election timeout to prevent spurious elections

### Log Matching Property
1. If two entries in different logs have the same index and term, they store the same command.
2. If two entries in different logs have the same index and term, the logs are identical in all preceding entries.

### Exam & Lab Notes
Remember to persist \`votedFor\` atomically alongside \`currentTerm\` before sending RequestVoteReply. Without disk flush on \`votedFor\`, a crashed node could vote twice in the same term and violate Election Safety.`,
      keyTakeaways: [
        'At most one leader can be elected in a given term (Election Safety).',
        'Candidates only win if their log is at least as up-to-date as any majority quorum.',
        'Persist currentTerm and votedFor before answering RPCs.',
      ],
      topics: ['Consensus', 'Raft', 'Fault Tolerance'],
      pinned: true,
      createdAt: new Date(now - 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 3600 * 1000 * 4).toISOString(),
    },
    {
      id: 'note_iv_11',
      courseId: 'crs_econ214',
      title: 'Instrumental Variables & Weak Instrument Diagnostics',
      lectureNumber: 11,
      lectureDate: daysAgoDate(2),
      summary: 'Two-stage least squares estimation, exclusion restriction assumptions, and first-stage F-statistic thresholds.',
      content: `## Identifying Causal Effects with IV
When treatment $D_i$ is correlated with unobserved confounders $u_i$, OLS yields biased estimates. A valid instrument $Z_i$ must satisfy:

1. **Relevance**: $\\text{Cov}(Z_i, D_i) \\neq 0$ (testable via first-stage regression)
2. **Exclusion Restriction**: $Z_i$ affects outcome $Y_i$ *only* through $D_i$ (untestable; requires institutional argument)
3. **Independence**: $Z_i$ is as good as randomly assigned conditional on covariates

### Weak Instruments Warning
- Rule of thumb: First-stage F-statistic should exceed **10** (Stock & Yogo) or **104.7** for strict tF inference (Lee et al.).
- When instruments are weak, 2SLS is biased toward OLS in finite samples and standard errors understate uncertainty.

### Stata / R Checklist for Problem Set 4
- Always report reduced-form and first-stage coefficients separately before showing 2SLS table.
- Cluster standard errors at the policy assignment level (state or district).`,
      keyTakeaways: [
        'Exclusion restriction cannot be proven with data alone—justify via mechanism.',
        'Report first-stage F-stat and reduced form alongside 2SLS estimates.',
        'LATE captures the causal effect specifically for compliers.',
      ],
      topics: ['2SLS', 'Causal Inference', 'Diagnostics'],
      pinned: true,
      createdAt: new Date(now - 2 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 2 * 86400 * 1000).toISOString(),
    },
    {
      id: 'note_bio_09',
      courseId: 'crs_bio205',
      title: 'ATP Synthase Rotary Catalysis & Proton Motive Force',
      lectureNumber: 9,
      lectureDate: daysAgoDate(3),
      summary: 'Chemiosmotic coupling across the inner mitochondrial membrane and conformational states of the F1 catalytic head.',
      content: `## Chemiosmotic Gradient Components
The electrochemical proton motive force ($\\Delta p$) combines both:
- Chemical pH gradient ($\\Delta \\text{pH}$, matrix alkaline ~pH 7.8 vs intermembrane space ~pH 7.0)
- Electrical membrane potential ($\\Delta \\Psi$, ~150–180 mV negative inside)

### F0F1 Mechanical Cycle
- **F0 ring (c-ring)**: Proton translocation drives rotation of the c-subunit ring and central $\\gamma$-stalk.
- **F1 catalytic beta subunits**: Cycle through three asymmetric conformations (**Open**, **Loose**, **Tight**) per 120-degree rotation.
- Energy from proton flow is primarily used to *release* tightly bound ATP from the Tight state, rather than to synthesize the phosphodiester bond itself.

### Wet Lab Prep
Check calibration curves for the mitochondrial oxygen-electrode assay before Thursday's lab report submission.`,
      keyTakeaways: [
        'Proton gradient energy drives product release from the Tight beta conformation.',
        '10–12 protons yield ~3 ATP molecules per full 360° rotation in mammalian mitochondria.',
      ],
      topics: ['Bioenergetics', 'Mitochondria', 'Enzyme Kinetics'],
      pinned: false,
      createdAt: new Date(now - 3 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 3 * 86400 * 1000).toISOString(),
    },
    {
      id: 'note_hist_08',
      courseId: 'crs_hist180',
      title: 'Kepler, Tycho Brahe & Empirical Planetary Tables',
      lectureNumber: 8,
      lectureDate: daysAgoDate(5),
      summary: 'How Brahe’s Uraniborg observational precision forced Kepler to abandon circular epicycles for elliptical orbits.',
      content: `## The 8 Arcminute Discrepancy
Tycho Brahe’s naked-eye quadrant measurements at Uraniborg achieved an unprecedented accuracy of ~1–2 arcminutes. When Kepler fitted Copernican circular models to Mars, an **8-arcminute residual** remained.

### Key Turning Point
Instead of dismissing the discrepancy as observational noise, Kepler trusted Brahe’s data and reformulated planetary kinematics in *Astronomia Nova* (1609):
- **First Law**: Orbits are ellipses with the Sun at one focus.
- **Second Law**: Radius vector sweeps equal areas in equal times (physicalizing astronomy via solar force).

### Seminar Essay Prompt
Contrast Osiander's instrumentalist preface to *De Revolutionibus* with Kepler's realist demand for physical causes (*physica coelestis*).`,
      keyTakeaways: [
        '8 arcminutes of Martian orbital error broke 2,000 years of circular dogma.',
        'Kepler shifted astronomy from geometric saving-of-appearances to physical dynamics.',
      ],
      topics: ['Scientific Revolution', 'Historiography', 'Astronomy'],
      pinned: false,
      createdAt: new Date(now - 5 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 5 * 86400 * 1000).toISOString(),
    },
  ];

  const assignments: Assignment[] = [
    {
      id: 'asg_raft_lab',
      courseId: 'crs_cs301',
      linkedNoteId: 'note_raft_14',
      title: 'Lab 3: Raft Leader Election & Persistence Tests',
      description: 'Implement RequestVote RPCs, randomized election timeouts, and crash-recovery disk state in Go.',
      dueAt: hoursFromNow(1.75), // ~1h 45m from now -> triggers 2h reminder automatically!
      status: 'in_progress',
      priority: 'high',
      estimatedHours: 6,
      weightPercent: 15,
      reminderOffsets: [2880, 1440, 120, 30],
      snoozedUntil: null,
      createdAt: new Date(now - 6 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 3600 * 1000 * 2).toISOString(),
    },
    {
      id: 'asg_econ_ps4',
      courseId: 'crs_econ214',
      linkedNoteId: 'note_iv_11',
      title: 'Problem Set 4: 2SLS Wage & Schooling Estimation',
      description: 'Estimate quarter-of-birth IV specifications, compute first-stage F-statistics, and interpret LATE.',
      dueAt: hoursFromNow(22), // within 24h window
      status: 'todo',
      priority: 'high',
      estimatedHours: 4,
      weightPercent: 10,
      reminderOffsets: [2880, 1440, 120, 30],
      snoozedUntil: null,
      createdAt: new Date(now - 5 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 86400 * 1000).toISOString(),
    },
    {
      id: 'asg_bio_lab',
      courseId: 'crs_bio205',
      linkedNoteId: 'note_bio_09',
      title: 'Wet Lab Report: Oxygen Consumption & Uncouplers',
      description: 'Plot State 3 / State 4 respiration rates after oligomycin and DNP addition; include error bars.',
      dueAt: hoursFromNow(64), // ~2.6 days
      status: 'todo',
      priority: 'medium',
      estimatedHours: 3.5,
      weightPercent: 12,
      reminderOffsets: [10080, 2880, 1440, 120],
      snoozedUntil: null,
      createdAt: new Date(now - 4 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 4 * 86400 * 1000).toISOString(),
    },
    {
      id: 'asg_hist_essay',
      courseId: 'crs_hist180',
      linkedNoteId: 'note_hist_08',
      title: 'Primary Source Essay: Astronomia Nova',
      description: '1,800-word analytical paper comparing instrumentalism and physical realism in early Copernicanism.',
      dueAt: hoursFromNow(132), // ~5.5 days
      status: 'todo',
      priority: 'medium',
      estimatedHours: 5,
      weightPercent: 20,
      reminderOffsets: [10080, 2880, 1440, 120],
      snoozedUntil: null,
      createdAt: new Date(now - 5 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 5 * 86400 * 1000).toISOString(),
    },
    {
      id: 'asg_bio_quiz',
      courseId: 'crs_bio205',
      linkedNoteId: null,
      title: 'Pre-Lab Quiz 5: Membrane Transport Kinetics',
      description: 'Online 12-question timed quiz covering Nernst potential and carrier saturation.',
      dueAt: hoursFromNow(-4), // 4 hours overdue to demonstrate overdue escalation
      status: 'todo',
      priority: 'high',
      estimatedHours: 0.5,
      weightPercent: 3,
      reminderOffsets: [1440, 120, 30],
      snoozedUntil: null,
      createdAt: new Date(now - 3 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 3 * 86400 * 1000).toISOString(),
    },
    {
      id: 'asg_cs_reading',
      courseId: 'crs_cs301',
      linkedNoteId: 'note_raft_14',
      title: 'Paper Critique: Paxos Made Simple',
      description: 'One-page reading response comparing Lamport’s Synod protocol with Raft’s leader completeness.',
      dueAt: hoursFromNow(-30),
      status: 'submitted',
      priority: 'low',
      estimatedHours: 1.5,
      weightPercent: 5,
      reminderOffsets: [1440, 120],
      snoozedUntil: null,
      createdAt: new Date(now - 7 * 86400 * 1000).toISOString(),
      updatedAt: new Date(now - 86400 * 1000).toISOString(),
    },
  ];

  const reminderSettings: ReminderSettings = {
    enabled: true,
    defaultOffsets: [10080, 2880, 1440, 120, 30],
    overdueAlertEnabled: true,
    browserNotificationsEnabled: false,
    quietHoursEnabled: false,
    quietHoursStart: '23:00',
    quietHoursEnd: '07:00',
    digestHour: '08:30',
  };

  const reminderEvents: ReminderEvent[] = [
    {
      id: 'evt_seed_raft_24h',
      assignmentId: 'asg_raft_lab',
      courseId: 'crs_cs301',
      title: 'Lab 3: Raft Leader Election & Persistence Tests',
      offsetMinutes: 1440,
      scheduledFor: hoursFromNow(-22.25),
      triggeredAt: hoursFromNow(-22.25),
      status: 'dismissed',
      channel: 'in_app',
    },
  ];

  return {
    courses,
    notes,
    assignments,
    reminderSettings,
    reminderEvents,
  };
}

function readDb(): WorkspaceData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialWorkspace();
    writeDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(raw) as WorkspaceData;
  } catch {
    const initial = createInitialWorkspace();
    writeDb(initial);
    return initial;
  }
}

function writeDb(data: WorkspaceData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Get complete workspace
  app.get('/api/workspace', (_req, res) => {
    const db = readDb();
    res.json(db);
  });

  // Reset to fresh sample workspace
  app.post('/api/workspace/reset', (_req, res) => {
    const fresh = createInitialWorkspace();
    writeDb(fresh);
    res.json(fresh);
  });

  // Courses CRUD
  app.post('/api/courses', (req, res) => {
    const db = readDb();
    const body = req.body ?? {};
    const code = String(body.code ?? '').trim();
    const title = String(body.title ?? '').trim();
    if (!code || !title) {
      res.status(400).json({ error: 'Course code and title are required.' });
      return;
    }
    const course: Course = {
      id: makeId('crs'),
      code: code.slice(0, 20),
      title: title.slice(0, 120),
      instructor: String(body.instructor ?? '').trim().slice(0, 80),
      schedule: String(body.schedule ?? '').trim().slice(0, 80),
      location: String(body.location ?? '').trim().slice(0, 80),
      term: String(body.term ?? 'Fall 2026').trim().slice(0, 40),
      accentHex: String(body.accentHex ?? '#1D4ED8').trim(),
      createdAt: new Date().toISOString(),
    };
    db.courses.push(course);
    writeDb(db);
    res.status(201).json(course);
  });

  app.patch('/api/courses/:id', (req, res) => {
    const db = readDb();
    const idx = db.courses.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const body = req.body ?? {};
    const current = db.courses[idx];
    db.courses[idx] = {
      ...current,
      code: body.code !== undefined ? String(body.code).trim().slice(0, 20) : current.code,
      title: body.title !== undefined ? String(body.title).trim().slice(0, 120) : current.title,
      instructor: body.instructor !== undefined ? String(body.instructor).trim().slice(0, 80) : current.instructor,
      schedule: body.schedule !== undefined ? String(body.schedule).trim().slice(0, 80) : current.schedule,
      location: body.location !== undefined ? String(body.location).trim().slice(0, 80) : current.location,
      term: body.term !== undefined ? String(body.term).trim().slice(0, 40) : current.term,
      accentHex: body.accentHex !== undefined ? String(body.accentHex).trim() : current.accentHex,
    };
    writeDb(db);
    res.json(db.courses[idx]);
  });

  app.delete('/api/courses/:id', (req, res) => {
    const db = readDb();
    const id = req.params.id;
    const exists = db.courses.some((c) => c.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    db.courses = db.courses.filter((c) => c.id !== id);
    db.notes = db.notes.filter((n) => n.courseId !== id);
    db.assignments = db.assignments.filter((a) => a.courseId !== id);
    db.reminderEvents = db.reminderEvents.filter((e) => e.courseId !== id);
    writeDb(db);
    res.json({ deleted: id });
  });

  // Notes CRUD
  app.post('/api/notes', (req, res) => {
    const db = readDb();
    const body = req.body ?? {};
    const title = String(body.title ?? '').trim();
    const courseId = String(body.courseId ?? '').trim();
    if (!title || !courseId) {
      res.status(400).json({ error: 'Note title and courseId are required.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const note: ClassNote = {
      id: makeId('note'),
      courseId,
      title: title.slice(0, 160),
      lectureNumber: typeof body.lectureNumber === 'number' ? body.lectureNumber : null,
      lectureDate: String(body.lectureDate || nowIso.slice(0, 10)),
      summary: String(body.summary ?? '').trim().slice(0, 400),
      content: String(body.content ?? ''),
      keyTakeaways: Array.isArray(body.keyTakeaways)
        ? body.keyTakeaways.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 15)
        : [],
      topics: Array.isArray(body.topics)
        ? body.topics.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 10)
        : [],
      pinned: Boolean(body.pinned),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.notes.unshift(note);
    writeDb(db);
    res.status(201).json(note);
  });

  app.patch('/api/notes/:id', (req, res) => {
    const db = readDb();
    const idx = db.notes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    const body = req.body ?? {};
    const current = db.notes[idx];
    db.notes[idx] = {
      ...current,
      courseId: body.courseId !== undefined ? String(body.courseId) : current.courseId,
      title: body.title !== undefined ? String(body.title).trim().slice(0, 160) : current.title,
      lectureNumber:
        body.lectureNumber !== undefined
          ? body.lectureNumber === null
            ? null
            : Number(body.lectureNumber)
          : current.lectureNumber,
      lectureDate: body.lectureDate !== undefined ? String(body.lectureDate) : current.lectureDate,
      summary: body.summary !== undefined ? String(body.summary).trim().slice(0, 400) : current.summary,
      content: body.content !== undefined ? String(body.content) : current.content,
      keyTakeaways: Array.isArray(body.keyTakeaways)
        ? body.keyTakeaways.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 15)
        : current.keyTakeaways,
      topics: Array.isArray(body.topics)
        ? body.topics.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 10)
        : current.topics,
      pinned: body.pinned !== undefined ? Boolean(body.pinned) : current.pinned,
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    res.json(db.notes[idx]);
  });

  app.delete('/api/notes/:id', (req, res) => {
    const db = readDb();
    const id = req.params.id;
    db.notes = db.notes.filter((n) => n.id !== id);
    db.assignments = db.assignments.map((a) =>
      a.linkedNoteId === id ? { ...a, linkedNoteId: null } : a
    );
    writeDb(db);
    res.json({ deleted: id });
  });

  // Assignments CRUD
  app.post('/api/assignments', (req, res) => {
    const db = readDb();
    const body = req.body ?? {};
    const title = String(body.title ?? '').trim();
    const courseId = String(body.courseId ?? '').trim();
    const dueAt = String(body.dueAt ?? '').trim();
    if (!title || !courseId || !dueAt) {
      res.status(400).json({ error: 'Title, courseId, and dueAt are required.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const assignment: Assignment = {
      id: makeId('asg'),
      courseId,
      linkedNoteId: body.linkedNoteId ? String(body.linkedNoteId) : null,
      title: title.slice(0, 160),
      description: String(body.description ?? '').trim().slice(0, 1000),
      dueAt,
      status: body.status === 'in_progress' || body.status === 'submitted' ? body.status : 'todo',
      priority: body.priority === 'low' || body.priority === 'high' ? body.priority : 'medium',
      estimatedHours: Number(body.estimatedHours ?? 2),
      weightPercent: body.weightPercent !== undefined && body.weightPercent !== null ? Number(body.weightPercent) : null,
      reminderOffsets: Array.isArray(body.reminderOffsets)
        ? body.reminderOffsets.map((n: unknown) => Number(n)).filter((n: number) => !Number.isNaN(n))
        : [...db.reminderSettings.defaultOffsets],
      snoozedUntil: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.assignments.push(assignment);
    writeDb(db);
    res.status(201).json(assignment);
  });

  app.patch('/api/assignments/:id', (req, res) => {
    const db = readDb();
    const idx = db.assignments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }
    const body = req.body ?? {};
    const current = db.assignments[idx];
    db.assignments[idx] = {
      ...current,
      courseId: body.courseId !== undefined ? String(body.courseId) : current.courseId,
      linkedNoteId: body.linkedNoteId !== undefined ? (body.linkedNoteId ? String(body.linkedNoteId) : null) : current.linkedNoteId,
      title: body.title !== undefined ? String(body.title).trim().slice(0, 160) : current.title,
      description: body.description !== undefined ? String(body.description).trim().slice(0, 1000) : current.description,
      dueAt: body.dueAt !== undefined ? String(body.dueAt) : current.dueAt,
      status:
        body.status === 'todo' || body.status === 'in_progress' || body.status === 'submitted'
          ? body.status
          : current.status,
      priority:
        body.priority === 'low' || body.priority === 'medium' || body.priority === 'high'
          ? body.priority
          : current.priority,
      estimatedHours: body.estimatedHours !== undefined ? Number(body.estimatedHours) : current.estimatedHours,
      weightPercent:
        body.weightPercent !== undefined
          ? body.weightPercent === null
            ? null
            : Number(body.weightPercent)
          : current.weightPercent,
      reminderOffsets: Array.isArray(body.reminderOffsets)
        ? body.reminderOffsets.map((n: unknown) => Number(n)).filter((n: number) => !Number.isNaN(n))
        : current.reminderOffsets,
      snoozedUntil:
        body.snoozedUntil !== undefined
          ? body.snoozedUntil
            ? String(body.snoozedUntil)
            : null
          : current.snoozedUntil,
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    res.json(db.assignments[idx]);
  });

  app.delete('/api/assignments/:id', (req, res) => {
    const db = readDb();
    const id = req.params.id;
    db.assignments = db.assignments.filter((a) => a.id !== id);
    db.reminderEvents = db.reminderEvents.filter((e) => e.assignmentId !== id);
    writeDb(db);
    res.json({ deleted: id });
  });

  // Reminder Settings & Events
  app.patch('/api/reminders/settings', (req, res) => {
    const db = readDb();
    const body = req.body ?? {};
    db.reminderSettings = {
      ...db.reminderSettings,
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : db.reminderSettings.enabled,
      defaultOffsets: Array.isArray(body.defaultOffsets)
        ? body.defaultOffsets.map((n: unknown) => Number(n)).filter((n: number) => !Number.isNaN(n))
        : db.reminderSettings.defaultOffsets,
      overdueAlertEnabled:
        body.overdueAlertEnabled !== undefined
          ? Boolean(body.overdueAlertEnabled)
          : db.reminderSettings.overdueAlertEnabled,
      browserNotificationsEnabled:
        body.browserNotificationsEnabled !== undefined
          ? Boolean(body.browserNotificationsEnabled)
          : db.reminderSettings.browserNotificationsEnabled,
      quietHoursEnabled:
        body.quietHoursEnabled !== undefined
          ? Boolean(body.quietHoursEnabled)
          : db.reminderSettings.quietHoursEnabled,
      quietHoursStart:
        body.quietHoursStart !== undefined ? String(body.quietHoursStart) : db.reminderSettings.quietHoursStart,
      quietHoursEnd:
        body.quietHoursEnd !== undefined ? String(body.quietHoursEnd) : db.reminderSettings.quietHoursEnd,
      digestHour: body.digestHour !== undefined ? String(body.digestHour) : db.reminderSettings.digestHour,
    };
    writeDb(db);
    res.json(db.reminderSettings);
  });

  app.post('/api/reminders/events', (req, res) => {
    const db = readDb();
    const body = req.body ?? {};
    const event: ReminderEvent = {
      id: body.id ? String(body.id) : makeId('evt'),
      assignmentId: String(body.assignmentId ?? ''),
      courseId: String(body.courseId ?? ''),
      title: String(body.title ?? ''),
      offsetMinutes: Number(body.offsetMinutes ?? 0),
      scheduledFor: String(body.scheduledFor ?? new Date().toISOString()),
      triggeredAt: String(body.triggeredAt ?? new Date().toISOString()),
      status: body.status === 'dismissed' || body.status === 'snoozed' ? body.status : 'unread',
      channel: body.channel === 'browser' ? 'browser' : 'in_app',
    };
    // Avoid duplicates for the same assignment + offsetMinutes + scheduledFor
    const duplicate = db.reminderEvents.find(
      (e) =>
        e.assignmentId === event.assignmentId &&
        e.offsetMinutes === event.offsetMinutes &&
        e.scheduledFor === event.scheduledFor
    );
    if (duplicate) {
      res.json(duplicate);
      return;
    }
    db.reminderEvents.unshift(event);
    if (db.reminderEvents.length > 100) {
      db.reminderEvents = db.reminderEvents.slice(0, 100);
    }
    writeDb(db);
    res.status(201).json(event);
  });

  app.patch('/api/reminders/events/:id', (req, res) => {
    const db = readDb();
    const idx = db.reminderEvents.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Reminder event not found.' });
      return;
    }
    const status = req.body?.status;
    if (status === 'unread' || status === 'dismissed' || status === 'snoozed') {
      db.reminderEvents[idx].status = status;
    }
    writeDb(db);
    res.json(db.reminderEvents[idx]);
  });

  app.post('/api/reminders/events/dismiss-all', (_req, res) => {
    const db = readDb();
    db.reminderEvents = db.reminderEvents.map((e) =>
      e.status === 'unread' ? { ...e, status: 'dismissed' } : e
    );
    writeDb(db);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Noteward server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
