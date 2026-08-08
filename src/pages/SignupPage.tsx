import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth, ApiError } from '../auth/AuthContext';

const COUNTRY_CODES = [
  { code: '+1', name: '🇨🇦 Canada & 🇺🇸 USA (+1)' },
  { code: '+93', name: '🇦🇫 Afghanistan (+93)' },
  { code: '+355', name: '🇦🇱 Albania (+355)' },
  { code: '+213', name: '🇩🇿 Algeria (+213)' },
  { code: '+376', name: '🇦🇩 Andorra (+376)' },
  { code: '+244', name: '🇦🇴 Angola (+244)' },
  { code: '+54', name: '🇦🇷 Argentina (+54)' },
  { code: '+374', name: '🇦🇲 Armenia (+374)' },
  { code: '+61', name: '🇦🇺 Australia (+61)' },
  { code: '+43', name: '🇦🇹 Austria (+43)' },
  { code: '+994', name: '🇦🇿 Azerbaijan (+994)' },
  { code: '+973', name: '🇧🇭 Bahrain (+973)' },
  { code: '+880', name: '🇧🇩 Bangladesh (+880)' },
  { code: '+375', name: '🇧🇾 Belarus (+375)' },
  { code: '+32', name: '🇧🇪 Belgium (+32)' },
  { code: '+501', name: '🇧🇿 Belize (+501)' },
  { code: '+229', name: '🇧🇯 Benin (+229)' },
  { code: '+591', name: '🇧🇴 Bolivia (+591)' },
  { code: '+387', name: '🇧🇦 Bosnia & Herzegovina (+387)' },
  { code: '+55', name: '🇧🇷 Brazil (+55)' },
  { code: '+359', name: '🇧🇬 Bulgaria (+359)' },
  { code: '+855', name: '🇰🇭 Cambodia (+855)' },
  { code: '+237', name: '🇨🇲 Cameroon (+237)' },
  { code: '+56', name: '🇨🇱 Chile (+56)' },
  { code: '+86', name: '🇨🇳 China (+86)' },
  { code: '+57', name: '🇨🇴 Colombia (+57)' },
  { code: '+506', name: '🇨🇷 Costa Rica (+506)' },
  { code: '+385', name: '🇭🇷 Croatia (+385)' },
  { code: '+53', name: '🇨🇺 Cuba (+53)' },
  { code: '+357', name: '🇨🇾 Cyprus (+357)' },
  { code: '+420', name: '🇨🇿 Czech Republic (+420)' },
  { code: '+45', name: '🇩🇰 Denmark (+45)' },
  { code: '+593', name: '🇪🇨 Ecuador (+593)' },
  { code: '+20', name: '🇪🇬 Egypt (+20)' },
  { code: '+503', name: '🇸🇻 El Salvador (+503)' },
  { code: '+372', name: '🇪🇪 Estonia (+372)' },
  { code: '+251', name: '🇪🇹 Ethiopia (+251)' },
  { code: '+358', name: '🇫🇮 Finland (+358)' },
  { code: '+33', name: '🇫🇷 France (+33)' },
  { code: '+995', name: '🇬🇪 Georgia (+995)' },
  { code: '+49', name: '🇩🇪 Germany (+49)' },
  { code: '+233', name: '🇬🇭 Ghana (+233)' },
  { code: '+30', name: '🇬🇷 Greece (+30)' },
  { code: '+502', name: '🇬🇹 Guatemala (+502)' },
  { code: '+852', name: '🇭🇰 Hong Kong (+852)' },
  { code: '+36', name: '🇭🇺 Hungary (+36)' },
  { code: '+354', name: '🇮🇸 Iceland (+354)' },
  { code: '+91', name: '🇮🇳 India (+91)' },
  { code: '+62', name: '🇮🇩 Indonesia (+62)' },
  { code: '+98', name: '🇮🇷 Iran (+98)' },
  { code: '+964', name: '🇮🇶 Iraq (+964)' },
  { code: '+353', name: '🇮🇪 Ireland (+353)' },
  { code: '+972', name: '🇮🇱 Israel (+972)' },
  { code: '+39', name: '🇮🇹 Italy (+39)' },
  { code: '+81', name: '🇯🇵 Japan (+81)' },
  { code: '+962', name: '🇯🇴 Jordan (+962)' },
  { code: '+7', name: '🇰🇿 Kazakhstan (+7)' },
  { code: '+254', name: '🇰🇪 Kenya (+254)' },
  { code: '+965', name: '🇰🇼 Kuwait (+965)' },
  { code: '+961', name: '🇱🇧 Lebanon (+961)' },
  { code: '+218', name: '🇱🇾 Libya (+218)' },
  { code: '+370', name: '🇱🇹 Lithuania (+370)' },
  { code: '+352', name: '🇱🇺 Luxembourg (+352)' },
  { code: '+60', name: '🇲🇾 Malaysia (+60)' },
  { code: '+960', name: '🇲🇻 Maldives (+960)' },
  { code: '+356', name: '🇲🇹 Malta (+356)' },
  { code: '+52', name: '🇲🇽 Mexico (+52)' },
  { code: '+373', name: '🇲🇩 Moldova (+373)' },
  { code: '+377', name: '🇲🇨 Monaco (+377)' },
  { code: '+976', name: '🇲🇳 Mongolia (+976)' },
  { code: '+212', name: '🇲🇦 Morocco (+212)' },
  { code: '+977', name: '🇳🇵 Nepal (+977)' },
  { code: '+31', name: '🇳🇱 Netherlands (+31)' },
  { code: '+64', name: '🇳🇿 New Zealand (+64)' },
  { code: '+234', name: '🇳🇬 Nigeria (+234)' },
  { code: '+47', name: '🇳🇴 Norway (+47)' },
  { code: '+968', name: '🇴🇲 Oman (+968)' },
  { code: '+92', name: '🇵🇰 Pakistan (+92)' },
  { code: '+970', name: '🇵🇸 Palestine (+970)' },
  { code: '+507', name: '🇵🇦 Panama (+507)' },
  { code: '+595', name: '🇵🇾 Paraguay (+595)' },
  { code: '+51', name: '🇵🇪 Peru (+51)' },
  { code: '+63', name: '🇵🇭 Philippines (+63)' },
  { code: '+48', name: '🇵🇱 Poland (+48)' },
  { code: '+351', name: '🇵🇹 Portugal (+351)' },
  { code: '+974', name: '🇶🇦 Qatar (+974)' },
  { code: '+40', name: '🇷🇴 Romania (+40)' },
  { code: '+966', name: '🇸🇦 Saudi Arabia (+966)' },
  { code: '+221', name: '🇸🇳 Senegal (+221)' },
  { code: '+381', name: '🇷🇸 Serbia (+381)' },
  { code: '+65', name: '🇸🇬 Singapore (+65)' },
  { code: '+421', name: '🇸🇰 Slovakia (+421)' },
  { code: '+386', name: '🇸🇮 Slovenia (+386)' },
  { code: '+27', name: '🇿🇦 South Africa (+27)' },
  { code: '+82', name: '🇰🇷 South Korea (+82)' },
  { code: '+34', name: '🇪🇸 Spain (+34)' },
  { code: '+94', name: '🇱🇰 Sri Lanka (+94)' },
  { code: '+46', name: '🇸🇪 Sweden (+46)' },
  { code: '+41', name: '🇨🇭 Switzerland (+41)' },
  { code: '+963', name: '🇸🇾 Syria (+963)' },
  { code: '+886', name: '🇹🇼 Taiwan (+886)' },
  { code: '+255', name: '🇹🇿 Tanzania (+255)' },
  { code: '+66', name: '🇹🇭 Thailand (+66)' },
  { code: '+216', name: '🇹🇳 Tunisia (+216)' },
  { code: '+90', name: '🇹🇷 Turkey (+90)' },
  { code: '+256', name: '🇺🇬 Uganda (+256)' },
  { code: '+380', name: '🇺🇦 Ukraine (+380)' },
  { code: '+971', name: '🇦🇪 UAE (+971)' },
  { code: '+44', name: '🇬🇧 United Kingdom (+44)' },
  { code: '+598', name: '🇺🇾 Uruguay (+598)' },
  { code: '+998', name: '🇺🇿 Uzbekistan (+998)' },
  { code: '+58', name: '🇻🇪 Venezuela (+58)' },
  { code: '+84', name: '🇻🇳 Vietnam (+84)' },
  { code: '+967', name: '🇾🇪 Yemen (+967)' },
  { code: '+260', name: '🇿🇲 Zambia (+260)' },
  { code: '+263', name: '🇿🇼 Zimbabwe (+263)' },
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
                  <option key={`${item.name}-${item.code}`} value={item.code}>
                    {item.name}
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
