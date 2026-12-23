import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StatusBadge from './StatusBadge';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout(false);
    navigate('/login');
  };

  const role = user?.role;
  const isStaff = role === 'LIBRARIAN' || role === 'ADMIN';
  const isMember = role === 'MEMBER';

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-primary shadow-sm">
      <div className="container">
        <Link className="navbar-brand fw-semibold" to={isAuthenticated ? '/dashboard' : '/login'}>
          City Library MS
        </Link>
        <button
          type="button"
          className="navbar-toggler"
          aria-expanded={menuOpen}
          aria-controls="mainNavbar"
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`} id="mainNavbar">
          {isAuthenticated ? (
            <>
              <ul className="navbar-nav me-auto mb-2 mb-lg-0" onClick={() => setMenuOpen(false)}>
                <li className="nav-item">
                  <NavLink className="nav-link" to="/dashboard">Dashboard</NavLink>
                </li>
                <li className="nav-item">
                  <NavLink className="nav-link" to="/books">Catalogue</NavLink>
                </li>
                {isMember && (
                  <>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/my-loans">My Loans</NavLink>
                    </li>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/reservations">Reservations</NavLink>
                    </li>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/fines">My Fines</NavLink>
                    </li>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/notifications">Notifications</NavLink>
                    </li>
                  </>
                )}
                {role === 'LIBRARIAN' && (
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/issue-return">Issue / Return</NavLink>
                  </li>
                )}
                {isStaff && (
                  <>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/manage/books">Manage Books</NavLink>
                    </li>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/manage/members">Users</NavLink>
                    </li>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/reservations">Reservations</NavLink>
                    </li>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/fines">Fines</NavLink>
                    </li>
                    <li className="nav-item">
                      <NavLink className="nav-link" to="/reports">Reports</NavLink>
                    </li>
                  </>
                )}
              </ul>
              <div className="d-flex align-items-center gap-2 text-white">
                <Link to="/profile" className="text-white text-decoration-none small me-1">
                  {user?.name} <StatusBadge status={role} />
                </Link>
                <button type="button" className="btn btn-outline-light btn-sm" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </>
          ) : (
            <ul className="navbar-nav ms-auto">
              <li className="nav-item">
                <NavLink className="nav-link" to="/login">Login</NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/register">Register</NavLink>
              </li>
            </ul>
          )}
        </div>
      </div>
    </nav>
  );
}
