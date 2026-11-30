import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);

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
          
          <nav className="nav-menu">
            <NavLink to="/" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Home</NavLink>
            <NavLink to="/services" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Services</NavLink>
            <NavLink to="/about" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>About Us</NavLink>
            <NavLink to="/contact" className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>Contact Us</NavLink>
          </nav>

          <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <ThemeToggle />
            <Link to="/dashboard?tab=book" className="btn btn-primary btn-sm" style={{ padding: '0.6rem 1.2rem' }}>Request a Service</Link>

            <div className={`hamburger ${mobileOpen ? 'active' : ''}`} onClick={() => setMobileOpen(!mobileOpen)}>
              <span></span>
              <span></span>
              <span></span>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <div className={`mobile-nav ${mobileOpen ? 'active' : ''}`}>
        <NavLink to="/" className="nav-link" onClick={() => setMobileOpen(false)}>Home</NavLink>
        <NavLink to="/services" className="nav-link" onClick={() => setMobileOpen(false)}>Services</NavLink>
        <NavLink to="/about" className="nav-link" onClick={() => setMobileOpen(false)}>About Us</NavLink>
        <NavLink to="/contact" className="nav-link" onClick={() => setMobileOpen(false)}>Contact Us</NavLink>
        <Link to="/dashboard?tab=book" className="btn btn-primary btn-sm" onClick={() => setMobileOpen(false)} style={{ width: '100%', marginTop: '1rem' }}>
          Request a Service
        </Link>
      </div>
    </>
  );
}
