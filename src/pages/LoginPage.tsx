import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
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

  // Forgot Password Modal State
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNotice, setForgotNotice] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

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
      setNotice('Verification link sent! Check your email inbox to verify your account.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  }

  async function handleForgotPassword(e: FormEvent) {
    e.preventDefault();
    setForgotError('');
    setForgotNotice('');
    if (!forgotEmail.trim()) {
      setForgotError('Please enter your email address.');
      return;
    }
    setForgotSubmitting(true);
    try {
      await fetch('/api/auth/reset-password-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      setForgotNotice(`Password reset instructions have been sent to ${forgotEmail}. Check your inbox!`);
    } catch (err) {
      setForgotError(err instanceof ApiError ? err.message : 'Unable to send password reset email.');
    } finally {
      setForgotSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      {showForgotModal ? (
        <form className="auth-card" onSubmit={handleForgotPassword} noValidate>
          <span className="eyebrow">ACCOUNT RECOVERY</span>
          <h1>Reset Your Password</h1>
          <p className="auth-subtitle">Enter your registered email address to receive a secure password reset link.</p>

          <label className="field">
            <span>Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="you@domain.com"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
            />
          </label>

          {forgotError && <p className="error-message" role="alert">{forgotError}</p>}
          {forgotNotice && <p className="success-message">{forgotNotice}</p>}

          <button type="submit" disabled={forgotSubmitting}>
            {forgotSubmitting ? 'Sending Link…' : 'Send Password Reset Link'}
          </button>

          <p className="auth-switch">
            Remembered your password?{' '}
            <button type="button" onClick={() => setShowForgotModal(false)} style={{ background: 'none', border: 'none', color: '#0d9488', fontWeight: 700, cursor: 'pointer' }}>
              Back to Log In
            </button>
          </p>
        </form>
      ) : (
        <form className="auth-card" onSubmit={handleSubmit} noValidate>
          <span className="eyebrow">AEVIV</span>
          <h1>Welcome Back</h1>
          <p className="auth-subtitle">Log in to access your coaching portal with Coach Mary.</p>

          <label className="field">
            <span>Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="you@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Password</span>
              <button
                type="button"
                onClick={() => { setForgotEmail(email); setShowForgotModal(true); }}
                style={{ background: 'none', border: 'none', color: '#0d9488', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
              >
                Forgot password?
              </button>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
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
            <button type="button" className="secondary" disabled={resending || !email} onClick={() => void handleResendVerification()} style={{ marginBottom: '16px' }}>
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </button>
          )}
          {notice && <p className="success-message">{notice}</p>}

          <button type="submit" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log In'}
          </button>
        </form>
      )}
    </main>
  );
}
