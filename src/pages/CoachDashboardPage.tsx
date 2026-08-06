import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';

interface Exercise {
  id: string;
  name: string;
  bodyPart: string;
  targetMuscle: string;
  equipment: string;
  difficulty: string | null;
  instructions: string[];
  mediaType: 'video' | 'gif';
  mediaUrl: string;
  attribution: string | null;
}

interface CoachClient {
  relationshipId: string;
  status: string;
  startedAt: string;
  clientId: string;
  email: string;
  fullName: string;
}

interface Program {
  id: string;
  title: string;
  goal: string;
  goalCategory: 'fat_loss' | 'maintenance' | 'muscle_gain' | null;
  status: 'draft' | 'assigned' | 'archived';
  clientId: string | null;
  days: Array<{
    id: string;
    title: string;
    exercises: Array<{
      id: string;
      sets: number;
      reps: string;
      rir: number | null;
      restSeconds: number | null;
      exercise: Exercise;
    }>;
  }>;
}

interface FormTemplate {
  id: string;
  title: string;
  description: string;
  system: boolean;
  fields: Array<{ id: string; label: string }>;
}

interface FormSubmissionSummary {
  assignmentId: string;
  templateTitle: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  status: 'assigned' | 'submitted' | 'reviewed' | 'archived';
  submittedAt: string | null;
  flaggedForReview: boolean;
}

const systems = [
  {
    id: '01',
    title: 'Program builder',
    before: 'Client intake spread across forms and messages',
    after: 'Coach-reviewed plan with video exercises',
    detail: 'AI drafts days, sets, reps, RIR, rest and substitutions from coach rules.',
  },
  {
    id: '02',
    title: 'Exercise video library',
    before: 'Movement instructions are long and hard to scan',
    after: 'Exercise API demos inside every assigned workout',
    detail: 'Search by muscle, equipment, difficulty and movement pattern.',
  },
  {
    id: '03',
    title: 'Adaptive macros',
    before: 'Static targets ignore real activity',
    after: 'Today updates from yesterday wearable expenditure',
    detail: 'Coach locks protein, fat minimums and daily adjustment limits.',
  },
  {
    id: '04',
    title: 'Meal photo macros',
    before: 'Clients avoid logging because it takes too long',
    after: 'Photo estimate with client confirmation',
    detail: 'Food recognition estimates calories and macros before saving.',
  },
  {
    id: '05',
    title: 'Weekly check-ins',
    before: 'Updates arrive as a wall of text',
    after: 'Wins, risks, flags and draft reply',
    detail: 'Pain, medication, pregnancy and disordered-eating topics require human review.',
  },
  {
    id: '06',
    title: 'Lead assistant',
    before: 'Inbound messages wait while the coach is busy',
    after: 'Qualified lead and next step prepared',
    detail: 'Drafts replies, asks up to three questions and routes to booking.',
  },
  {
    id: '07',
    title: 'Content studio',
    before: 'Good client questions vanish after the reply',
    after: 'Reel, carousel, Story quiz and caption drafts',
    detail: 'Turns anonymized coaching moments into useful marketing assets.',
  },
];

const pipeline = [
  ['Exercise API', 'Video demos, target muscles, equipment, substitutions'],
  ['Wearables', 'Yesterday expenditure, steps, workouts, sleep and recovery'],
  ['Food vision', 'Meal photo recognition, portions and macro estimates'],
  ['AI assistant', 'Drafts programs, replies, summaries and content'],
];

