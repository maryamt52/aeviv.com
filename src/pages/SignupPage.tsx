import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth, ApiError } from '../auth/AuthContext';

const COUNTRY_CODES = [
  { code: '+1', country: '🇨🇦/🇺🇸 Canada & USA (+1)' },
  { code: '+44', country: '🇬🇧 United Kingdom (+44)' },
  { code: '+61', country: '🇦🇺 Australia (+61)' },
  { code: '+49', country: '🇩🇪 Germany (+49)' },
  { code: '+33', country: '🇫🇷 France (+33)' },
  { code: '+34', country: '🇪🇸 Spain (+34)' },
  { code: '+39', country: '🇮🇹 Italy (+39)' },
  { code: '+81', country: '🇯🇵 Japan (+81)' },
  { code: '+91', country: '🇮🇳 India (+91)' },
  { code: '+971', country: '🇦🇪 UAE (+971)' },
  { code: '+966', country: '🇸🇦 Saudi Arabia (+966)' },
  { code: '+55', country: '🇧🇷 Brazil (+55)' },
  { code: '+52', country: '🇲🇽 Mexico (+52)' },
  { code: '+98', country: '🇮🇷 Iran (+98)' },
  { code: '+27', country: '🇿🇦 South Africa (+27)' },
  { code: '+86', country: '🇨🇳 China (+86)' },
  { code: '+82', country: '🇰🇷 South Korea (+82)' },
  { code: '+234', country: '🇳🇬 Nigeria (+234)' },
];

export function SignupPage() {
  const { signup, status, user } = useAuth();
  const [searchParams] = useSearchParams();
  const invitationToken = searchParams.get('invite') ?? undefined;

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [countryCode, setCountryCode] = useState('+1');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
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
    const newFieldErrors: Record<string, string> = {};

    if (!invitationToken) {
      setError('Client registrations are strictly by invitation. Please use the personal link sent by Coach Mary.');
      return;
    }

    if (!firstName.trim()) {
      newFieldErrors.firstName = 'First name is required.';
    } else if (firstName.trim().length < 2) {
      newFieldErrors.firstName = 'First name must be at least 2 characters.';
    }

    if (!lastName.trim()) {
      newFieldErrors.lastName = 'Last name is required.';
    } else if (lastName.trim().length < 2) {
      newFieldErrors.lastName = 'Last name must be at least 2 characters.';
    }

    const cleanPhone = phone.replace(/\D/g, '');
    if (!phone.trim()) {
      newFieldErrors.phone = 'Phone number is required for client registration.';
    } else if (cleanPhone.length < 7) {
      newFieldErrors.phone = 'Please enter a valid phone number (at least 7 digits).';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) {
      newFieldErrors.email = 'Email address is required.';
    } else if (!emailRegex.test(email.trim())) {
      newFieldErrors.email = 'Please enter a valid email address (e.g. name@domain.com).';
    }

    if (!password) {
      newFieldErrors.password = 'Password is required.';
    } else if (!isPasswordValid) {
      newFieldErrors.password = 'Password must meet all 5 security criteria listed below.';
    }

    if (!termsAccepted) {
      newFieldErrors.terms = 'You must agree to the Terms of Service to create an account.';
    }

    if (!privacyConsent) {
      newFieldErrors.privacy = 'You must agree to the Privacy Policy to create an account.';
    }

    setFieldErrors(newFieldErrors);

    if (Object.keys(newFieldErrors).length > 0) {
      setError('Please fix the highlighted sections in red below before continuing.');
      return;
    }

    setSubmitting(true);
    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      const fullPhone = `${countryCode} ${phone.trim()}`;
      const result = await signup({
        email: email.trim(),
        password,
        fullName,
        role: 'client',
        invitationToken,
        termsAccepted,
        privacyConsent,
      });
      setVerificationEmail(result.email);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account. Please check your information.');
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
                className={fieldErrors.firstName ? 'input-error' : ''}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  if (fieldErrors.firstName) setFieldErrors((prev) => ({ ...prev, firstName: '' }));
                }}
              />
              {fieldErrors.firstName && <span className="field-error-msg">{fieldErrors.firstName}</span>}
            </label>

            <label className="field">
              <span>Last Name</span>
              <input
                required
                minLength={2}
                placeholder="Doe"
                value={lastName}
                className={fieldErrors.lastName ? 'input-error' : ''}
                onChange={(e) => {
                  setLastName(e.target.value);
                  if (fieldErrors.lastName) setFieldErrors((prev) => ({ ...prev, lastName: '' }));
                }}
              />
              {fieldErrors.lastName && <span className="field-error-msg">{fieldErrors.lastName}</span>}
            </label>
          </div>

          <label className="field">
            <span>Phone Number</span>
            <div className="phone-input-group">
              <select
                className={`phone-country-select ${fieldErrors.phone ? 'input-error' : ''}`}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
              >
                {COUNTRY_CODES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.code} ({item.country.split(' ')[0]})
                  </option>
                ))}
              </select>
              <input
                type="tel"
                required
                placeholder="(555) 000-0000"
                value={phone}
                className={fieldErrors.phone ? 'input-error' : ''}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }));
                }}
              />
            </div>
            {fieldErrors.phone && <span className="field-error-msg">{fieldErrors.phone}</span>}
          </label>

          <label className="field">
            <span>Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="you@domain.com"
              value={email}
              className={fieldErrors.email ? 'input-error' : ''}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
              }}
            />
            {fieldErrors.email && <span className="field-error-msg">{fieldErrors.email}</span>}
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              className={fieldErrors.password ? 'input-error' : ''}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
              }}
            />
            {fieldErrors.password && <span className="field-error-msg">{fieldErrors.password}</span>}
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

          <label className="checkbox-field" style={{ marginBottom: fieldErrors.terms ? '4px' : '16px' }}>
            <input
              type="checkbox"
              required
              checked={termsAccepted}
              onChange={(e) => {
                setTermsAccepted(e.target.checked);
                if (fieldErrors.terms) setFieldErrors((prev) => ({ ...prev, terms: '' }));
              }}
            />
            <span>I agree to the Terms of Service.</span>
          </label>
          {fieldErrors.terms && <p className="field-error-msg" style={{ marginBottom: '16px' }}>{fieldErrors.terms}</p>}

          <label className="checkbox-field" style={{ marginBottom: fieldErrors.privacy ? '4px' : '16px' }}>
            <input
              type="checkbox"
              required
              checked={privacyConsent}
              onChange={(e) => {
                setPrivacyConsent(e.target.checked);
                if (fieldErrors.privacy) setFieldErrors((prev) => ({ ...prev, privacy: '' }));
              }}
            />
            <span>I agree to the Privacy Policy & data consent.</span>
          </label>
          {fieldErrors.privacy && <p className="field-error-msg" style={{ marginBottom: '16px' }}>{fieldErrors.privacy}</p>}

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
