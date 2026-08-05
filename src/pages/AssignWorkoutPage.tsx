import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api, ApiError } from '../lib/api';

interface Client {
  relationshipId: string;
  clientId: string;
  fullName: string;
  email: string;
}

interface ExerciseSummary {
  id: string;
  name: string;
  primaryMuscles: string[];
  isSampleData: boolean;
}

interface PrescriptionDraft {
  exerciseId: string;
  name: string;
  targetSets: string;
  targetReps: string;
  targetWeight: string;
  restSeconds: string;
  coachInstructions: string;
}

export function AssignWorkoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedClientId = searchParams.get('clientId') ?? '';

  const [clients, setClients] = useState<Client[] | null>(null);
  const [exercises, setExercises] = useState<ExerciseSummary[] | null>(null);
  const [exerciseQuery, setExerciseQuery] = useState('');
  const [clientId, setClientId] = useState(preselectedClientId);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [prescriptions, setPrescriptions] = useState<PrescriptionDraft[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api<{ clients: Client[] }>('/api/coach/clients')
      .then((res) => setClients(res.clients))
      .catch(() => setClients([]));
  }, []);

  const loadExercises = useCallback((q: string) => {
    api<{ exercises: ExerciseSummary[] }>(`/api/exercises${q ? `?q=${encodeURIComponent(q)}` : ''}`)
      .then((res) => setExercises(res.exercises))
      .catch(() => setExercises([]));
  }, []);

  useEffect(() => {
    loadExercises('');
  }, [loadExercises]);

  function addExercise(ex: ExerciseSummary) {
    if (prescriptions.some((p) => p.exerciseId === ex.id)) return;
    setPrescriptions((prev) => [
      ...prev,
      {
        exerciseId: ex.id,
        name: ex.name,
        targetSets: '3',
        targetReps: '10',
        targetWeight: '',
        restSeconds: '60',
        coachInstructions: '',
      },
    ]);
  }

  function removeExercise(exerciseId: string) {
    setPrescriptions((prev) => prev.filter((p) => p.exerciseId !== exerciseId));
  }

  function updatePrescription(exerciseId: string, field: keyof PrescriptionDraft, value: string) {
    setPrescriptions((prev) => prev.map((p) => (p.exerciseId === exerciseId ? { ...p, [field]: value } : p)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!clientId) return setError('Choose a client.');
    if (!title.trim()) return setError('Give the workout a title.');
    if (!date) return setError('Choose a date.');
    if (prescriptions.length === 0) return setError('Add at least one exercise.');

    const scheduledAt = new Date(`${date}T${time}:00`).toISOString();

    setSubmitting(true);
    try {
      const { program } = await api<{ program: { id: string } }>('/api/coach/programs', {
        method: 'POST',
        body: JSON.stringify({ clientId, name: title }),
      });

      await api(`/api/coach/programs/${program.id}/workouts`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          scheduledAt,
          exercises: prescriptions.map((p, i) => ({
            exerciseId: p.exerciseId,
            orderIndex: i,
            targetSets: p.targetSets ? Number(p.targetSets) : undefined,
            targetReps: p.targetReps ? Number(p.targetReps) : undefined,
            targetWeight: p.targetWeight ? Number(p.targetWeight) : undefined,
            restSeconds: p.restSeconds ? Number(p.restSeconds) : undefined,
            coachInstructions: p.coachInstructions || undefined,
          })),
        }),
      });

      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to assign this workout.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredExercises = exercises?.filter((ex) => !prescriptions.some((p) => p.exerciseId === ex.id)) ?? [];

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">COACH</span>
        <h1>Assign a workout</h1>
      </header>

      <form onSubmit={handleSubmit}>
        <section className="panel">
          <h2>Details</h2>
          <label className="field">
            <span>Client</span>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} required>
              <option value="">Choose a client…</option>
              {clients?.map((c) => (
                <option key={c.clientId} value={c.clientId}>
                  {c.fullName} ({c.email})
                </option>
              ))}
            </select>
          </label>
          {clients?.length === 0 && (
            <p className="empty-state">You have no clients yet — add one from your dashboard first.</p>
          )}
          <label className="field">
            <span>Workout title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Full Body A" required />
          </label>
          <div className="inline-form">
            <label className="field field-grow">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </label>
            <label className="field field-grow">
              <span>Time</span>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
            </label>
          </div>
        </section>

        <section className="panel">
          <h2>Exercises</h2>

          {prescriptions.length > 0 && (
            <ul className="prescription-list">
              {prescriptions.map((p) => (
                <li key={p.exerciseId} className="prescription-row">
                  <div className="prescription-row-header">
                    <strong>{p.name}</strong>
                    <button type="button" className="secondary link-button" onClick={() => removeExercise(p.exerciseId)}>
                      Remove
                    </button>
                  </div>
                  <div className="set-log-inputs">
                    <label>
                      <span>Sets</span>
                      <input
                        type="number"
                        min="1"
                        value={p.targetSets}
                        onChange={(e) => updatePrescription(p.exerciseId, 'targetSets', e.target.value)}
                      />
                    </label>
                    <label>
                      <span>Reps</span>
                      <input
                        type="number"
                        min="1"
                        value={p.targetReps}
                        onChange={(e) => updatePrescription(p.exerciseId, 'targetReps', e.target.value)}
                      />
                    </label>
                    <label>
                      <span>Weight (lb)</span>
                      <input
                        type="number"
                        min="0"
                        value={p.targetWeight}
                        onChange={(e) => updatePrescription(p.exerciseId, 'targetWeight', e.target.value)}
                      />
                    </label>
                    <label>
                      <span>Rest (s)</span>
                      <input
                        type="number"
                        min="0"
                        value={p.restSeconds}
                        onChange={(e) => updatePrescription(p.exerciseId, 'restSeconds', e.target.value)}
                      />
                    </label>
                  </div>
                  <label className="set-log-notes">
                    <span>Coach instructions</span>
                    <input
                      value={p.coachInstructions}
                      onChange={(e) => updatePrescription(p.exerciseId, 'coachInstructions', e.target.value)}
                      placeholder="Optional"
                    />
                  </label>
                </li>
              ))}
            </ul>
          )}

          <input
            type="search"
            className="exercise-library-search"
            placeholder="Search the exercise library…"
            value={exerciseQuery}
            onChange={(e) => {
              setExerciseQuery(e.target.value);
              loadExercises(e.target.value);
            }}
            aria-label="Search exercises"
          />
          <ul className="exercise-picker-list">
            {filteredExercises.map((ex) => (
              <li key={ex.id}>
                <button type="button" className="secondary exercise-picker-row" onClick={() => addExercise(ex)}>
                  <span>{ex.name}</span>
                  <span className="exercise-picker-muscles">{ex.primaryMuscles.join(', ')}</span>
                  <span className="exercise-picker-add">+ Add</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Assigning…' : 'Assign workout'}
        </button>
      </form>
    </main>
  );
}
