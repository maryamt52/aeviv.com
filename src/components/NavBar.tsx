import { NavLink } from 'react-router';
import { useAuth } from '../auth/AuthContext';

export function NavBar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const isClient = user.role === 'client';
  const isCoach = user.role === 'coach' || user.role === 'admin';

  return (
    <nav className="nav-bar" aria-label="Primary">
      <div className="nav-brand">
        <span className="eyebrow">AEVIV</span>
      </div>
      <div className="nav-links">
        <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'active' : '')}>
          Dashboard
        </NavLink>
        {isClient && (
          <>
            <NavLink to="/calendar" className={({ isActive }) => (isActive ? 'active' : '')}>
              Calendar
            </NavLink>
            <NavLink to="/history" className={({ isActive }) => (isActive ? 'active' : '')}>
              History
            </NavLink>
          </>
        )}
        {isCoach && (
          <>
            <NavLink to="/coach/assign" className={({ isActive }) => (isActive ? 'active' : '')}>
              Assign workout
            </NavLink>
            <NavLink to="/coach/templates" className={({ isActive }) => (isActive ? 'active' : '')}>
              Templates
            </NavLink>
          </>
        )}
        <NavLink to="/exercises" className={({ isActive }) => (isActive ? 'active' : '')}>
          Exercise Library
        </NavLink>
        <NavLink to="/movement-lab" className={({ isActive }) => (isActive ? 'active' : '')}>
          Movement Lab
        </NavLink>
      </div>
      <div className="nav-user">
        <span className="nav-user-name">
          {user.fullName} <span className="nav-user-role">· {user.role}</span>
        </span>
        <button type="button" className="secondary nav-logout" onClick={() => void logout()}>
          Log out
        </button>
      </div>
    </nav>
  );
}
