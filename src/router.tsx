import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { NavBar } from './components/NavBar';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { DashboardPage } from './pages/DashboardPage';
import { MovementLabPage } from './pages/MovementLabPage';
import { CalendarPage } from './pages/CalendarPage';
import { WorkoutDetailPage } from './pages/WorkoutDetailPage';
import { WorkoutHistoryPage } from './pages/WorkoutHistoryPage';
import { ExerciseLibraryPage } from './pages/ExerciseLibraryPage';
import { AssignWorkoutPage } from './pages/AssignWorkoutPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { CreateTemplatePage } from './pages/CreateTemplatePage';
import { AssignTemplatePage } from './pages/AssignTemplatePage';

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

function EmailVerificationBanner() {
  const { user } = useAuth();
  if (!user || user.emailVerified) return null;
  return (
    <div className="email-verification-banner" role="status">
      Please verify your email address. Check your inbox for a verification link.
    </div>
  );
}

export function AppRouter() {
  return (
    <>
      <NavBar />
      <EmailVerificationBanner />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/movement-lab" element={<MovementLabPage />} />
          <Route path="/exercises" element={<ExerciseLibraryPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['client']} />}>
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/workouts/:id" element={<WorkoutDetailPage />} />
          <Route path="/history" element={<WorkoutHistoryPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['coach', 'admin']} />}>
          <Route path="/coach/assign" element={<AssignWorkoutPage />} />
          <Route path="/coach/templates" element={<TemplatesPage />} />
          <Route path="/coach/templates/new" element={<CreateTemplatePage />} />
          <Route path="/coach/templates/:id/assign" element={<AssignTemplatePage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
