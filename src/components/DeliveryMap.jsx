import { useCallback, useEffect, useRef, useState } from 'react';
import { getDeliveryLocation, updateDeliveryLocation } from '../lib/dbHelper';
import './delivery-map.css';
const LOCATION_POLL_MS = 10000;
const LOCATION_UPLOAD_MS = 15000;

const toGoogleAddress = address => encodeURIComponent(address || 'Accra, Ghana');

export default function DeliveryMap({ order, canShareLocation = false }) {
  const watchIdRef = useRef(null);
  const lastUploadAtRef = useRef(0);
  const [courierLocation, setCourierLocation] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [isSharing, setIsSharing] = useState(false);

  const isInTransit = order.status === 'Out for Delivery';
  const locationIsFresh = courierLocation?.updatedAt
    && Date.now() - new Date(courierLocation.updatedAt).getTime() < 60000;
  const origin = courierLocation
    ? `${courierLocation.latitude},${courierLocation.longitude}`
    : order.pickupLocation || 'Accra, Ghana';
  const destination = order.dropoffLocation || 'Accra, Ghana';
  const embedUrl = `https://maps.google.com/maps?saddr=${toGoogleAddress(origin)}&daddr=${toGoogleAddress(destination)}&z=12&output=embed`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${toGoogleAddress(origin)}&destination=${toGoogleAddress(destination)}&travelmode=driving`;

  useEffect(() => {
    if (!isInTransit) {
      setCourierLocation(null);
      return undefined;
    }

    let cancelled = false;
    const refreshLocation = async () => {
      try {
        const location = await getDeliveryLocation(order.id);
        if (!cancelled) {
          setCourierLocation(
            Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
              ? location
              : null
          );
          setLocationError('');
        }
      } catch (error) {
        if (!cancelled) setLocationError(error.message || 'Unable to load courier location.');
      }
    };

    refreshLocation();
    const intervalId = setInterval(refreshLocation, LOCATION_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [isInTransit, order.id]);

  const stopSharing = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
    setIsSharing(false);
  }, []);

  useEffect(() => {
    if (!isInTransit || !canShareLocation) stopSharing();
  }, [canShareLocation, isInTransit, stopSharing]);

  useEffect(() => () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startSharing = () => {
    if (!navigator.geolocation) {
      setLocationError('This browser does not support GPS location sharing.');
      return;
    }
    setLocationError('');
    setIsSharing(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      position => {
        const { latitude, longitude } = position.coords;
        const updatedAt = new Date().toISOString();
        setCourierLocation({ latitude, longitude, updatedAt });
        const now = Date.now();
        if (now - lastUploadAtRef.current >= LOCATION_UPLOAD_MS) {
          lastUploadAtRef.current = now;
          updateDeliveryLocation(order.id, { latitude, longitude })
            .then(setCourierLocation)
            .catch(error => setLocationError(error.message || 'Unable to share courier location.'));
        }
      },
      error => {
        stopSharing();
        setLocationError(error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Allow location access in your browser to share GPS.'
          : 'Unable to read GPS location. Check device location settings and try again.');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  };

  return (
    <section className="delivery-map-panel" aria-label={`Delivery map for order ${order.id}`}>
      <div className="delivery-map-heading">
        <div>
          <div className="delivery-map-title-row">
            <h3>{isInTransit ? 'Live delivery' : 'Delivery route'}</h3>
            <span className={`delivery-map-status ${isInTransit ? 'is-live' : ''}`}>
              {isInTransit && <i />}
              {isInTransit ? 'In transit' : order.status}
            </span>
          </div>
          <p>
            {order.riderName ? `Courier ${order.riderName}` : 'Courier assignment pending'}
            {order.riderVehicleType ? ` · ${order.riderVehicleType}` : ''}
            {order.riderPlate ? ` · ${order.riderPlate}` : ''}
          </p>
        </div>
        {canShareLocation && isInTransit && (
          <button
            type="button"
            className={`delivery-map-share ${isSharing ? 'is-sharing' : ''}`}
            onClick={isSharing ? stopSharing : startSharing}
          >
            <span className="delivery-map-live-dot" />
            {isSharing ? 'Stop sharing' : 'Share my GPS'}
          </button>
        )}
      </div>
      <iframe
        className="delivery-map-canvas"
        src={embedUrl}
        title={`Google Maps directions for order ${order.id}`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
      {isInTransit && courierLocation?.updatedAt && (
        <p className={`delivery-map-location-state ${locationIsFresh ? 'is-fresh' : ''}`}>
          <i />
          {locationIsFresh ? 'Live location' : 'Last location'}
          {' · '}
          Updated {new Date(courierLocation.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      )}
      {isInTransit && !courierLocation?.updatedAt && !locationError && (
        <p className="delivery-map-location-state">
          <i />
          Waiting for the courier's first location update
        </p>
      )}
      {canShareLocation && !isInTransit && (
        <p className="delivery-map-note">GPS sharing is available only while the delivery is out for delivery.</p>
      )}
      {locationError && <p className="delivery-map-error" role="status">{locationError}</p>}
      <div className="delivery-map-actions">
        <p className="delivery-map-note">Directions are powered by Google Maps.</p>
        <a className="delivery-map-open" href={directionsUrl} target="_blank" rel="noreferrer">
          Open in Google Maps
        </a>
      </div>
    </section>
  );
}
