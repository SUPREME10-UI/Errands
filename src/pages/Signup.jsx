import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import authBg from '../assets/auth-bg.jpg';
import './auth.css';

const SIGNUP_DRAFT_KEY = 'rme_signup_draft';
const emptyFormData = {
  name: '',
  email: '',
  phone: '',
  address: '',
  password: ''
};

function readSignupDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(SIGNUP_DRAFT_KEY) || 'null');
    return {
      ...emptyFormData,
      name: typeof draft?.name === 'string' ? draft.name : '',
      email: typeof draft?.email === 'string' ? draft.email : '',
      phone: typeof draft?.phone === 'string' ? draft.phone : '',
      address: typeof draft?.address === 'string' ? draft.address : ''
    };
  } catch (error) {
    console.error('Unable to restore the signup draft:', error);
    return emptyFormData;
  }
}

export default function Signup() {
  const [formData, setFormData] = useState(readSignupDraft);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { signup, currentUser, userData, loading: authLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isProfileRecovery = currentUser?.email?.toLowerCase() === formData.email.trim().toLowerCase();
  const requestedLocation = location.state?.from;
  const returnTo = requestedLocation?.pathname?.startsWith('/') && !requestedLocation.pathname.startsWith('//')
    ? `${requestedLocation.pathname}${requestedLocation.search || ''}${requestedLocation.hash || ''}`
    : '/dashboard';

  useEffect(() => {
    if (currentUser && userData) {
      navigate(returnTo, { replace: true });
    } else if (currentUser && !authLoading) {
      setFormData(previous => ({
        ...previous,
        email: previous.email || currentUser.email || '',
        name: previous.name || currentUser.displayName || ''
      }));
    }
  }, [currentUser, userData, authLoading, navigate, returnTo]);

  useEffect(() => {
    const { name, email, phone, address } = formData;
    try {
      sessionStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify({ name, email, phone, address }));
    } catch (storageError) {
      console.error('Unable to save the signup draft:', storageError);
    }
  }, [formData.name, formData.email, formData.phone, formData.address]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, email, phone, address, password } = formData;
    const normalizedEmail = email.trim();

    if (!name.trim() || !normalizedEmail || !phone.trim() || !address.trim() || (!password && !isProfileRecovery)) {
      setError('Please fill in all fields.');
      return;
    }

    try {
      setError('');
      setLoading(true);
      await signup(normalizedEmail, password, {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim()
      });
      try {
        sessionStorage.removeItem(SIGNUP_DRAFT_KEY);
      } catch (storageError) {
        console.error('Unable to clear the signup draft:', storageError);
      }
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
    setFormData(previous => ({ ...previous, [key]: e.target.value }));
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
              maxLength={255}
              autoComplete="name"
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
              maxLength={254}
              autoComplete="email"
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
              maxLength={100}
              autoComplete="tel"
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
              maxLength={500}
              autoComplete="street-address"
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
                required={!isProfileRecovery}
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

          {currentUser && !userData && !authLoading && (
            <p className="auth-reset-message" role="status">
              Your account is signed in, but its profile needs finishing. Review the details below and submit again; you do not need to enter your password.
            </p>
          )}
          {error && <p className="error-msg" role="alert">{error}</p>}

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
