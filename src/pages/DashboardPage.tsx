import { useAuth } from '../auth/AuthContext';
import { CoachDashboardPage } from './CoachDashboardPage';
import { ClientDashboardPage } from './ClientDashboardPage';

/** Routes to the correct dashboard for the signed-in user's role. */
export function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null; // ProtectedRoute guarantees this won't render unauthenticated

  if (user.role === 'coach' || user.role === 'admin') return <CoachDashboardPage />;
  return <ClientDashboardPage />;
}
