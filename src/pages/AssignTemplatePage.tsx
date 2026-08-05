import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../lib/api';

interface Client {
  relationshipId: string;
  clientId: string;
  fullName: string;
  email: string;
}

interface TemplateDetail {
  template: { id: string; name: string };
  exercises: Array<{ id: string; exerciseName: string; groupType: string | null }>;
}

export function AssignTemplatePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<TemplateDetail | null>(null);
  const [clients, setClients] = useState<Client[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (!id) return;
    api<TemplateDetail>(`/api/coach/templates/${id}`).then(setDetail).catch(() => setDetail(null));
    api<{ clients: Client[] }>('/api/coach/clients')
      .then((res) => setClients(res.clients))
      .catch(() => setClients([]));
  }, [id]);

  function toggle(clientId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(clientId)) next.delete(clientId);
      else next.add(clientId);
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (selected.size === 0) return setError('Choose at least one client.');
    if (!date) return setError('Choose a date.');
    if (!id) return;

    const scheduledAt = new Date(`${date}T${time}:00`).toISOString();
    setSubmitting(true);
    try {
      const res = await api<{ workoutIds: string[] }>(`/api/coach/templates/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ clientIds: [...selected], scheduledAt }),
      });
      setDone(res.workoutIds.length);
      setTimeout(() => navigate('/dashboard'), 1200);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to assign this template.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!detail) {
    return (
      <main className="dashboard-shell">
        <p className="page-loading">Loading…</p>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">COACH</span>
        <h1>Assign "{detail.template.name}"</h1>
      </header>

      <section className="panel">
        <h2>What's in this template</h2>
        <ul className="template-preview-list">
          {detail.exercises.map((ex) => (
            <li key={ex.id}>
              {ex.exerciseName}
              {ex.groupType && <span className="exercise-target"> · {ex.groupType}</span>}
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={handleSubmit}>
        <section className="panel">
          <h2>Clients</h2>
          {clients?.length === 0 && <p className="empty-state">You have no clients yet.</p>}
          <ul className="client-checkbox-list">
            {clients?.map((c) => (
              <li key={c.clientId}>
                <label className="checkbox-field">
                  <input type="checkbox" checked={selected.has(c.clientId)} onChange={() => toggle(c.clientId)} />
                  <span>
                    {c.fullName} ({c.email})
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>When</h2>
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

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        {done > 0 && <p className="empty-state">Assigned to {done} client{done > 1 ? 's' : ''}.</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Assigning…' : `Assign to ${selected.size || ''} client${selected.size === 1 ? '' : 's'}`}
        </button>
      </form>
    </main>
  );
}
