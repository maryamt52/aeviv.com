import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth, ApiError } from '../auth/AuthContext';

export function SignupPage() {
  const { signup, status, user } = useAuth();
  const [searchParams] = useSearchParams();
  const invitationToken = searchParams.get('invite') ?? undefined;

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [error, setError] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Password Criteria Validation
  const hasMinLength = password.length >= 10;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const isPasswordValid = hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;

  if (status === 'authenticated' && user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!invitationToken) {
      setError('Client registrations are strictly by invitation. Please use the personal link sent by Coach Mary.');
      return;
    }
    if (firstName.trim().length < 2) {
      setError('First name must be at least 2 characters.');
      return;
    }
    if (lastName.trim().length < 2) {
      setError('Last name must be at least 2 characters.');
      return;
    }
    if (!phone.trim()) {
      setError('Phone number is required for client registration.');
      return;
    }
    if (!isPasswordValid) {
      setError('Password does not meet all security criteria.');
      return;
    }

    setSubmitting(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      const result = await signup({
        email,
        password,
        fullName,
        role: 'client',
        invitationToken,
        termsAccepted,
        privacyConsent,
      });
      setVerificationEmail(result.email);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  }

  // Strictly Block Public Signups without an Invitation Token
  if (!invitationToken) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <span className="eyebrow">EXCLUSIVE COACHING ACCESS</span>
          <h1>Invitation Required</h1>
          <p className="auth-subtitle">
            Client registration on <strong>AEVIV</strong> is strictly by invitation only.
          </p>
          <div className="error-message" style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af', margin: '20px 0' }}>
            🔒 <strong>Private Portal:</strong> Please click the personal invitation link sent to your email or mobile phone by <strong>Coach Mary</strong> to complete registration.
          </div>
          <p className="auth-switch">
            Already registered? <Link to="/login">Log In to Portal</Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      {verificationEmail ? (
        <section className="auth-card">
          <span className="eyebrow">EMAIL VERIFICATION</span>
          <h1>Check Your Inbox</h1>
          <p className="auth-subtitle">
            We sent a verification link to <strong>{verificationEmail}</strong>.
          </p>
          <div className="success-message">
            ✉️ <strong>Verification Required:</strong> Account created! Please check your email and click the verification link before logging into Coach Mary's portal.
          </div>
          <p className="auth-switch">
            Already verified? <Link to="/login">Log In</Link>
          </p>
        </section>
      ) : (
        <form className="auth-card" onSubmit={handleSubmit} noValidate>
          <span className="eyebrow">AEVIV</span>
          <h1>Accept Client Invitation</h1>
          <p className="auth-subtitle">
            Complete your registration to connect with <strong>Coach Mary</strong>.
          </p>

          <div className="success-message" style={{ marginBottom: '20px' }}>
            ✅ <strong>Invitation Verified:</strong> Your profile will be automatically linked to Coach Mary.
          </div>

          <div className="form-grid-2">
            <label className="field">
              <span>First Name</span>
              <input
                required
                minLength={2}
                placeholder="Jane"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Last Name</span>
              <input
                required
                minLength={2}
                placeholder="Doe"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </label>
          </div>

          <label className="field">
            <span>Phone Number</span>
            <input
              type="tel"
              required
              placeholder="+1 (555) 000-0000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>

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
            <span>Password</span>
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {/* Password Criteria Checklist */}
          <div className="password-criteria">
            <div className={`criteria-item ${hasMinLength ? 'valid' : ''}`}>
              <span className="icon">{hasMinLength ? '✅' : '⚪'}</span> At least 10 characters
            </div>
            <div className={`criteria-item ${hasUppercase ? 'valid' : ''}`}>
              <span className="icon">{hasUppercase ? '✅' : '⚪'}</span> One uppercase letter (A-Z)
            </div>
            <div className={`criteria-item ${hasLowercase ? 'valid' : ''}`}>
              <span className="icon">{hasLowercase ? '✅' : '⚪'}</span> One lowercase letter (a-z)
            </div>
            <div className={`criteria-item ${hasNumber ? 'valid' : ''}`}>
              <span className="icon">{hasNumber ? '✅' : '⚪'}</span> One number (0-9)
            </div>
            <div className={`criteria-item ${hasSpecial ? 'valid' : ''}`}>
              <span className="icon">{hasSpecial ? '✅' : '⚪'}</span> One special character (!@#$%^&*)
            </div>
          </div>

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
            <span>I agree to the Privacy Policy & data consent.</span>
          </label>

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting || !isPasswordValid}>
            {submitting ? 'Creating account…' : 'Create Account'}
          </button>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Log In</Link>
          </p>
        </form>
      )}
    </main>
  );
}
