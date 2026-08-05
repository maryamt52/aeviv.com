import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError } from '../lib/api';

interface HistoryWorkout {
  id: string;
  title: string;
  scheduledAt: string;
  completedAt: string | null;
}

export function WorkoutHistoryPage() {
  const [workouts, setWorkouts] = useState<HistoryWorkout[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ workouts: HistoryWorkout[] }>('/api/client/workouts/history')
      .then((res) => setWorkouts(res.workouts))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load your history.'));
  }, []);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">HISTORY</span>
        <h1>Completed workouts</h1>
      </header>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {workouts === null && !error && <p className="empty-state">Loading…</p>}

      {workouts !== null && workouts.length === 0 && (
        <p className="empty-state">No completed workouts yet — finish one and it'll show up here.</p>
      )}

      {workouts && workouts.length > 0 && (
        <ul className="client-list">
          {workouts.map((w) => (
            <li key={w.id} className="client-row">
              <div>
                <strong>{w.title}</strong>
                <span className="client-email">Scheduled {new Date(w.scheduledAt).toLocaleDateString()}</span>
              </div>
              <span className="client-since">
                <Link to={`/workouts/${w.id}`}>View →</Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
