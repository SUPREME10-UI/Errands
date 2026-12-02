import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import authBg from '../assets/auth-bg.jpg';
import './auth.css';

export default function Signup() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { signup, currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedLocation = location.state?.from;
  const returnTo = requestedLocation?.pathname?.startsWith('/') && !requestedLocation.pathname.startsWith('//')
    ? `${requestedLocation.pathname}${requestedLocation.search || ''}${requestedLocation.hash || ''}`
    : '/dashboard';

  useEffect(() => {
    if (currentUser) navigate(returnTo, { replace: true });
  }, [currentUser, navigate, returnTo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, email, phone, address, password } = formData;

    if (!name || !email || !phone || !address || !password) {
      setError('Please fill in all fields.');
      return;
    }

    try {
      setError('');
      setLoading(true);
      await signup(email, password, { name, phone, address });
      navigate(returnTo, { replace: true });
    } catch (err) {
      console.error('Signup failed:', err);
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const key = e.target.id.replace('signup-', '');
    setFormData({ ...formData, [key]: e.target.value });
  };

  return (
    <div className="auth-container auth-signup-container">
      <div className="auth-backdrop" style={{ backgroundImage: `url(${authBg})` }} />
      <div className="auth-overlay" />
      
      <div className="auth-card">
        <div className="auth-header">
          <Link to="/">
            <img src="/logo.png" alt="RME Logo" />
          </Link>
          <h1>Create Account</h1>
          <p>Join Run My Errand for premium logistics</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label className="form-label" htmlFor="signup-name">Full Name</label>
            <input
              className="form-input"
              type="text"
              id="signup-name"
              required
              placeholder="Abena Osei"
              value={formData.name}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="signup-email">Email Address</label>
            <input
              className="form-input"
              type="email"
              id="signup-email"
              required
              placeholder="abena@example.com"
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="signup-phone">Phone Number</label>
            <input
              className="form-input"
              type="tel"
              id="signup-phone"
              required
              placeholder="+233 24 000 0000"
              value={formData.phone}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="signup-address">Home / Office Address</label>
            <input
              className="form-input"
              type="text"
              id="signup-address"
              required
              placeholder="Plot 12, East Legon, Accra"
              value={formData.address}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="signup-password">Password</label>
            <div className="auth-password-input-wrap">
              <input
                className="form-input"
                type={showPassword ? 'text' : 'password'}
                id="signup-password"
                autoComplete="new-password"
                required
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
              />
              <button
                type="button"
                className="auth-password-visibility"
                onClick={() => setShowPassword(visible => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && <p className="error-msg">{error}</p>}

          <button
            type="submit"
            className="btn btn-primary auth-submit-btn"
            id="signup-btn"
            disabled={loading}
          >
            {loading ? 'Creating Account…' : 'Sign Up'}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account? <Link to="/login" state={location.state}>Log In</Link>
        </div>
      </div>
    </div>
  );
}
