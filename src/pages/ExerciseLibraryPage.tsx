import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';

interface Exercise {
  id: string;
  name: string;
  instructions: string;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  difficulty: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  isSampleData: boolean;
}

const MUSCLE_OPTIONS = [
  'abdominals', 'biceps', 'calves', 'chest', 'forearms', 'glutes', 'hamstrings',
  'lats', 'lower back', 'middle back', 'neck', 'quadriceps', 'shoulders', 'traps', 'triceps',
];

const EQUIPMENT_OPTIONS = [
  'none', 'barbell', 'dumbbell', 'cable', 'machine', 'kettlebells', 'bands',
  'exercise ball', 'medicine ball', 'other',
];

export function ExerciseLibraryPage() {
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (muscle) params.set('muscle', muscle);
      if (equipment) params.set('equipment', equipment);
      const qs = params.toString();
      api<{ exercises: Exercise[] }>(`/api/exercises${qs ? `?${qs}` : ''}`)
        .then((res) => setExercises(res.exercises))
        .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load exercises.'));
    }, 200);
    return () => clearTimeout(handle);
  }, [query, muscle, equipment]);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">LIBRARY</span>
        <h1>Exercise library</h1>
      </header>

      <div className="exercise-library-filters">
        <input
          type="search"
          placeholder="Search exercises…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search exercises"
          className="exercise-library-search"
        />
        <select value={muscle} onChange={(e) => setMuscle(e.target.value)} aria-label="Filter by muscle">
          <option value="">All muscles</option>
          {MUSCLE_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label="Filter by equipment">
          <option value="">All equipment</option>
          {EQUIPMENT_OPTIONS.map((eq) => (
            <option key={eq} value={eq}>
              {eq}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {exercises === null && !error && <p className="empty-state">Loading…</p>}

      {exercises !== null && exercises.length === 0 && (
        <p className="empty-state">No exercises match those filters.</p>
      )}

      <ul className="exercise-library-list">
        {exercises?.map((ex) => (
          <li key={ex.id} className="panel exercise-library-item">
            <button
              type="button"
              className="exercise-library-item-header"
              onClick={() => setExpanded(expanded === ex.id ? null : ex.id)}
            >
              {ex.imageUrl && (
                <img src={ex.imageUrl} alt="" loading="lazy" className="exercise-library-thumb" />
              )}
              <span className="exercise-library-item-name">
                <strong>{ex.name}</strong>
                <span className="exercise-picker-muscles">{ex.primaryMuscles.join(', ')}</span>
              </span>
            </button>
            {expanded === ex.id && (
              <div className="exercise-library-detail">
                {ex.isSampleData && (
                  <p className="sample-data-notice">Sample data — no licensed video provider integrated yet.</p>
                )}
                {ex.imageUrl && <img src={ex.imageUrl} alt={ex.name} className="exercise-library-detail-image" />}
                <p>{ex.instructions}</p>
                <p className="panel-hint">
                  Equipment: {ex.equipment.join(', ') || 'none'} · Difficulty: {ex.difficulty ?? 'unspecified'}
                </p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
