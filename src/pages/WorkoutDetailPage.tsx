import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../lib/api';
import { WorkoutTimer } from '../components/WorkoutTimer';
import { RestTimer } from '../components/RestTimer';

interface LoggedSet {
  id: string;
  setNumber: number;
  reps: number | null;
  weight: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  rpe: number | null;
  completed: boolean;
}

interface WorkoutExercise {
  id: string;
  exerciseId: string;
  orderIndex: number;
  groupId: string | null;
  groupType: 'superset' | 'circuit' | null;
  groupRounds: number | null;
  targetSets: number | null;
  targetReps: number | null;
  targetWeight: number | null;
  targetDurationSeconds: number | null;
  targetDistanceMeters: number | null;
  restSeconds: number | null;
  coachInstructions: string | null;
  exerciseName: string;
  exerciseInstructions: string;
  exerciseVideoUrl: string | null;
  exerciseSyncStatus: string;
  previousPerformance: {
    reps: number | null;
    weight: number | null;
    durationSeconds: number | null;
    distanceMeters: number | null;
    loggedAt: string;
  } | null;
  suggestedNext: {
    reps: number | null;
    weight: number | null;
    durationSeconds: number | null;
    reason: string;
  } | null;
  loggedSets: LoggedSet[];
}

interface WorkoutDetail {
  workout: {
    id: string;
    title: string;
    notes: string | null;
    scheduledAt: string;
    status: string;
  };
  exercises: WorkoutExercise[];
}

export function WorkoutDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<WorkoutDetail | null>(null);
  const [error, setError] = useState('');
  const [completing, setCompleting] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    api<WorkoutDetail>(`/api/client/workouts/${id}`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load this workout.'));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleComplete() {
    if (!id) return;
    setCompleting(true);
    try {
      await api(`/api/client/workouts/${id}/complete`, { method: 'POST' });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to mark this workout complete.');
    } finally {
      setCompleting(false);
    }
  }

  if (error) {
    return (
      <main className="dashboard-shell">
        <p className="error-message" role="alert">
          {error}
        </p>
        <button type="button" className="secondary" onClick={() => navigate(-1)}>
          Back
        </button>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="dashboard-shell">
        <p className="page-loading">Loading…</p>
      </main>
    );
  }

  const { workout, exercises } = data;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header workout-detail-header">
        <div>
          <span className="eyebrow">{new Date(workout.scheduledAt).toLocaleDateString()}</span>
          <h1>{workout.title}</h1>
          {workout.notes && <p className="panel-hint">{workout.notes}</p>}
        </div>
        {workout.status !== 'completed' && <WorkoutTimer />}
        {workout.status === 'completed' && <span className="workout-status-badge">Completed</span>}
      </header>

      {groupExercisesForDisplay(exercises).map((block) =>
        block.groupId ? (
          <section key={block.groupId} className="panel exercise-group">
            <div className="exercise-group-header">
              <strong>{block.groupType === 'circuit' ? 'Circuit' : 'Superset'}</strong>
              {block.groupRounds && <span className="exercise-target">{block.groupRounds} rounds</span>}
            </div>
            {block.items.map((ex) => (
              <ExerciseCard key={ex.id} exercise={ex} onLogged={load} bare />
            ))}
          </section>
        ) : (
          <ExerciseCard key={block.items[0].id} exercise={block.items[0]} onLogged={load} />
        ),
      )}

      {workout.status !== 'completed' && (
        <button type="button" onClick={handleComplete} disabled={completing}>
          {completing ? 'Finishing…' : 'Mark workout complete'}
        </button>
      )}
    </main>
  );
}

interface DisplayBlock {
  groupId: string | null;
  groupType: 'superset' | 'circuit' | null;
  groupRounds: number | null;
  items: WorkoutExercise[];
}

/** Groups consecutive same-groupId exercises together for rendering; ungrouped exercises stay standalone. */
function groupExercisesForDisplay(exercises: WorkoutExercise[]): DisplayBlock[] {
  const blocks: DisplayBlock[] = [];
  for (const ex of exercises) {
    const last = blocks[blocks.length - 1];
    if (ex.groupId && last?.groupId === ex.groupId) {
      last.items.push(ex);
    } else {
      blocks.push({ groupId: ex.groupId, groupType: ex.groupType, groupRounds: ex.groupRounds, items: [ex] });
    }
  }
  return blocks;
}

function formatPrevious(p: WorkoutExercise['previousPerformance']): string {
  if (!p) return 'No previous data yet.';
  const parts: string[] = [];
  if (p.reps != null) parts.push(`${p.reps} reps`);
  if (p.weight != null) parts.push(`${p.weight} lb`);
  if (p.durationSeconds != null) parts.push(`${p.durationSeconds}s`);
  if (p.distanceMeters != null) parts.push(`${p.distanceMeters}m`);
  return parts.length > 0 ? `Last time: ${parts.join(' · ')}` : 'No previous data yet.';
}