export function CoachDashboardPage() {
  const [clients, setClients] = useState<CoachClient[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [query, setQuery] = useState('');
  const [exerciseQuery, setExerciseQuery] = useState('');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [exerciseError, setExerciseError] = useState('');
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<string[]>([]);
  const [programTitle, setProgramTitle] = useState('4-week strength foundation');
  const [programGoal, setProgramGoal] = useState('Build consistent full-body strength with clear video demos.');
  const [programGoalCategory, setProgramGoalCategory] =
    useState<'fat_loss' | 'maintenance' | 'muscle_gain'>('fat_loss');
  const [programClientId, setProgramClientId] = useState('');
  const [programs, setPrograms] = useState<Program[]>([]);
  const [programError, setProgramError] = useState('');
  const [programNotice, setProgramNotice] = useState('');
  const [creatingProgram, setCreatingProgram] = useState(false);
  const [formTemplates, setFormTemplates] = useState<FormTemplate[]>([]);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formQuestions, setFormQuestions] = useState('');
  const [formClientId, setFormClientId] = useState('');
  const [formTemplateId, setFormTemplateId] = useState('');
  const [formSubmissions, setFormSubmissions] = useState<FormSubmissionSummary[]>([]);
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');

  const loadClients = useCallback(() => {
    api<{ clients: CoachClient[] }>('/api/coach/clients')
      .then((res) => setClients(res.clients))
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Unable to load clients.'));
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const loadExercises = useCallback(() => {
    const params = exerciseQuery.trim() ? `?q=${encodeURIComponent(exerciseQuery.trim())}` : '';
    api<{ exercises: Exercise[] }>(`/api/exercises${params}`)
      .then((res) => {
        setExercises(res.exercises);
        setExerciseError('');
      })
      .catch((err) =>
        setExerciseError(err instanceof ApiError ? err.message : 'Unable to load exercises.'),
      );
  }, [exerciseQuery]);

  const loadPrograms = useCallback(() => {
    api<{ programs: Program[] }>('/api/programs')
      .then((res) => setPrograms(res.programs))
      .catch((err) =>
        setProgramError(err instanceof ApiError ? err.message : 'Unable to load programs.'),
      );
  }, []);

  useEffect(() => {
    loadExercises();
  }, [loadExercises]);

  useEffect(() => {
    loadPrograms();
  }, [loadPrograms]);

  const loadForms = useCallback(() => {
    api<{ templates: FormTemplate[] }>('/api/forms/templates')
      .then((res) => {
        setFormTemplates(res.templates);
        setFormTemplateId((current) => current || res.templates[0]?.id || '');
      })
      .catch((err) => setFormError(err instanceof ApiError ? err.message : 'Unable to load forms.'));
    api<{ submissions: FormSubmissionSummary[] }>('/api/forms/submissions')
      .then((res) => setFormSubmissions(res.submissions))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadForms();
  }, [loadForms]);

  async function handleAddClient(e: FormEvent) {
    e.preventDefault();
    setAddError('');
    setAdding(true);
    try {
      await api('/api/coach/clients', {
        method: 'POST',
        body: JSON.stringify({ clientEmail: addEmail }),
      });
      setAddEmail('');
      loadClients();
    } catch (err) {
      setAddError(err instanceof ApiError ? err.message : 'Unable to add client.');
    } finally {
      setAdding(false);
    }
  }

  async function handleCreateInvite(e: FormEvent) {
    e.preventDefault();
    setInviteError('');
    setInviteUrl('');
    setCreatingInvite(true);
    try {
      const res = await api<{ invitation: { inviteUrl: string } }>('/api/coach/invitations', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail || undefined }),
      });
      setInviteUrl(res.invitation.inviteUrl);
    } catch (err) {
      setInviteError(err instanceof ApiError ? err.message : 'Unable to create invitation.');
    } finally {
      setCreatingInvite(false);
    }
  }

  const filtered =
    clients?.filter((c) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return c.fullName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
    }) ?? null;

  function toggleExercise(id: string) {
    setSelectedExerciseIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function handleCreateProgram(e: FormEvent) {
    e.preventDefault();
    setProgramError('');
    setProgramNotice('');
    setCreatingProgram(true);
    try {
      await api<{ program: Program }>('/api/programs', {
        method: 'POST',
        body: JSON.stringify({
          title: programTitle,
          goal: programGoal,
          goalCategory: programGoalCategory,
          clientId: programClientId || null,
          exerciseIds: selectedExerciseIds,
        }),
      });
      setProgramNotice(
        programClientId
          ? 'Program assigned. The client can now see it on their dashboard.'
          : 'Draft program created. Coach review required before assigning.',
      );
      setSelectedExerciseIds([]);
      loadPrograms();
    } catch (err) {
      setProgramError(err instanceof ApiError ? err.message : 'Unable to create program.');
    } finally {
      setCreatingProgram(false);
    }
  }

  async function handleCreateForm(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setFormNotice('');
    try {
      await api('/api/forms/templates', {
        method: 'POST',
        body: JSON.stringify({
          title: formTitle,
          description: formDescription,
          questions: formQuestions,
        }),
      });
      setFormTitle('');
      setFormDescription('');
      setFormQuestions('');
      setFormNotice('Form template added.');
      loadForms();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to create form.');
    }
  }

  async function handleAssignForm(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setFormNotice('');
    try {
      await api('/api/forms/assignments', {
        method: 'POST',
        body: JSON.stringify({ clientId: formClientId, templateId: formTemplateId }),
      });
      setFormNotice('Form assigned to client.');
      loadForms();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to assign form.');
    }
  }

  return (
    <main className="platform-shell">
      <section className="platform-hero">
        <div className="hero-copy">
          <span className="eyebrow">AEVIV COACH PLATFORM</span>
          <h1>Run coaching systems that feel clear, visual and personal.</h1>
          <p>
            Build programs from video exercises, adapt macros from wearable data, estimate
            meals from photos and keep every check-in ready for coach review.
          </p>
        </div>
        <div className="hero-card">
          <span className="system-number">01</span>
          <h2>Next build slice</h2>
          <p>Exercise library plus program builder, powered by an exercise-video API.</p>
          <div className="before-after">
            <div>
              <span>Before</span>
              <strong>Static empty dashboard</strong>
            </div>
            <div>
              <span>After</span>
              <strong>Assigned video workouts</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="two-column-layout">
        <div className="panel feature-panel" aria-label="Invite a client">
          <span className="eyebrow">INVITATION</span>
          <h2>Invite a client</h2>
          <p className="panel-hint">
            Clients cannot create accounts without a coach invitation link. Their first step after
            signup is the required onboarding form.
          </p>
          <form className="inline-form" onSubmit={handleCreateInvite}>
            <input
              type="email"
              placeholder="client@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              aria-label="Invitation email"
            />
            <button type="submit" disabled={creatingInvite}>
              {creatingInvite ? 'Creating…' : 'Create invite'}
            </button>
          </form>
          {inviteError && <p className="error-message" role="alert">{inviteError}</p>}
          {inviteUrl && (
            <div className="invite-link-box">
              <span>Invitation link</span>
              <strong>{inviteUrl}</strong>
            </div>
          )}
        </div>

        <div className="panel feature-panel" aria-label="Add a client">
        <h2>Attach an existing client</h2>
        <p className="panel-hint">
          Attach a client account by email if they already accepted an invitation and created an
          account.
        </p>
        <form className="inline-form" onSubmit={handleAddClient}>
          <input
            type="email"
            required
            placeholder="client@example.com"
            value={addEmail}
            onChange={(e) => setAddEmail(e.target.value)}
            aria-label="Client email"
          />
          <button type="submit" disabled={adding}>
            {adding ? 'Adding…' : 'Add client'}
          </button>
        </form>
        {addError && (
          <p className="error-message" role="alert">
            {addError}
          </p>
        )}
        </div>
      </section>

      <section className="panel" aria-label="Client list">
        <div className="panel-heading-row">
          <h2>
            Client list {clients ? `(${clients.length})` : ''}
          </h2>
          {clients && clients.length > 0 && (
            <input
              type="search"
              placeholder="Search by name or email"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search clients"
            />
          )}
        </div>

        {loadError && (
          <p className="error-message" role="alert">
            {loadError}
          </p>
        )}

        {clients === null && !loadError && <p className="empty-state">Loading clients…</p>}

        {clients !== null && clients.length === 0 && (
          <p className="empty-state">
            No clients yet. Add one above once they've created an Aeviv account.
          </p>
        )}

        {filtered && filtered.length > 0 && (
          <ul className="client-list">
            {filtered.map((c) => (
              <li key={c.relationshipId} className="client-row">
                <div>
                  <strong>{c.fullName}</strong>
                  <span className="client-email">{c.email}</span>
                </div>
                <span className="client-since">
                  Since {new Date(c.startedAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="system-grid" aria-label="Platform systems">
        {systems.map((system) => (
          <article key={system.id} className="system-card">
            <span className="system-number">{system.id}</span>
            <h2>{system.title}</h2>
            <div className="before-after compact">
              <div>
                <span>Before</span>
                <strong>{system.before}</strong>
              </div>
              <div>
                <span>After</span>
                <strong>{system.after}</strong>
              </div>
            </div>
            <p>{system.detail}</p>
          </article>
        ))}
      </section>

      <section className="two-column-layout">
        <div className="panel feature-panel">
          <span className="eyebrow">FILLABLE FORMS</span>
          <h2>Onboarding forms</h2>
          <div className="form-template-list">
            {formTemplates.map((template) => (
              <article key={template.id} className="program-card">
                <span className="pill">{template.system ? 'system' : 'custom'}</span>
                <h3>{template.title}</h3>
                <p>{template.description}</p>
                <small>{template.fields.length} fields</small>
              </article>
            ))}
          </div>
        </div>
        <div className="panel feature-panel">
          <span className="eyebrow">ASSIGN FORMS</span>
          <h2>Choose client forms</h2>
          <form className="builder-form" onSubmit={handleAssignForm}>
            <label className="field">
              <span>Client</span>
              <select value={formClientId} onChange={(e) => setFormClientId(e.target.value)}>
                <option value="">Select a client</option>
                {(clients ?? []).map((client) => (
                  <option key={client.clientId} value={client.clientId}>
                    {client.fullName} · {client.email}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Form</span>
              <select value={formTemplateId} onChange={(e) => setFormTemplateId(e.target.value)}>
                {formTemplates.map((template) => (
                  <option key={template.id} value={template.id}>{template.title}</option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={!formClientId || !formTemplateId}>Assign form</button>
          </form>
          <div className="program-list">
            {formSubmissions.slice(0, 4).map((submission) => (
              <article key={submission.assignmentId} className="program-card">
                <span className={submission.flaggedForReview ? 'pill warning' : 'pill'}>
                  {submission.status}
                </span>
                <h3>{submission.templateTitle}</h3>
                <p>{submission.clientName} · {submission.clientEmail}</p>
                <small>{submission.flaggedForReview ? 'Needs review' : submission.submittedAt ? 'Submitted' : 'Waiting'}</small>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="two-column-layout">
        <div className="panel feature-panel">
          <span className="eyebrow">FORM BUILDER</span>
          <h2>Add a fillable form</h2>
          <form className="builder-form" onSubmit={handleCreateForm}>
            <label className="field">
              <span>Title</span>
              <input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} />
            </label>
            <label className="field">
              <span>Description</span>
              <input value={formDescription} onChange={(e) => setFormDescription(e.target.value)} />
            </label>
            <label className="field">
              <span>Questions, one per line</span>
              <textarea value={formQuestions} onChange={(e) => setFormQuestions(e.target.value)} />
            </label>
            <button type="submit">Add form</button>
          </form>
          {formError && <p className="error-message" role="alert">{formError}</p>}
          {formNotice && <p className="success-message">{formNotice}</p>}
        </div>
        <div className="panel feature-panel">
          <span className="eyebrow">CLIENT RECORDS</span>
          <h2>Stored safely</h2>
          <p className="panel-hint">
            Forms, flags, plan assignments, workout completions and nutrition entries are stored
            as scoped client history with audit events. Only the client and their coach should see
            the client record.
          </p>
        </div>
      </section>

      <section className="two-column-layout">
        <div className="panel feature-panel">
          <div className="panel-heading-row">
            <div>
              <span className="eyebrow">EXERCISE LIBRARY</span>
              <h2>Search video exercises</h2>
            </div>
            <span className="pill">Video first</span>
          </div>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); loadExercises(); }}>
            <input
              type="search"
              placeholder="Search muscle, equipment or exercise"
              value={exerciseQuery}
              onChange={(e) => setExerciseQuery(e.target.value)}
              aria-label="Search exercise library"
            />
            <button type="submit">Search</button>
          </form>
          {exerciseError && <p className="error-message" role="alert">{exerciseError}</p>}
          <div className="library-grid">
            {exercises.map((exercise) => {
              const selected = selectedExerciseIds.includes(exercise.id);
              return (
                <article key={exercise.id} className={`library-card ${selected ? 'selected' : ''}`}>
                  <ExerciseMedia exercise={exercise} />
                  <div>
                    <h3>{exercise.name}</h3>
                    <p>{exercise.targetMuscle} · {exercise.equipment}</p>
                    <small>{exercise.mediaType.toUpperCase()} demo</small>
                  </div>
                  <button
                    type="button"
                    className={selected ? 'secondary compact-button' : 'compact-button'}
                    onClick={() => toggleExercise(exercise.id)}
                  >
                    {selected ? 'Selected' : 'Add'}
                  </button>
                </article>
              );
            })}
          </div>
        </div>

        <div className="panel feature-panel">
          <span className="eyebrow">PROGRAM BUILDER</span>
          <h2>Build or assign a program</h2>
          <form className="builder-form" onSubmit={handleCreateProgram}>
            <label className="field">
              <span>Program title</span>
              <input value={programTitle} onChange={(e) => setProgramTitle(e.target.value)} />
            </label>
            <label className="field">
              <span>Goal</span>
              <textarea value={programGoal} onChange={(e) => setProgramGoal(e.target.value)} />
            </label>
            <label className="field">
              <span>Client goal type</span>
              <select
                value={programGoalCategory}
                onChange={(e) =>
                  setProgramGoalCategory(e.target.value as 'fat_loss' | 'maintenance' | 'muscle_gain')
                }
              >
                <option value="fat_loss">Fat loss</option>
                <option value="maintenance">Maintenance</option>
                <option value="muscle_gain">Muscle gain</option>
              </select>
            </label>
            <label className="field">
              <span>Assign to client</span>
              <select
                value={programClientId}
                onChange={(e) => setProgramClientId(e.target.value)}
                aria-label="Assign program to client"
              >
                <option value="">Keep as draft</option>
                {(clients ?? []).map((client) => (
                  <option key={client.clientId} value={client.clientId}>
                    {client.fullName} · {client.email}
                  </option>
                ))}
              </select>
            </label>
            <div className="selected-summary">
              <strong>{selectedExerciseIds.length} exercises selected</strong>
              <span>
                {programClientId
                  ? 'This will be assigned immediately to the selected client.'
                  : 'Sets, reps, RIR and rest are drafted for coach review.'}
              </span>
            </div>
            <button type="submit" disabled={creatingProgram || selectedExerciseIds.length === 0}>
              {creatingProgram ? 'Creating…' : programClientId ? 'Assign program' : 'Create draft program'}
            </button>
          </form>
          {programError && <p className="error-message" role="alert">{programError}</p>}
          {programNotice && <p className="success-message">{programNotice}</p>}

          <div className="program-list">
            {programs.map((program) => (
              <article key={program.id} className="program-card">
                <span className="pill">{program.status}</span>
                <h3>{program.title}</h3>
                <p>{program.goal}</p>
                <small>{formatGoalCategory(program.goalCategory)}</small>
                <small>
                  {program.clientId
                    ? `Assigned to ${clients?.find((client) => client.clientId === program.clientId)?.fullName ?? 'client'}`
                    : 'Not assigned'}
                </small>
                <strong>
                  {program.days.reduce((count, day) => count + day.exercises.length, 0)} exercises
                </strong>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="panel integration-panel">
        <div>
          <span className="eyebrow">DATA PIPELINE</span>
          <h2>APIs become coach-approved decisions</h2>
          <p className="panel-hint">
            The platform should treat AI and external APIs as drafting tools. Coaches stay in
            control of plans, nutrition targets and sensitive replies.
          </p>
        </div>
        <div className="pipeline-list">
          {pipeline.map(([label, detail]) => (
            <div key={label} className="pipeline-row">
              <strong>{label}</strong>
              <span>{detail}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function formatGoalCategory(category: Program['goalCategory']) {
  if (category === 'fat_loss') return 'Fat loss';
  if (category === 'maintenance') return 'Maintenance';
  if (category === 'muscle_gain') return 'Muscle gain';
  return 'Goal not selected';
}

function ExerciseMedia({ exercise }: { exercise: Exercise }) {
  if (exercise.mediaType === 'video') {
    return (
      <video className="exercise-media" src={exercise.mediaUrl} poster={exercise.mediaUrl} muted playsInline controls />
    );
  }

  return <img className="exercise-media" src={exercise.mediaUrl} alt={`${exercise.name} demo`} loading="lazy" />;
}
