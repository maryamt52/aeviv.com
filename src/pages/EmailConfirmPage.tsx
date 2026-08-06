import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { ApiError, useAuth } from '../auth/AuthContext';

function parseHash(hash: string) {
  return new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
}

export function EmailConfirmPage() {
  const { confirmEmail, status, user } = useAuth();
  const location = useLocation();
  const [state, setState] = useState<'checking' | 'success' | 'error'>('checking');
  const [message, setMessage] = useState('Verifying your email...');

  const payload = useMemo(() => {
    const query = new URLSearchParams(location.search);
    const hash = parseHash(location.hash);
    return {
      tokenHash: query.get('token_hash') ?? undefined,
      type: query.get('type') ?? undefined,
      accessToken: hash.get('access_token') ?? undefined,
      refreshToken: hash.get('refresh_token') ?? undefined,
    };
  }, [location.hash, location.search]);

  useEffect(() => {
    let cancelled = false;
    confirmEmail(payload)
      .then(() => {
        if (cancelled) return;
        setState('success');
        setMessage('Your email is verified. Opening your dashboard...');
      })
      .catch((err) => {
        if (cancelled) return;
        setState('error');
        setMessage(err instanceof ApiError ? err.message : 'Verification link is invalid or expired.');
      });
    return () => {
      cancelled = true;
    };
  }, [confirmEmail, payload]);

  if (state === 'success' && status === 'authenticated' && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="eyebrow">EMAIL VERIFICATION</span>
        <h1>{state === 'error' ? 'Verification failed' : 'Checking your email'}</h1>
        <p className={state === 'error' ? 'error-message' : 'success-message'}>{message}</p>
        {state === 'error' && (
          <p className="auth-switch">
            Need a new link? <Link to="/login">Return to login</Link>
          </p>
        )}
      </section>
    </main>
  );
}
