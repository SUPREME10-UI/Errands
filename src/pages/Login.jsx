import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../firebaseConfig';
import { isDemoMode } from '../lib/runtimeMode';
import authBg from '../assets/auth-bg.jpg';
import './auth.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [sendingReset, setSendingReset] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, currentUser, userData } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedLocation = location.state?.from;
  const returnTo = requestedLocation?.pathname?.startsWith('/') && !requestedLocation.pathname.startsWith('//')
    ? `${requestedLocation.pathname}${requestedLocation.search || ''}${requestedLocation.hash || ''}`
    : '/dashboard';

  useEffect(() => {
    if (currentUser && userData) {
      if (userData.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (userData.role === 'employee') {
        navigate('/employee', { replace: true });
      } else if (userData.role === 'rider') {
        navigate('/rider', { replace: true });
      } else {
        navigate(returnTo, { replace: true });
      }
    }
  }, [currentUser, userData, navigate, returnTo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }
    try {
      setError('');
      setLoading(true);
      await login(email, password);
    } catch (err) {
      console.error('Login failed:', err);
      setError('Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    const resetEmail = email.trim();
    if (!resetEmail) {
      setResetMessage('');
      setResetError('Enter your email address above, then choose Forgot password?');
      return;
    }

    if (isDemoMode || !auth) {
      setResetMessage('');
      setResetError('Password reset is unavailable in demo mode.');
      return;
    }

    try {
      setResetError('');
      setResetMessage('');
      setSendingReset(true);
      await sendPasswordResetEmail(auth, resetEmail);
      setResetMessage('If an account exists for that email, a password reset link has been sent.');
    } catch (resetRequestError) {
      console.error('Password reset request failed:', resetRequestError);
      setResetError(resetRequestError.code === 'auth/invalid-email'
        ? 'Enter a valid email address.'
        : resetRequestError.code === 'auth/too-many-requests'
          ? 'Too many reset attempts. Please wait a while and try again.'
          : 'Unable to send a password reset email. Check your connection and try again.');
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-backdrop" style={{ backgroundImage: `url(${authBg})` }} />
      <div className="auth-overlay" />
      
      <div className="auth-card">
        <div className="auth-header">
          <Link to="/">
            <img src="/logo.png" alt="RME Logo" />
          </Link>
          <h1>Welcome Back</h1>
          <p>Log in to your dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email Address</label>
            <input
              className="form-input"
              type="email"
              id="login-email"
              required
              placeholder="abena@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setResetMessage('');
                setResetError('');
              }}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <div className="auth-password-input-wrap">
              <input
                className="form-input"
                type={showPassword ? 'text' : 'password'}
                id="login-password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
            <button
              type="button"
              className="auth-password-reset-link"
              onClick={handlePasswordReset}
              disabled={sendingReset || loading}
            >
              {sendingReset ? 'Sending reset link…' : 'Forgot password?'}
            </button>
          </div>

          {error && <p className="error-msg">{error}</p>}
          {resetMessage && <p className="auth-reset-message" role="status">{resetMessage}</p>}
          {resetError && <p className="error-msg" role="alert">{resetError}</p>}

          <button
            type="submit"
            className="btn btn-primary auth-submit-btn"
            id="login-btn"
            disabled={loading}
          >
            {loading ? 'Logging In…' : 'Log In'}
          </button>

        </form>

        <div className="auth-footer">
          Don't have an account? <Link to="/signup" state={location.state}>Sign Up</Link>
        </div>
      </div>
    </div>
  );
}
