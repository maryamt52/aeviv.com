import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth, ApiError, type Role } from '../auth/AuthContext';

export function SignupPage() {
  const { signup, status, user } = useAuth();
  const [searchParams] = useSearchParams();
  const invitationToken = searchParams.get('invite') ?? undefined;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<Extract<Role, 'client' | 'coach'>>(
    invitationToken ? 'client' : 'coach',
  );
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [error, setError] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated' && user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await signup({ email, password, fullName, role, invitationToken, termsAccepted, privacyConsent });
      setVerificationEmail(result.email);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      {verificationEmail ? (
        <section className="auth-card">
          <span className="eyebrow">VERIFY EMAIL</span>
          <h1>Check your inbox</h1>
          <p className="auth-subtitle">
            We sent a verification link to {verificationEmail}. Verify your email before logging in.
          </p>
          <p className="success-message">Your account is created, but it is not active until email verification is complete.</p>
          <p className="auth-switch">
            Already verified? <Link to="/login">Log in</Link>
          </p>
        </section>
      ) : (
        <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <span className="eyebrow">AEVIV</span>
        <h1>{invitationToken ? 'Accept your coaching invitation' : 'Create your coach account'}</h1>
        <p className="auth-subtitle">
          {invitationToken
            ? 'Complete your account, then your intake forms come first.'
            : 'Client accounts are created from coach invitation links.'}
        </p>

        {invitationToken ? (
          <div className="invite-note">
            Client invitation detected. Your account will be linked to your coach.
          </div>
        ) : (
          <div className="role-toggle" role="radiogroup" aria-label="Account type">
            <button
              type="button"
              role="radio"
              aria-checked={role === 'coach'}
              className={role === 'coach' ? 'active' : ''}
              onClick={() => setRole('coach')}
            >
              I'm a coach
            </button>
          </div>
        )}

        <label className="field">
          <span>Full name</span>
          <input
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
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
      )}
    </main>
  );
}
