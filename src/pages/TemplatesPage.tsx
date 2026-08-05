import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError } from '../lib/api';

interface WorkoutTemplate {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export function TemplatesPage() {
  const [templates, setTemplates] = useState<WorkoutTemplate[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ templates: WorkoutTemplate[] }>('/api/coach/templates')
      .then((res) => setTemplates(res.templates))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load templates.'));
  }, []);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">COACH</span>
        <h1>Workout templates</h1>
      </header>

      <div className="panel-heading-row">
        <Link to="/coach/templates/new" className="today-card-cta">
          + New template
        </Link>
      </div>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {templates === null && !error && <p className="empty-state">Loading…</p>}

      {templates !== null && templates.length === 0 && (
        <p className="empty-state">No templates yet — create one to assign the same workout to multiple clients.</p>
      )}

      {templates && templates.length > 0 && (
        <ul className="client-list">
          {templates.map((t) => (
            <li key={t.id} className="client-row">
              <div>
                <strong>{t.name}</strong>
                {t.description && <span className="client-email">{t.description}</span>}
              </div>
              <span className="client-since">
                <Link to={`/coach/templates/${t.id}/assign`}>Assign →</Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
