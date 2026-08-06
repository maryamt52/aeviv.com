import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth, ApiError } from '../auth/AuthContext';

export function LoginPage() {
  const { login, resendVerification, status, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  if (status === 'authenticated' && user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setNeedsVerification(false);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Unable to log in.';
      setError(message);
      if (err instanceof ApiError && err.status === 403) setNeedsVerification(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    setError('');
    setNotice('');
    setResending(true);
    try {
      await resendVerification(email);
      setNotice('If this account is still unverified, a new verification link has been sent.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <span className="eyebrow">AEVIV</span>
        <h1>Welcome back</h1>
        <p className="auth-subtitle">Log in to continue your coaching.</p>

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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        {needsVerification && (
          <button type="button" className="secondary" disabled={resending || !email} onClick={() => void handleResendVerification()}>
            {resending ? 'Sending...' : 'Resend verification email'}
          </button>
        )}
        {notice && <p className="success-message">{notice}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>

        <p className="auth-switch">
          New to Aeviv? <Link to="/signup">Create an account</Link>
        </p>
      </form>
    </main>
  );
}