function ExerciseCard({
  exercise,
  onLogged,
  bare = false,
}: {
  exercise: WorkoutExercise;
  onLogged: () => void;
  bare?: boolean;
}) {
  const [showInstructions, setShowInstructions] = useState(false);
  const suggestion = exercise.suggestedNext;
  const [reps, setReps] = useState((suggestion?.reps ?? exercise.targetReps)?.toString() ?? '');
  const [weight, setWeight] = useState((suggestion?.weight ?? exercise.targetWeight)?.toString() ?? '');
  const [duration, setDuration] = useState(
    (suggestion?.durationSeconds ?? exercise.targetDurationSeconds)?.toString() ?? '',
  );
  const [rpe, setRpe] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [logError, setLogError] = useState('');

  const nextSetNumber = exercise.loggedSets.length + 1;
  const targetSets = exercise.targetSets ?? 1;
  const allSetsLogged = exercise.loggedSets.length >= targetSets;

  async function handleLogSet(e: FormEvent) {
    e.preventDefault();
    setLogError('');
    setSubmitting(true);
    try {
      await api(`/api/client/workout-exercises/${exercise.id}/sets`, {
        method: 'POST',
        body: JSON.stringify({
          setNumber: nextSetNumber,
          reps: reps ? Number(reps) : undefined,
          weight: weight ? Number(weight) : undefined,
          durationSeconds: duration ? Number(duration) : undefined,
          rpe: rpe ? Number(rpe) : undefined,
          notes: notes || undefined,
          completed: true,
        }),
      });
      setNotes('');
      onLogged();
    } catch (err) {
      setLogError(err instanceof ApiError ? err.message : 'Unable to log that set.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={bare ? 'exercise-card exercise-card-bare' : 'panel exercise-card'}>
      <div className="exercise-card-header">
        <h2>{exercise.exerciseName}</h2>
        <span className="exercise-target">
          {[
            exercise.targetSets && `${exercise.targetSets} sets`,
            exercise.targetReps && `${exercise.targetReps} reps`,
            exercise.targetWeight != null && `${exercise.targetWeight} lb`,
            exercise.targetDurationSeconds && `${exercise.targetDurationSeconds}s`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>

      {exercise.exerciseSyncStatus === 'sample' && (
        <p className="sample-data-notice">Sample exercise data — no licensed video provider integrated yet.</p>
      )}

      {exercise.coachInstructions && <p className="coach-instructions">Coach note: {exercise.coachInstructions}</p>}

      <button type="button" className="secondary link-button" onClick={() => setShowInstructions((s) => !s)}>
        {showInstructions ? 'Hide instructions' : 'How to do this exercise'}
      </button>
      {showInstructions && <p className="exercise-instructions">{exercise.exerciseInstructions}</p>}

      <p className="previous-performance">{formatPrevious(exercise.previousPerformance)}</p>
      {suggestion && <p className="progression-suggestion">Suggested: {suggestion.reason}</p>}

      {exercise.loggedSets.length > 0 && (
        <table className="set-log-table">
          <thead>
            <tr>
              <th>Set</th>
              <th>Reps</th>
              <th>Weight</th>
              <th>RPE</th>
            </tr>
          </thead>
          <tbody>
            {exercise.loggedSets.map((s) => (
              <tr key={s.id}>
                <td>{s.setNumber}</td>
                <td>{s.reps ?? '—'}</td>
                <td>{s.weight ?? '—'}</td>
                <td>{s.rpe ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {!allSetsLogged ? (
        <form className="set-log-form" onSubmit={handleLogSet}>
          <span className="set-log-form-label">Set {nextSetNumber} of {targetSets}</span>
          <div className="set-log-inputs">
            <label>
              <span>Reps</span>
              <input type="number" min="0" value={reps} onChange={(e) => setReps(e.target.value)} />
            </label>
            <label>
              <span>Weight (lb)</span>
              <input type="number" min="0" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </label>
            <label>
              <span>Duration (s)</span>
              <input type="number" min="0" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </label>
            <label>
              <span>RPE</span>
              <input type="number" min="1" max="10" value={rpe} onChange={(e) => setRpe(e.target.value)} />
            </label>
          </div>
          <label className="set-log-notes">
            <span>Notes</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </label>
          {logError && (
            <p className="error-message" role="alert">
              {logError}
            </p>
          )}
          <button type="submit" disabled={submitting}>
            {submitting ? 'Logging…' : `Log set ${nextSetNumber}`}
          </button>
        </form>
      ) : (
        <p className="empty-state">All sets logged for this exercise.</p>
      )}

      {exercise.restSeconds ? <RestTimer defaultSeconds={exercise.restSeconds} /> : null}
    </section>
  );
}
