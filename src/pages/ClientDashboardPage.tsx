import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { api } from '../lib/api';

interface ScheduledWorkout {
  id: string;
  title: string;
  scheduledAt: string;
  status: 'scheduled' | 'completed' | 'missed' | 'skipped';
}

/**
 * The client "Today" screen. Today's workout is real, fetched from the
 * schedule. Nutrition, appointments, check-ins and messages are still
 * genuinely empty — no mock data — because those systems don't exist yet
 * (Milestones 3–6).
 */
export function ClientDashboardPage() {
  const { user } = useAuth();
  const [todayWorkout, setTodayWorkout] = useState<ScheduledWorkout | null | undefined>(undefined);

  useEffect(() => {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date();
    to.setHours(23, 59, 59, 999);
    api<{ workouts: ScheduledWorkout[] }>(
      `/api/client/schedule?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
    )
      .then((res) => setTodayWorkout(res.workouts[0] ?? null))
      .catch(() => setTodayWorkout(null));
  }, []);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">TODAY</span>
        <h1>Hi {user?.fullName.split(' ')[0]}</h1>
      </header>

      <section className="today-grid">
        <div className="panel today-card">
          <h2>Today's workout</h2>
          {todayWorkout === undefined && <p className="empty-state">Loading…</p>}
          {todayWorkout === null && (
            <p className="empty-state">No workout scheduled for today.</p>
          )}
          {todayWorkout && (
            <>
              <p className="panel-hint">
                {todayWorkout.status === 'completed' ? 'Completed' : 'Scheduled'} ·{' '}
                {new Date(todayWorkout.scheduledAt).toLocaleTimeString(undefined, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
              <Link to={`/workouts/${todayWorkout.id}`} className="today-card-cta">
                {todayWorkout.status === 'completed' ? 'Review' : 'Start'} {todayWorkout.title} →
              </Link>
            </>
          )}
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
