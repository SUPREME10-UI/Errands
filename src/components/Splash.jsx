import { useEffect, useLayoutEffect, useState } from 'react';
import WorldMap from './ui/world-map';

const SPLASH_SEEN_KEY = 'rme_splash_seen';

const routes = [
  { start: { lat: 51.5074, lng: -0.1278 }, end: { lat: 5.6037, lng: -0.1870 } },
  { start: { lat: 40.7128, lng: -74.0060 }, end: { lat: 5.6037, lng: -0.1870 } },
  { start: { lat: 43.6532, lng: -79.3832 }, end: { lat: 6.6885, lng: -1.6244 } },
  { start: { lat: 25.2048, lng: 55.2708 }, end: { lat: 5.6037, lng: -0.1870 } },
  { start: { lat: -1.2921, lng: 36.8219 }, end: { lat: 5.6037, lng: -0.1870 } },
  { start: { lat: -26.2041, lng: 28.0473 }, end: { lat: 6.6885, lng: -1.6244 } },
  { start: { lat: 6.5244, lng: 3.3792 }, end: { lat: 5.1315, lng: -1.2795 } },
  { start: { lat: 52.3676, lng: 4.9041 }, end: { lat: 4.8845, lng: -1.7554 } },
  { start: { lat: 48.8566, lng: 2.3522 }, end: { lat: 7.3349, lng: -2.3123 } },
  { start: { lat: -33.8688, lng: 151.2093 }, end: { lat: 6.6008, lng: 0.4713 } },
];

const routeDuration = 1.6;
const routeStagger = 0;
const mapDuration = (routes.length - 1) * routeStagger + routeDuration;
const fadeDuration = 0.5;

const shouldSkipSplash = () => {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    return sessionStorage.getItem(SPLASH_SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

export default function Splash({ onComplete }) {
  const [skip] = useState(shouldSkipSplash);
  const [visible, setVisible] = useState(!skip);
  const [leaving, setLeaving] = useState(false);

  useLayoutEffect(() => {
    document.getElementById('initial-splash-screen')?.remove();
  }, []);

  useEffect(() => {
    if (skip) {
      onComplete();
      return undefined;
    }

    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    } catch {
      // Ignore storage access errors in private browsing contexts
    }

    const leaveTimer = window.setTimeout(() => setLeaving(true), mapDuration * 1000);
    const removeTimer = window.setTimeout(() => {
      setVisible(false);
      onComplete();
    }, (mapDuration + fadeDuration) * 1000);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(removeTimer);
    };
  }, [skip, onComplete]);

  if (!visible) return null;

  return (
    <div id="splash-screen" className={leaving ? 'fade-out-splash is-leaving' : 'fade-out-splash'} role="status" aria-live="polite">
      <WorldMap
        dots={routes}
        animationDuration={routeDuration}
        staggerDelay={routeStagger}
        loop={false}
        lineColor="#0052FF"
      />

      <div className="splash-content">
        <div className="splash-logo-container">
          <img src="/logo.png" alt="RME Logo" className="splash-logo" />
          <div className="splash-pulse"></div>
        </div>

        <h2 className="splash-title">RUN MY ERRAND</h2>
        <p className="splash-subtitle">Errands Done Right</p>
        <div className="splash-delivery-loader" role="progressbar" aria-label="Loading site" aria-valuemin="0" aria-valuemax="100">
          <div className="splash-delivery-track"></div>
          <div className="splash-delivery-progress is-moving"></div>
          <svg className="splash-delivery-truck is-moving" viewBox="0 0 64 40" aria-hidden="true">
            <path d="M5 8h34v23H5z" className="splash-truck-cargo" strokeWidth="2" />
            <path d="M39 17h11l9 9v5H39z" fill="#0F2C59" stroke="#AFCFFF" strokeWidth="2" strokeLinejoin="round" />
            <path d="M44 19h5l6 7H44z" fill="#BDEBFF" />
            <circle className="splash-truck-wheel" cx="18" cy="32" r="5" strokeWidth="2" />
            <circle className="splash-truck-wheel" cx="48" cy="32" r="5" strokeWidth="2" />
          </svg>
        </div>
      </div>
    </div>
  );
}
