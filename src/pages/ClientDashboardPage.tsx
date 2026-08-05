import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';

/**
 * The client "Today" screen. Workouts, nutrition, appointments, check-ins and
 * messages are all genuinely empty right now — no program builder, calendar,
 * nutrition, or messaging backend exists yet (those are Milestones 2–6). This
 * shows real, honest empty states rather than placeholder/mock content, with
 * a link to the one functioning client tool built so far: the Movement Lab.
 */
export function ClientDashboardPage() {
  const { user } = useAuth();

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">TODAY</span>
        <h1>Hi {user?.fullName.split(' ')[0]}</h1>
      </header>

      <section className="today-grid">
        <div className="panel today-card">
          <h2>Today's workout</h2>
          <p className="empty-state">No workout assigned yet. Your coach hasn't built your program.</p>
        </div>

        <div className="panel today-card">
          <h2>Nutrition</h2>
          <p className="empty-state">Nutrition tracking isn't set up yet.</p>
        </div>

        <div className="panel today-card">
          <h2>Upcoming appointment</h2>
          <p className="empty-state">No appointment scheduled.</p>
        </div>

        <div className="panel today-card">
          <h2>Check-in</h2>
          <p className="empty-state">No check-in due right now.</p>
        </div>

        <div className="panel today-card">
          <h2>Messages</h2>
          <p className="empty-state">No messages yet.</p>
        </div>

        <div className="panel today-card">
          <h2>Movement Lab</h2>
          <p className="panel-hint">Run a live, on-device squat-form assessment.</p>
          <Link to="/movement-lab" className="today-card-cta">
            Open Movement Lab →
          </Link>
        </div>
      </section>
    </main>
  );
}
