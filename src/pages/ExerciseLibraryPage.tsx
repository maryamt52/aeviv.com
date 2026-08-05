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
  isSampleData: boolean;
}

export function ExerciseLibraryPage() {
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => {
      api<{ exercises: Exercise[] }>(`/api/exercises${query ? `?q=${encodeURIComponent(query)}` : ''}`)
        .then((res) => setExercises(res.exercises))
        .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load exercises.'));
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">LIBRARY</span>
        <h1>Exercise library</h1>
      </header>

      <input
        type="search"
        placeholder="Search exercises…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search exercises"
        className="exercise-library-search"
      />

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {exercises === null && !error && <p className="empty-state">Loading…</p>}

      <ul className="exercise-library-list">
        {exercises?.map((ex) => (
          <li key={ex.id} className="panel exercise-library-item">
            <button
              type="button"
              className="exercise-library-item-header"
              onClick={() => setExpanded(expanded === ex.id ? null : ex.id)}
            >
              <span>{ex.name}</span>
              <span className="exercise-picker-muscles">{ex.primaryMuscles.join(', ')}</span>
            </button>
            {expanded === ex.id && (
              <div className="exercise-library-detail">
                {ex.isSampleData && (
                  <p className="sample-data-notice">Sample data — no licensed video provider integrated yet.</p>
                )}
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
