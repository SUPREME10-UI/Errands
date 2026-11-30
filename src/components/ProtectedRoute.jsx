import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, adminOnly = false, employeeOnly = false, riderOnly = false }) {
  const { currentUser, userData, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', width: '100vw', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)' }}>
        <div className="splash-pulse" style={{ width: 60, height: 60 }}></div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const role = userData?.role || 'user';

  if (adminOnly && role !== 'admin') {
    return <Navigate to={role === 'employee' ? '/employee' : role === 'rider' ? '/rider' : '/dashboard'} replace />;
  }

  if (employeeOnly && role !== 'employee') {
    return <Navigate to={role === 'admin' ? '/admin' : role === 'rider' ? '/rider' : '/dashboard'} replace />;
  }

  if (riderOnly && role !== 'rider') {
    return <Navigate to={role === 'admin' ? '/admin' : role === 'employee' ? '/employee' : '/dashboard'} replace />;
  }

  if (!adminOnly && !employeeOnly && !riderOnly) {
    if (role === 'admin') {
      return <Navigate to="/admin" replace />;
    }
    if (role === 'employee') {
      return <Navigate to="/employee" replace />;
    }
    if (role === 'rider') {
      return <Navigate to="/rider" replace />;
    }
  }

  return children;
}
