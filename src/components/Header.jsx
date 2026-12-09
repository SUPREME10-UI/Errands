import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';

const getPortalRoute = role => {
  if (role === 'admin') return '/admin';
  if (role === 'employee') return '/employee';
  if (role === 'rider') return '/rider';
  return '/dashboard';
};

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { currentUser, userData } = useAuth();
  const portalPath = getPortalRoute(userData?.role);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = event => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <>
      <header className="header">
        <div className="container header-container">
          <Link to="/" className="logo">
            <img className="logo-image" src="/logo.png" alt="RME Logo" />
            <div className="logo-text">
              <span>RUN MY ERRAND</span>
              <span>Errands Done Right</span>
            </div>
          </Link>

          <nav className="nav-menu" aria-label="Main navigation">
            <NavLink to="/" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Home</NavLink>
            <NavLink to="/services" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Services</NavLink>
            <NavLink to="/about" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>About Us</NavLink>
            <NavLink to="/contact" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Contact Us</NavLink>
          </nav>

          <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ThemeToggle />
            {currentUser ? (
              <Link to={portalPath} className="btn btn-secondary btn-sm" style={{ padding: '0.55rem 1rem' }}>
                My Dashboard
              </Link>
            ) : (
              <Link to="/login" className="btn btn-secondary btn-sm" style={{ padding: '0.55rem 1rem' }}>
                Sign In
              </Link>
            )}
            <Link to="/dashboard?tab=book" className="btn btn-primary btn-sm" style={{ padding: '0.6rem 1.2rem' }}>
              Request a Service
            </Link>

            <button
              type="button"
              className={`hamburger ${mobileOpen ? 'active' : ''}`}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation-drawer"
              onClick={() => setMobileOpen(open => !open)}
            >
              <span></span>
              <span></span>
              <span></span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Backdrop Overlay */}
      <div
        className={`mobile-nav-overlay ${mobileOpen ? 'active' : ''}`}
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
      />

      {/* Mobile Navigation Drawer */}
      <nav
        id="mobile-navigation-drawer"
        className={`mobile-nav ${mobileOpen ? 'active' : ''}`}
        aria-label="Mobile navigation"
      >
        <NavLink to="/" className="nav-link" onClick={() => setMobileOpen(false)}>Home</NavLink>
        <NavLink to="/services" className="nav-link" onClick={() => setMobileOpen(false)}>Services</NavLink>
        <NavLink to="/about" className="nav-link" onClick={() => setMobileOpen(false)}>About Us</NavLink>
        <NavLink to="/contact" className="nav-link" onClick={() => setMobileOpen(false)}>Contact Us</NavLink>
        {currentUser ? (
          <Link to={portalPath} className="btn btn-secondary btn-sm" onClick={() => setMobileOpen(false)} style={{ width: '100%', marginTop: '0.75rem' }}>
            My Dashboard
          </Link>
        ) : (
          <Link to="/login" className="btn btn-secondary btn-sm" onClick={() => setMobileOpen(false)} style={{ width: '100%', marginTop: '0.75rem' }}>
            Sign In
          </Link>
        )}
        <Link to="/dashboard?tab=book" className="btn btn-primary btn-sm" onClick={() => setMobileOpen(false)} style={{ width: '100%', marginTop: '0.5rem' }}>
          Request a Service
        </Link>
      </nav>
    </>
  );
}
