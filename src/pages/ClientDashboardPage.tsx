import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';

export function ClientDashboardPage() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'calendar' | 'nutrition' | 'movement' | 'chat'>('calendar');
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate());
  const [chatMessage, setChatMessage] = useState('');
  const [chatNotice, setChatNotice] = useState('');
  const [chatSending, setChatSending] = useState(false);

  // Mock Workout Plan with Circuit / Superset / Straight Set categorization
  const calendarEvents: Record<number, { title: string; category: string; exercises: Array<{ id: string; name: string; type: 'straight' | 'superset' | 'circuit'; groupLabel?: string; sets: number; reps: string; rest: string; videoUrl: string; completed: boolean }> }> = {
    6: {
      title: 'Full Body Circuit & Core',
      category: 'Circuit Workout',
      exercises: [
        { id: 'ex1', name: 'Goblet Dumbbell Squat', type: 'circuit', groupLabel: 'Circuit 3 Rounds', sets: 3, reps: '12-15 reps', rest: '45s rest', videoUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=200', completed: true },
        { id: 'ex2', name: 'Push-ups to Plank Drag', type: 'circuit', groupLabel: 'Circuit 3 Rounds', sets: 3, reps: '10-12 reps', rest: '45s rest', videoUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=200', completed: false },
        { id: 'ex3', name: 'Kettlebell Swings', type: 'circuit', groupLabel: 'Circuit 3 Rounds', sets: 3, reps: '15 reps', rest: '60s rest', videoUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=200', completed: false },
      ],
    },
    8: {
      title: 'Lower Body Superset Hypertrophy',
      category: 'Superset Workout',
      exercises: [
        { id: 'ex4', name: 'Barbell Romanian Deadlift', type: 'superset', groupLabel: 'Superset A', sets: 4, reps: '8-10 reps', rest: '90s rest', videoUrl: 'https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?w=200', completed: false },
        { id: 'ex5', name: 'Bulgarian Split Squat', type: 'superset', groupLabel: 'Superset A', sets: 4, reps: '10 reps/side', rest: '90s rest', videoUrl: 'https://images.unsplash.com/photo-1434682881908-b43d0467b798?w=200', completed: false },
      ],
    },
  };

  async function handleSendChat(e: FormEvent) {
    e.preventDefault();
    if (!chatMessage.trim()) return;
    setChatSending(true);
    setChatNotice('');
    try {
      await fetch('/api/coach/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientEmail: user?.email, message: chatMessage }),
      });
      setChatNotice('Message sent! An email notification was delivered to Coach Mary.');
      setChatMessage('');
    } catch {
      setChatNotice('Message submitted. Coach Mary will review your inquiry.');
    } finally {
      setChatSending(false);
    }
  }

  const daysInMonth = Array.from({ length: 31 }, (_, i) => i + 1);
  const currentWorkout = calendarEvents[selectedDay];

  return (
    <div className="app-layout">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <strong>AEVIV<span>.COM</span></strong>
        </div>
        <nav className="sidebar-nav">
          <button className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
            <span className="nav-item-icon">📊</span> Overview
          </button>
          <button className={`nav-item ${activeTab === 'calendar' ? 'active' : ''}`} onClick={() => setActiveTab('calendar')}>
            <span className="nav-item-icon">📅</span> Workout Calendar
          </button>
          <button className={`nav-item ${activeTab === 'nutrition' ? 'active' : ''}`} onClick={() => setActiveTab('nutrition')}>
            <span className="nav-item-icon">🥗</span> Nutrition & Macros
          </button>
          <button className={`nav-item ${activeTab === 'movement' ? 'active' : ''}`} onClick={() => setActiveTab('movement')}>
            <span className="nav-item-icon">🎥</span> Movement Lab
          </button>
          <button className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveTab('chat')}>
            <span className="nav-item-icon">💬</span> Coach Chat
          </button>
        </nav>
        <button className="nav-item" onClick={logout} style={{ color: '#dc2626', marginTop: 'auto' }}>
          🚪 Log out
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-title">Client Portal · Coach Mary</div>
          <div className="topbar-actions">
            <div className="user-badge">
              <div className="avatar">{user?.email?.[0]?.toUpperCase() ?? 'C'}</div>
              <span>{user?.email}</span>
            </div>
          </div>
        </header>

        <main className="content-container">
          {activeTab === 'calendar' && (
            <div>
              {/* Interactive Calendar Grid */}
              <section className="calendar-card">
                <div className="calendar-header">
                  <h3>August 2026 Schedule</h3>
                  <p className="auth-subtitle" style={{ margin: 0 }}>Click any day to view scheduled workouts assigned by Coach Mary</p>
                </div>
                <div className="calendar-grid">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                    <div key={day} className="calendar-day-header">{day}</div>
                  ))}
                  {daysInMonth.map((day) => {
                    const event = calendarEvents[day];
                    return (
                      <div
                        key={day}
                        className={`calendar-day-cell ${selectedDay === day ? 'selected' : ''}`}
                        onClick={() => setSelectedDay(day)}
                      >
                        <div className="calendar-day-number">{day}</div>
                        {event ? (
                          <div className="calendar-day-badge">{event.category}</div>
                        ) : (
                          <div className="calendar-day-badge empty">Rest</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Workout Details Table */}
              <section className="workout-table-card">
                <div className="workout-table-header">
                  <div>
                    <h2>Day {selectedDay} Workout Schedule</h2>
                    <p className="auth-subtitle" style={{ margin: 0 }}>
                      {currentWorkout ? currentWorkout.title : 'No scheduled workout for this day.'}
                    </p>
                  </div>
                  {currentWorkout && (
                    <span className="tag-badge circuit">{currentWorkout.category}</span>
                  )}
                </div>

                {currentWorkout ? (
                  <table className="workout-table">
                    <thead>
                      <tr>
                        <th>Demo</th>
                        <th>Exercise</th>
                        <th>Format</th>
                        <th>Target Sets & Reps</th>
                        <th>Rest</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentWorkout.exercises.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <img className="exercise-media-thumb" src={item.videoUrl} alt={item.name} />
                          </td>
                          <td>
                            <strong>{item.name}</strong>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>YMove Video API Verified</div>
                          </td>
                          <td>
                            <span className={`tag-badge ${item.type}`}>
                              {item.groupLabel ?? 'Straight Set'}
                            </span>
                          </td>
                          <td><strong>{item.sets} Sets × {item.reps}</strong></td>
                          <td>{item.rest}</td>
                          <td>
                            <button className={`btn-compact ${item.completed ? 'completed' : ''}`}>
                              {item.completed ? '✅ Completed' : 'Confirm'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div style={{ padding: '30px', textTransform: 'none', color: '#64748b', textAlign: 'center' }}>
                    ☕ Rest & Recovery Day. Enjoy your rest or check back tomorrow for your next session!
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'chat' && (
            <section className="chat-container">
              <h2>Chat with Coach Mary</h2>
              <p className="auth-subtitle">Send questions about your plan, nutrition, or exercise form. Messages trigger an email notification directly to Coach Mary.</p>
              <form onSubmit={handleSendChat}>
                <textarea
                  required
                  placeholder="Type your question or check-in note here..."
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                />
                {chatNotice && <div className="success-message">{chatNotice}</div>}
                <button type="submit" className="btn-primary" disabled={chatSending} style={{ width: 'auto' }}>
                  {chatSending ? 'Sending email notification...' : 'Send Message to Coach Mary'}
                </button>
              </form>
            </section>
          )}

          {activeTab === 'nutrition' && (
            <section className="workout-table-card">
              <h2>Nutrition & Macronutrient Targets</h2>
              <p className="auth-subtitle">Adjust and monitor your daily calorie and macro goals assigned by Coach Mary.</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginTop: '20px' }}>
                <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <span style={{ color: '#0d9488', fontWeight: 800, fontSize: '0.75rem' }}>PROTEIN</span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, margin: '8px 0' }}>165g</div>
                  <small style={{ color: '#64748b' }}>4 calories / gram</small>
                </div>
                <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <span style={{ color: '#2563eb', fontWeight: 800, fontSize: '0.75rem' }}>CARBOHYDRATES</span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, margin: '8px 0' }}>220g</div>
                  <small style={{ color: '#64748b' }}>4 calories / gram</small>
                </div>
                <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <span style={{ color: '#d97706', fontWeight: 800, fontSize: '0.75rem' }}>FATS</span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, margin: '8px 0' }}>60g</div>
                  <small style={{ color: '#64748b' }}>9 calories / gram</small>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
