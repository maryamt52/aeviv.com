import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api, ApiError } from '../lib/api';

interface ExerciseSummary {
  id: string;
  name: string;
  primaryMuscles: string[];
}

interface PrescriptionDraft {
  exerciseId: string;
  name: string;
  targetSets: string;
  targetReps: string;
  targetWeight: string;
  restSeconds: string;
  groupId: string; // empty = standalone
  groupType: 'superset' | 'circuit' | '';
  groupRounds: string;
}

let groupCounter = 0;

export function CreateTemplatePage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [exercises, setExercises] = useState<ExerciseSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [prescriptions, setPrescriptions] = useState<PrescriptionDraft[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handle = setTimeout(() => {
      api<{ exercises: ExerciseSummary[] }>(`/api/exercises${query ? `?q=${encodeURIComponent(query)}` : ''}`)
        .then((res) => setExercises(res.exercises))
        .catch(() => setExercises([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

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
        groupId: '',
        groupType: '',
        groupRounds: '',
      },
    ]);
  }

  function removeExercise(exerciseId: string) {
    setPrescriptions((prev) => prev.filter((p) => p.exerciseId !== exerciseId));
  }

  function updatePrescription(exerciseId: string, field: keyof PrescriptionDraft, value: string) {
    setPrescriptions((prev) => prev.map((p) => (p.exerciseId === exerciseId ? { ...p, [field]: value } : p)));
  }

  /** Groups the two most-recently-added ungrouped exercises into a new superset/circuit. */
  function groupLastTwo(type: 'superset' | 'circuit') {
    setPrescriptions((prev) => {
      const ungrouped = prev.filter((p) => !p.groupId);
      if (ungrouped.length < 2) return prev;
      const targets = ungrouped.slice(-2).map((p) => p.exerciseId);
      groupCounter += 1;
      const groupId = `group-${groupCounter}`;
      return prev.map((p) =>
        targets.includes(p.exerciseId)
          ? { ...p, groupId, groupType: type, groupRounds: type === 'circuit' ? '3' : '' }
          : p,
      );
    });
  }

  function ungroup(groupId: string) {
    setPrescriptions((prev) =>
      prev.map((p) => (p.groupId === groupId ? { ...p, groupId: '', groupType: '', groupRounds: '' } : p)),
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Give the template a name.');
    if (prescriptions.length === 0) return setError('Add at least one exercise.');

    setSubmitting(true);
    try {
      await api('/api/coach/templates', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: description || undefined,
          exercises: prescriptions.map((p, i) => ({
            exerciseId: p.exerciseId,
            orderIndex: i,
            groupId: p.groupId || undefined,
            groupType: p.groupType || undefined,
            groupRounds: p.groupRounds ? Number(p.groupRounds) : undefined,
            targetSets: p.targetSets ? Number(p.targetSets) : undefined,
            targetReps: p.targetReps ? Number(p.targetReps) : undefined,
            targetWeight: p.targetWeight ? Number(p.targetWeight) : undefined,
            restSeconds: p.restSeconds ? Number(p.restSeconds) : undefined,
          })),
        }),
      });
      navigate('/coach/templates');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create this template.');
    } finally {
      setSubmitting(false);
    }
  }

  const ungroupedCount = prescriptions.filter((p) => !p.groupId).length;
  const groupIds = [...new Set(prescriptions.filter((p) => p.groupId).map((p) => p.groupId))];
  const filteredExercises = exercises?.filter((ex) => !prescriptions.some((p) => p.exerciseId === ex.id)) ?? [];

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">COACH</span>
        <h1>Create a template</h1>
      </header>

      <form onSubmit={handleSubmit}>
        <section className="panel">
          <h2>Details</h2>
          <label className="field">
            <span>Template name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Body A" required />
          </label>
          <label className="field">
            <span>Description</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" />
          </label>
        </section>

        <section className="panel">
          <h2>Exercises</h2>
          <p className="panel-hint">
            Add exercises in order. Select the last two added and group them into a superset or circuit.
          </p>

          {groupIds.map((gid) => {
            const members = prescriptions.filter((p) => p.groupId === gid);
            return (
              <div key={gid} className="prescription-group">
                <div className="prescription-group-header">
                  <strong>{members[0]?.groupType === 'circuit' ? 'Circuit' : 'Superset'}</strong>
                  {members[0]?.groupType === 'circuit' && (
                    <label className="inline-rounds">
                      Rounds
                      <input
                        type="number"
                        min="1"
                        value={members[0]?.groupRounds}
                        onChange={(e) =>
                          members.forEach((m) => updatePrescription(m.exerciseId, 'groupRounds', e.target.value))
                        }
                      />
                    </label>
                  )}
                  <button type="button" className="secondary link-button" onClick={() => ungroup(gid)}>
                    Ungroup
                  </button>
                </div>
                {members.map((p) => (
                  <PrescriptionRow key={p.exerciseId} p={p} onChange={updatePrescription} onRemove={removeExercise} />
                ))}
              </div>
            );
          })}

          {prescriptions
            .filter((p) => !p.groupId)
            .map((p) => (
              <PrescriptionRow key={p.exerciseId} p={p} onChange={updatePrescription} onRemove={removeExercise} />
            ))}

          {ungroupedCount >= 2 && (
            <div className="inline-form group-actions">
              <button type="button" className="secondary" onClick={() => groupLastTwo('superset')}>
                Group last 2 as superset
              </button>
              <button type="button" className="secondary" onClick={() => groupLastTwo('circuit')}>
                Group last 2 as circuit
              </button>
            </div>
          )}

          <input
            type="search"
            className="exercise-library-search"
            placeholder="Search the exercise library…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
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
          {submitting ? 'Saving…' : 'Save template'}
        </button>
      </form>
    </main>
  );
}

function PrescriptionRow({
  p,
  onChange,
  onRemove,
}: {
  p: PrescriptionDraft;
  onChange: (id: string, field: keyof PrescriptionDraft, value: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="prescription-row">
      <div className="prescription-row-header">
        <strong>{p.name}</strong>
        <button type="button" className="secondary link-button" onClick={() => onRemove(p.exerciseId)}>
          Remove
        </button>
      </div>
      <div className="set-log-inputs">
        <label>
          <span>Sets</span>
          <input type="number" min="1" value={p.targetSets} onChange={(e) => onChange(p.exerciseId, 'targetSets', e.target.value)} />
        </label>
        <label>
          <span>Reps</span>
          <input type="number" min="1" value={p.targetReps} onChange={(e) => onChange(p.exerciseId, 'targetReps', e.target.value)} />
        </label>
        <label>
          <span>Weight (lb)</span>
          <input type="number" min="0" value={p.targetWeight} onChange={(e) => onChange(p.exerciseId, 'targetWeight', e.target.value)} />
        </label>
        <label>
          <span>Rest (s)</span>
          <input type="number" min="0" value={p.restSeconds} onChange={(e) => onChange(p.exerciseId, 'restSeconds', e.target.value)} />
        </label>
      </div>
    </div>
  );
}
