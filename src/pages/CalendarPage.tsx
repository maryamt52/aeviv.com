import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError } from '../lib/api';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  formatDayLabel,
  formatMonthLabel,
  formatTimeLabel,
  formatWeekRangeLabel,
  isSameDay,
  startOfMonth,
  startOfWeek,
} from '../lib/date';

interface ScheduledWorkout {
  id: string;
  title: string;
  scheduledAt: string; // UTC ISO
  status: 'scheduled' | 'completed' | 'missed' | 'skipped';
}

type ViewMode = 'day' | 'week' | 'month';

export function CalendarPage() {
  const [view, setView] = useState<ViewMode>('week');
  const [anchor, setAnchor] = useState(() => new Date());
  const [workouts, setWorkouts] = useState<ScheduledWorkout[] | null>(null);
  const [error, setError] = useState('');

  const range = useMemo(() => {
    if (view === 'day') return { from: anchor, to: anchor };
    if (view === 'week') return { from: startOfWeek(anchor), to: endOfWeek(anchor) };
    return { from: startOfMonth(anchor), to: endOfMonth(anchor) };
  }, [view, anchor]);

  const load = useCallback(() => {
    setError('');
    const from = new Date(range.from);
    from.setHours(0, 0, 0, 0);
    const to = new Date(range.to);
    to.setHours(23, 59, 59, 999);
    api<{ workouts: ScheduledWorkout[] }>(
      `/api/client/schedule?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
    )
      .then((res) => setWorkouts(res.workouts))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Unable to load your schedule.'));
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const days = useMemo(() => {
    if (view === 'day') return [anchor];
    const start = view === 'week' ? startOfWeek(anchor) : startOfMonth(anchor);
    const end = view === 'week' ? endOfWeek(anchor) : endOfMonth(anchor);
    const out: Date[] = [];
    for (let d = new Date(start); d <= end; d = addDays(d, 1)) out.push(new Date(d));
    return out;
  }, [view, anchor]);

  function workoutsOn(day: Date) {
    if (!workouts) return [];
    return workouts.filter((w) => isSameDay(new Date(w.scheduledAt), day));
  }

  function step(direction: 1 | -1) {
    if (view === 'day') setAnchor((a) => addDays(a, direction));
    else if (view === 'week') setAnchor((a) => addDays(a, 7 * direction));
    else setAnchor((a) => addMonths(a, direction));
  }

  const label =
    view === 'day'
      ? formatDayLabel(anchor)
      : view === 'week'
        ? formatWeekRangeLabel(startOfWeek(anchor), endOfWeek(anchor))
        : formatMonthLabel(anchor);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <span className="eyebrow">CALENDAR</span>
        <h1>Your schedule</h1>
      </header>

      <div className="calendar-toolbar">
        <div className="view-toggle" role="radiogroup" aria-label="Calendar view">
          {(['day', 'week', 'month'] as ViewMode[]).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              className={view === v ? 'active' : ''}
              onClick={() => setView(v)}
            >
              {v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
        <div className="calendar-nav">
          <button type="button" className="secondary" onClick={() => step(-1)} aria-label="Previous">
            ←
          </button>
          <span className="calendar-range-label">{label}</span>
          <button type="button" className="secondary" onClick={() => step(1)} aria-label="Next">
            →
          </button>
          <button type="button" className="secondary" onClick={() => setAnchor(new Date())}>
            Today
          </button>
        </div>
      </div>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      <div className={`calendar-grid calendar-grid-${view}`}>
        {days.map((day) => {
          const dayWorkouts = workoutsOn(day);
          const today = isSameDay(day, new Date());
          return (
            <div key={day.toISOString()} className={`calendar-day${today ? ' calendar-day-today' : ''}`}>
              <div className="calendar-day-label">{formatDayLabel(day)}</div>
              {dayWorkouts.length === 0 ? (
                <p className="calendar-empty">Nothing scheduled</p>
              ) : (
                <ul className="calendar-workout-list">
                  {dayWorkouts.map((w) => (
                    <li key={w.id}>
                      <Link to={`/workouts/${w.id}`} className={`calendar-workout-chip status-${w.status}`}>
                        <span>{formatTimeLabel(new Date(w.scheduledAt))}</span>
                        <strong>{w.title}</strong>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
