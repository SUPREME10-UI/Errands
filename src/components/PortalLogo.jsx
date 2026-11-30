import { Link } from 'react-router-dom';

export default function PortalLogo() {
  return (
    <Link to="/" className="portal-logo" aria-label="Run My Errand home">
      <img src="/logo.png" alt="Run My Errand" />
      <span className="portal-logo-copy">
        <strong>RUN MY ERRAND</strong>
        <span>Errands Done Right</span>
      </span>
    </Link>
  );
}
