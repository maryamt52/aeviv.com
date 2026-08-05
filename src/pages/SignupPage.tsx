import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth, ApiError } from '../auth/AuthContext';
import { api } from '../lib/api';

interface InvitationInfo {
  email: string;
  role: 'client' | 'coach';
}

/**
 * Aeviv is invite-only for both roles — there is no open signup form and no
 * client-chosen role. This page requires a valid ?invite= token (given out
 * by a coach, or by whoever holds the coach bootstrap code) and resolves it
 * to the email/role before showing any form at all.
 */
export function SignupPage() {
  const { signup, status, user } = useAuth();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite') ?? '';

  const [invitation, setInvitation] = useState<InvitationInfo | null | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState('');

  useEffect(() => {
    if (!inviteToken) {
      setInvitation(null);
      return;
    }
    api<InvitationInfo>(`/api/invitations/${encodeURIComponent(inviteToken)}`)
      .then(setInvitation)
      .catch(() => setInvitation(null));
  }, [inviteToken]);

  if (status === 'authenticated' && user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await signup({ inviteToken, password, fullName, termsAccepted, privacyConsent });
      if (result.devVerificationUrl) {
        // Development-only affordance — there is no email provider wired up
        // yet (Milestone 8), so this is how the verification flow can be
        // tested at all right now. Never present in preview/production.
        setVerificationNotice(result.devVerificationUrl);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  }

  if (invitation === undefined) {
    return (
      <main className="auth-shell">
        <p className="page-loading">Loading…</p>
      </main>
    );
  }

  if (invitation === null) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <span className="eyebrow">AEVIV</span>
          <h1>Invite-only</h1>
          <p className="auth-subtitle">
            Aeviv doesn't have open sign-up. This link is missing, invalid, or has expired — ask your coach
            for a new invitation.
          </p>
          <p className="auth-switch">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </main>
    );
  }

  if (verificationNotice) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <span className="eyebrow">AEVIV</span>
          <h1>Verify your email</h1>
          <p className="auth-subtitle">
            Your account is created. Email delivery isn't wired up yet, so here's your verification link
            directly (development only):
          </p>
          <p className="dev-verification-link">
            <a href={verificationNotice}>{verificationNotice}</a>
          </p>
          <Link to="/dashboard" className="today-card-cta">
            Continue to dashboard →
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <span className="eyebrow">AEVIV</span>
        <h1>Create your account</h1>
        <p className="auth-subtitle">
          You're signing up as a <strong>{invitation.role}</strong> ({invitation.email}).
        </p>

        <label className="field">
          <span>Full name</span>
          <input required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <small>First and last name.</small>
        </label>

        <label className="field">
          <span>Password</span>
          <input
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <small>At least 10 characters.</small>
        </label>

        <label className="checkbox-field">
          <input
            type="checkbox"
            required
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
          />
          <span>I agree to the Terms of Service.</span>
        </label>

        <label className="checkbox-field">
          <input
            type="checkbox"
            required
            checked={privacyConsent}
            onChange={(e) => setPrivacyConsent(e.target.checked)}
          />
          <span>I agree to the Privacy Policy and consent to my data being processed as described.</span>
        </label>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </main>
  );
}
