import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, ApiError } from '../lib/api';

interface CoachClient {
  relationshipId: string;
  status: string;
  startedAt: string;
  clientId: string;
  email: string;
  fullName: string;
}

export function CoachDashboardPage() {
  const [clients, setClients] = useState<CoachClient[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteUrl, setInviteUrl] = useState('');

  const [addEmail, setAddEmail] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);

  const loadClients = useCallback(() => {
    api<{ clients: CoachClient[] }>('/api/coach/clients')
      .then((res) => setClients(res.clients))
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Unable to load clients.'));
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setInviteError('');
    setInviteUrl('');
    setInviting(true);
    try {
      const res = await api<{ inviteUrl: string }>('/api/coach/invitations', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail }),
      });
      setInviteUrl(res.inviteUrl);
      setInviteEmail('');
    } catch (err) {
      setInviteError(err instanceof ApiError ? err.message : 'Unable to create an invitation.');
    } finally {
      setInviting(false);
    }
  }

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

  const filtered =
    clients?.filter((c) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return c.fullName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
    }) ?? null;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">COACH DASHBOARD</span>
        <h1>Your clients</h1>
      </header>

      <section className="panel" aria-label="Invite a client">
        <h2>Invite a new client</h2>
        <p className="panel-hint">
          Aeviv is invite-only — this creates a one-time signup link for that email. There's no email
          delivery wired up yet, so copy the link and send it to them yourself for now.
        </p>
        <form className="inline-form" onSubmit={handleInvite}>
          <input
            type="email"
            required
            placeholder="newclient@example.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            aria-label="Client email to invite"
          />
          <button type="submit" disabled={inviting}>
            {inviting ? 'Creating invite…' : 'Create invite link'}
          </button>
        </form>
        {inviteError && (
          <p className="error-message" role="alert">
            {inviteError}
          </p>
        )}
        {inviteUrl && (
          <p className="dev-verification-link">
            <a href={inviteUrl}>{inviteUrl}</a>
          </p>
        )}
      </section>

      <section className="panel" aria-label="Add an existing client">
        <h2>Or attach an existing account</h2>
        <p className="panel-hint">
          If this client already has an Aeviv account from before invitations were required, attach them
          by email instead.
        </p>
        <form className="inline-form" onSubmit={handleAddClient}>
          <input
            type="email"
            required
            placeholder="client@example.com"
            value={addEmail}
            onChange={(e) => setAddEmail(e.target.value)}
            aria-label="Existing client email"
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
          <p className="empty-state">No clients yet. Send an invite above to add your first one.</p>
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
                  {' · '}
                  <Link to={`/coach/assign?clientId=${c.clientId}`}>Assign workout →</Link>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
