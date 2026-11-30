import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './logout.css';

export default function Logout() {
  const { logout, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState('signing-out');
  const [attempt, setAttempt] = useState(0);
  const startedAttempt = useRef(-1);

  useEffect(() => {
    if (authLoading) return;
    if (startedAttempt.current === attempt) return;
    startedAttempt.current = attempt;

    setStatus('signing-out');
    Promise.resolve()
      .then(() => logout())
      .then(() => navigate('/login', { replace: true }))
      .catch(error => {
        console.error('Sign out failed:', error);
        setStatus('error');
      });
  }, [attempt, authLoading, logout, navigate]);

  return (
    <main className="logout-page">
      <section className="logout-card" aria-live="polite">
        <div className="logout-brand-mark" aria-hidden="true">R</div>
        <p className="logout-eyebrow">Run My Errand</p>
        <h1>{status === 'error' ? "We couldn't sign you out" : 'Signing you out'}</h1>
        <p className="logout-message">
          {status === 'error' && 'Please check your connection and try again.'}
          {status === 'signing-out' && 'Returning you to sign in.'}
        </p>

        {status === 'error' && (
          <button className="logout-primary-action" type="button" onClick={() => setAttempt(value => value + 1)}>
            Try again
          </button>
        )}
      </section>
    </main>
  );
}
