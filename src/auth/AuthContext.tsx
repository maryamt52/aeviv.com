import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api';

export type Role = 'client' | 'coach' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  emailVerified: boolean;
}

interface AuthState {
  user: AuthUser | null;
  status: 'loading' | 'authenticated' | 'unauthenticated';
  login: (email: string, password: string) => Promise<void>;
  signup: (input: {
    inviteToken: string;
    password: string;
    fullName: string;
    termsAccepted: boolean;
    privacyConsent: boolean;
  }) => Promise<{ devVerificationUrl?: string }>;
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
      inviteToken: string;
      password: string;
      fullName: string;
      termsAccepted: boolean;
      privacyConsent: boolean;
    }) => {
      const res = await api<{ user: AuthUser; devVerificationUrl?: string }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setUser(res.user);
      setStatus('authenticated');
      return { devVerificationUrl: res.devVerificationUrl };
    },
    [],
  );

  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  return (
    <AuthContext.Provider value={{ user, status, login, signup, logout }}>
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
