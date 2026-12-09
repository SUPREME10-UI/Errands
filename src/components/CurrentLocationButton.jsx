import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { auth } from '../firebaseConfig';
import './current-location-button.css';

export default function CurrentLocationButton({ onLocation, locationLabel = 'pickup' }) {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const reverseGeocode = async ({ latitude, longitude }) => {
    const token = await auth?.currentUser?.getIdToken();
    if (!token) {
      throw new Error('Sign in to look up your current location, or enter the address manually.');
    }
    const response = await fetch('/api/location/reverse', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ latitude, longitude })
    });
    const result = await response.json().catch(() => null);
    if (!result || typeof result !== 'object') {
      throw new Error('The location lookup service returned an invalid response. Try again or enter the pickup address manually.');
    }
    if (!response.ok) {
      throw new Error(result.error || 'Unable to find a place name for your location.');
    }
    if (!result.displayName) {
      throw new Error('No nearby place name was found. Enter the pickup address manually.');
    }
    onLocation(result.displayName);
    setFeedback({ type: 'success', text: `Your nearby location name was added to the ${locationLabel}.` });
  };

  const requestLocation = () => {
    setFeedback(null);
    if (!navigator.geolocation) {
      setFeedback({ type: 'error', text: 'Location is not supported by this browser.' });
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        reverseGeocode(coords)
          .catch(error => {
            setFeedback({ type: 'error', text: error.message || 'Unable to find a place name for your location.' });
          })
          .finally(() => setLoading(false));
      },
      error => {
        const message = error.code === 1
          ? 'Location permission was denied. Allow location access in your browser and try again.'
          : error.code === 3
            ? 'The location request timed out. Please try again.'
            : 'Your location could not be determined. Check your device location settings.';
        setFeedback({ type: 'error', text: message });
        setLoading(false);
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 }
    );
  };

  return (
    <div className="current-location-control">
      <button
        className="current-location-button"
        type="button"
        onClick={requestLocation}
        disabled={loading}
      >
        <LocateFixed size={16} aria-hidden="true" />
        {loading ? 'Finding your location…' : 'Use my current location'}
      </button>
      <span className="current-location-help">
        Clicking sends your coordinates to OpenStreetMap for a place-name lookup.{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>.
      </span>
      {feedback && (
        <span className={`current-location-feedback ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
          {feedback.text}
        </span>
      )}
    </div>
  );
}
