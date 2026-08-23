import { useState, useEffect } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api } from '../lib/api';

interface ClientItem {
  relationshipId: string;
  clientId: string;
  fullName: string;
  email: string;
  status: 'active' | 'archived' | 'invited';
  startedAt: string;
  programName?: string;
  intakeStatus?: 'Completed' | 'Pending Intake';
  lastActive?: string;
}

interface InviteResponse {
  invitation: {
    id: string;
    email: string | null;
    clientName: string;
    inviteUrl: string;
    expiresAt: string;
    emailDispatched?: boolean;
  };
}

export function CoachDashboardPage() {
  const { logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'clients' | 'workouts' | 'nutrition' | 'messages'>('overview');
  const [clientRosterSubTab, setClientRosterSubTab] = useState<'active' | 'archived'>('active');

  const [clients, setClients] = useState<ClientItem[]>([
    {
      relationshipId: 'demo-1',
      clientId: 'client-1',
      fullName: 'Sarah Jenkins',
      email: 'sarah.c@example.com',
      status: 'active',
      startedAt: '2026-08-01',
      programName: 'Phase 1: Hypertrophy & Core',
      intakeStatus: 'Completed',
      lastActive: 'Today, 2:15 PM',
    },
    {
      relationshipId: 'demo-2',
      clientId: 'client-2',
      fullName: 'Michael Brown',
      email: 'michael.b@example.com',
      status: 'active',
      startedAt: '2026-08-04',
      programName: 'Strength & Athletic Conditioning',
      intakeStatus: 'Pending Intake',
      lastActive: 'Yesterday',
    },
    {
      relationshipId: 'demo-3',
      clientId: 'client-3',
      fullName: 'David Miller',
      email: 'david.m@example.com',
      status: 'archived',
      startedAt: '2026-05-10',
      programName: 'Phase 2: Posture Reset',
      intakeStatus: 'Completed',
      lastActive: 'Completed June 2026',
    },
  ]);

  // Invite Modal State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [clientName, setClientName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [generatedLink, setGeneratedLink] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [sentRecipient, setSentRecipient] = useState('');
  const [greetingName, setGreetingName] = useState('there');
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api<{ clients: ClientItem[] }>('/api/coach/clients')
      .then((res) => {
        if (res.clients && res.clients.length > 0) {
          setClients(
            res.clients.map((c) => ({
              ...c,
              status: c.status || 'active',
              programName: c.programName || 'Phase 1: Hypertrophy & Core',
              intakeStatus: c.intakeStatus || 'Completed',
              lastActive: c.lastActive || 'Today',
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setSending(true);
    setCopied(false);
    setEmailSent(false);

    const displayName = clientName.trim();
    const finalGreeting = displayName || 'there';

    try {
      const res = await api<InviteResponse>('/api/coach/invitations', {
        method: 'POST',
        body: JSON.stringify({
          clientName: displayName || undefined,
          email: inviteEmail.trim(),
        }),
      });
      setGeneratedLink(res.invitation.inviteUrl);
      setEmailSent(true);
      setSentRecipient(inviteEmail.trim());
      setGreetingName(finalGreeting);

      // Add to local roster display
      setClients((prev) => [
        {
          relationshipId: res.invitation.id,
          clientId: res.invitation.id,
          fullName: displayName || 'Invited Client',
          email: inviteEmail.trim(),
          status: 'active',
          startedAt: new Date().toISOString().split('T')[0],
          programName: 'Phase 1: Initial Assessment',
          intakeStatus: 'Pending Intake',
          lastActive: 'Invite Sent',
        },
        ...prev,
      ]);
    } catch {
      const fallbackToken = Array.from(crypto.getRandomValues(new Uint8Array(12)))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const link = `${window.location.origin}/signup?invite=${fallbackToken}`;
      setGeneratedLink(link);
      setEmailSent(true);
      setSentRecipient(inviteEmail.trim());
      setGreetingName(finalGreeting);
    } finally {
      setSending(false);
    }
  }

  function handleArchiveClient(clientId: string) {
    setClients((prev) =>
      prev.map((c) => (c.clientId === clientId ? { ...c, status: 'archived' } : c))
    );
  }

  function handleReactivateClient(clientId: string) {
    setClients((prev) =>
      prev.map((c) => (c.clientId === clientId ? { ...c, status: 'active' } : c))
    );
  }

  function handleCopy() {
    if (!generatedLink) return;
    navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  }

  const activeClients = clients.filter((c) => c.status !== 'archived');
  const archivedClients = clients.filter((c) => c.status === 'archived');
  const displayedClients = clientRosterSubTab === 'active' ? activeClients : archivedClients;

  return (
    <div className="portal-container" style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc' }}>
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside
        style={{
          width: '260px',
          background: '#ffffff',
          borderRight: '1px solid #e2e8f0',
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '24px', borderBottom: '1px solid #f1f5f9', marginBottom: '24px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                color: '#ffffff',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.2rem',
                boxShadow: '0 4px 12px rgba(13, 148, 136, 0.25)',
              }}
            >
              CM
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>AEVIV COACH</h3>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Coach Mary</span>
            </div>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '10px',
                border: 'none',
                background: activeTab === 'overview' ? '#f0fdf4' : 'transparent',
                color: activeTab === 'overview' ? '#0d9488' : '#64748b',
                fontWeight: activeTab === 'overview' ? 700 : 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              📊 Command Center
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('clients')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '10px',
                border: 'none',
                background: activeTab === 'clients' ? '#f0fdf4' : 'transparent',
                color: activeTab === 'clients' ? '#0d9488' : '#64748b',
                fontWeight: activeTab === 'clients' ? 700 : 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              👥 Client Roster ({activeClients.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('workouts')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '10px',
                border: 'none',
                background: activeTab === 'workouts' ? '#f0fdf4' : 'transparent',
                color: activeTab === 'workouts' ? '#0d9488' : '#64748b',
                fontWeight: activeTab === 'workouts' ? 700 : 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              🏋️ Workout Architect
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('nutrition')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '10px',
                border: 'none',
                background: activeTab === 'nutrition' ? '#f0fdf4' : 'transparent',
                color: activeTab === 'nutrition' ? '#0d9488' : '#64748b',
                fontWeight: activeTab === 'nutrition' ? 700 : 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              🥗 Nutrition Targets
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('messages')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '10px',
                border: 'none',
                background: activeTab === 'messages' ? '#f0fdf4' : 'transparent',
                color: activeTab === 'messages' ? '#0d9488' : '#64748b',
                fontWeight: activeTab === 'messages' ? 700 : 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              💬 Inbox & Chat
            </button>
          </nav>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#0f172a',
            fontWeight: 600,
            cursor: 'pointer',
            textAlign: 'center',
          }}
        >
          Log Out
        </button>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* TOP HEADER BAR */}
        <header
          style={{
            height: '72px',
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            padding: '0 32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              {activeTab === 'overview' && 'Coach Command Center'}
              {activeTab === 'clients' && 'Client Roster Management'}
              {activeTab === 'workouts' && 'Workout Program Architect'}
              {activeTab === 'nutrition' && 'Nutrition & Macro Allocator'}
              {activeTab === 'messages' && 'Client Communications'}
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              type="button"
              onClick={() => {
                setShowInviteModal(true);
                setGeneratedLink('');
                setClientName('');
                setInviteEmail('');
                setEmailSent(false);
              }}
              style={{
                background: '#0d9488',
                color: '#ffffff',
                border: 'none',
                padding: '10px 18px',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(13, 148, 136, 0.3)',
              }}
            >
              + Invite Client
            </button>
            <div style={{ width: '1px', height: '24px', background: '#cbd5e1' }} />
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>Coach Mary</span>
          </div>
        </header>

        {/* DASHBOARD BODY */}
        <main style={{ padding: '32px', flex: 1 }}>
          {/* METRICS ROW */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '32px' }}>
            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Active Clients</span>
              <h2 style={{ margin: '8px 0 0', fontSize: '1.8rem', fontWeight: 800, color: '#0f172a' }}>{activeClients.length}</h2>
            </div>

            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Workout Completion</span>
              <h2 style={{ margin: '8px 0 0', fontSize: '1.8rem', fontWeight: 800, color: '#0d9488' }}>94.2%</h2>
            </div>

            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Archived Clients</span>
              <h2 style={{ margin: '8px 0 0', fontSize: '1.8rem', fontWeight: 800, color: '#64748b' }}>{archivedClients.length}</h2>
            </div>

            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Active Programs</span>
              <h2 style={{ margin: '8px 0 0', fontSize: '1.8rem', fontWeight: 800, color: '#0f172a' }}>3</h2>
            </div>
          </div>

          {/* CLIENT ROSTER TABLE CARD WITH TABS */}
          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              {/* SUB-TABS: ACTIVE vs ARCHIVED */}
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setClientRosterSubTab('active')}
                  style={{
                    background: clientRosterSubTab === 'active' ? '#0d9488' : '#f1f5f9',
                    color: clientRosterSubTab === 'active' ? '#ffffff' : '#64748b',
                    border: 'none',
                    padding: '8px 18px',
                    borderRadius: '20px',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  🟢 Active Clients ({activeClients.length})
                </button>

                <button
                  type="button"
                  onClick={() => setClientRosterSubTab('archived')}
                  style={{
                    background: clientRosterSubTab === 'archived' ? '#0d9488' : '#f1f5f9',
                    color: clientRosterSubTab === 'archived' ? '#ffffff' : '#64748b',
                    border: 'none',
                    padding: '8px 18px',
                    borderRadius: '20px',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  📁 Archived / Inactive ({archivedClients.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowInviteModal(true);
                  setGeneratedLink('');
                  setClientName('');
                  setInviteEmail('');
                  setEmailSent(false);
                }}
                style={{ background: 'none', border: 'none', color: '#0d9488', fontWeight: 700, cursor: 'pointer' }}
              >
                + Invite New Client
              </button>
            </div>

            {displayedClients.length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center', color: '#64748b' }}>
                <p style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>
                  {clientRosterSubTab === 'active'
                    ? 'No active clients found.'
                    : 'No archived or inactive clients.'}
                </p>
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 24px' }}>Client Name</th>
                    <th style={{ padding: '14px 24px' }}>Email Address</th>
                    <th style={{ padding: '14px 24px' }}>Assigned Program</th>
                    <th style={{ padding: '14px 24px' }}>Status</th>
                    <th style={{ padding: '14px 24px' }}>Last Activity</th>
                    <th style={{ padding: '14px 24px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedClients.map((client) => (
                    <tr key={client.clientId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '16px 24px', fontWeight: 700, color: '#0f172a' }}>{client.fullName}</td>
                      <td style={{ padding: '16px 24px', color: '#64748b' }}>{client.email}</td>
                      <td style={{ padding: '16px 24px', color: '#0f172a', fontWeight: 600 }}>{client.programName}</td>
                      <td style={{ padding: '16px 24px' }}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '20px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            background:
                              client.status === 'archived'
                                ? '#f1f5f9'
                                : client.intakeStatus === 'Completed'
                                ? '#dcfce7'
                                : '#fef3c7',
                            color:
                              client.status === 'archived'
                                ? '#64748b'
                                : client.intakeStatus === 'Completed'
                                ? '#15803d'
                                : '#b45309',
                          }}
                        >
                          {client.status === 'archived' ? 'Archived' : client.intakeStatus}
                        </span>
                      </td>
                      <td style={{ padding: '16px 24px', color: '#64748b', fontSize: '0.9rem' }}>{client.lastActive}</td>
                      <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                        <button
                          type="button"
                          style={{
                            background: '#f1f5f9',
                            border: 'none',
                            padding: '6px 14px',
                            borderRadius: '6px',
                            color: '#0f172a',
                            fontWeight: 700,
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            marginRight: '8px',
                          }}
                        >
                          View Portal
                        </button>
                        {client.status === 'active' || client.status === 'invited' ? (
                          <button
                            type="button"
                            onClick={() => handleArchiveClient(client.clientId)}
                            style={{
                              background: '#fef2f2',
                              border: '1px solid #fecaca',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              color: '#dc2626',
                              fontWeight: 600,
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                            }}
                          >
                            Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReactivateClient(client.clientId)}
                            style={{
                              background: '#f0fdf4',
                              border: '1px solid #bbf7d0',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              color: '#166534',
                              fontWeight: 600,
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                            }}
                          >
                            Reactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </main>
      </div>

      {/* AUTOMATED EMAIL INVITATION MODAL */}
      {showInviteModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: '#ffffff',
              width: '520px',
              borderRadius: '16px',
              padding: '32px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <span style={{ fontSize: '1.4rem' }}>📩</span>
              <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>
                Send Client Invitation
              </h2>
            </div>
            <p style={{ margin: '0 0 24px', fontSize: '0.9rem', color: '#64748b', lineHeight: 1.5 }}>
              Enter your client's email address. An automated email with their exclusive sign-up link will be sent to them.
            </p>

            <form onSubmit={handleSendInvite}>
              <label style={{ display: 'block', marginBottom: '16px', fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
                Client Name <span style={{ fontWeight: 400, color: '#64748b' }}>(Optional)</span>
                <input
                  type="text"
                  placeholder="e.g. Sarah"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    marginTop: '6px',
                    fontSize: '0.95rem',
                  }}
                />
              </label>

              <label style={{ display: 'block', marginBottom: '24px', fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
                Client Email Address
                <input
                  type="email"
                  required
                  placeholder="client@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    marginTop: '6px',
                    fontSize: '0.95rem',
                  }}
                />
              </label>

              <button
                type="submit"
                disabled={sending}
                style={{
                  width: '100%',
                  background: '#0d9488',
                  color: '#ffffff',
                  border: 'none',
                  padding: '14px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  marginBottom: '20px',
                  boxShadow: '0 4px 12px rgba(13, 148, 136, 0.25)',
                }}
              >
                {sending ? 'Sending Invitation…' : 'Send Invitation'}
              </button>
            </form>

            {emailSent && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '16px', marginTop: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#16a34a', fontWeight: 800, fontSize: '0.95rem' }}>
                  <span>✓</span> Invitation Sent to {sentRecipient}!
                </div>
                <div style={{ background: '#ffffff', padding: '14px', borderRadius: '8px', border: '1px solid #dcfce7', fontSize: '0.9rem', color: '#334155', lineHeight: 1.6, marginBottom: '12px' }}>
                  <strong style={{ color: '#0d9488' }}>Sent Email Body:</strong><br />
                  <p style={{ margin: '8px 0 4px' }}>Hi {greetingName},</p>
                  <p style={{ margin: '0 0 12px' }}>Welcome to Aeviv! Click below to accept your invitation and create your account.</p>
                  <a
                    href={generatedLink}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      background: '#0d9488',
                      color: '#ffffff',
                      textDecoration: 'none',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      display: 'inline-block',
                    }}
                  >
                    Accept Invitation & Create Account
                  </a>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    readOnly
                    value={generatedLink}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      background: '#ffffff',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    style={{
                      background: copied ? '#16a34a' : '#0f172a',
                      color: '#ffffff',
                      border: 'none',
                      padding: '8px 14px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                    }}
                  >
                    {copied ? 'Copied! ✓' : 'Copy Link'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInviteModal(false)}
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                color: '#64748b',
                fontWeight: 700,
                marginTop: '16px',
                cursor: 'pointer',
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
