import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api';

export type Role = 'client' | 'coach' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface SignupResult {
  requiresEmailVerification: boolean;
  email: string;
  message: string;
}

interface AuthState {
  user: AuthUser | null;
  status: 'loading' | 'authenticated' | 'unauthenticated';
  login: (email: string, password: string) => Promise<void>;
  signup: (input: {
    email: string;
    password: string;
    fullName: string;
    role: 'client' | 'coach';
    invitationToken?: string;
    termsAccepted: boolean;
    privacyConsent: boolean;
  }) => Promise<SignupResult>;
  confirmEmail: (input: {
    tokenHash?: string;
    type?: string;
    accessToken?: string;
    refreshToken?: string;
  }) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('loading');

  useEffect(() => {
    let cancelled = false;
    api<{ user: AuthUser }>('/api/auth/me')
      .then((res) => {
        if (cancelled) return;
        setUser(res.user);
        setStatus('authenticated');
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setStatus('unauthenticated');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(res.user);
    setStatus('authenticated');
  }, []);

  const signup = useCallback(
    async (input: {
      email: string;
      password: string;
      fullName: string;
      role: 'client' | 'coach';
      invitationToken?: string;
      termsAccepted: boolean;
      privacyConsent: boolean;
    }) => {
      const res = await api<SignupResult>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setUser(null);
      setStatus('unauthenticated');
      return res;
    },
    [],
  );

  const confirmEmail = useCallback(
    async (input: { tokenHash?: string; type?: string; accessToken?: string; refreshToken?: string }) => {
      const res = await api<{ user: AuthUser }>('/api/auth/confirm', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setUser(res.user);
      setStatus('authenticated');
    },
    [],
  );

  const resendVerification = useCallback(async (email: string) => {
    await api('/api/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }, []);

  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  return (
    <AuthContext.Provider value={{ user, status, login, signup, confirmEmail, resendVerification, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export { ApiError };
