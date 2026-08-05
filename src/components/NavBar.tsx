import { NavLink } from 'react-router';
import { useAuth } from '../auth/AuthContext';

export function NavBar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <nav className="nav-bar" aria-label="Primary">
      <div className="nav-brand">
        <span className="eyebrow">AEVIV</span>
      </div>
      <div className="nav-links">
        <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'active' : '')}>
          Dashboard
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
