import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { NavBar } from './components/NavBar';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmailConfirmPage } from './pages/EmailConfirmPage';

function RootRedirect() {
  const { status } = useAuth();
  if (status === 'loading') return <div className="page-loading">Loading…</div>;
  return <Navigate to={status === 'authenticated' ? '/dashboard' : '/login'} replace />;
}

function NotFoundPage() {
  return (
    <main className="auth-shell">
      <div className="auth-card">
        <h1>Page not found</h1>
        <p>That page doesn't exist.</p>
      </div>
    </main>
  );
}

export function AppRouter() {
  return (
    <>
      <NavBar />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/auth/confirm" element={<EmailConfirmPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
