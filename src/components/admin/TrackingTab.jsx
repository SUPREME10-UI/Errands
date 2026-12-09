import { useState, useEffect, useCallback } from 'react';
import { getOrders } from '../../lib/api/ordersApi';
import DeliveryMap from '../DeliveryMap';
import { hasDeliveryRoute, Icon } from './AdminShared';

export default function TrackingTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshOrders = useCallback(async () => {
    try {
      const allOrders = await getOrders();
      setOrders(allOrders.filter(order =>
        hasDeliveryRoute(order) && order.status !== 'Completed' && order.status !== 'Rejected'
      ));
      setError('');
    } catch (loadError) {
      console.error('Unable to load active delivery routes:', loadError);
      setError('Active delivery routes could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshOrders();
    const intervalId = setInterval(refreshOrders, 8000);
    return () => clearInterval(intervalId);
  }, [refreshOrders]);

  return (
    <div className="admin-tracking">
      <div className="admin-card admin-tracking-toolbar">
        <div>
          <h2>Active deliveries</h2>
          <p>Pickup and delivery points appear as soon as a request is received.</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={refreshOrders} disabled={loading}>
          <Icon name="Refresh" size={14} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="admin-empty"><p>Loading active deliveries…</p></div>
      ) : error ? (
        <div className="admin-empty">
          <p role="alert">{error}</p>
          <button className="btn btn-secondary btn-sm" onClick={refreshOrders}>Try again</button>
        </div>
      ) : orders.length === 0 ? (
        <div className="admin-empty">
          <div className="admin-empty-icon"><Icon name="MapPin" size={24} /></div>
          <h3>No active deliveries</h3>
          <p>New delivery requests will appear here with their pickup and delivery points.</p>
        </div>
      ) : (
        <div className="admin-tracking-list">
          {orders.map(order => (
            <article key={order.id} className="admin-card admin-tracking-card">
              <div className="admin-tracking-order">
                <div>
                  <span className="admin-tracking-order-id">#{order.id}</span>
                  <strong>{order.clientName || 'Client'}</strong>
                </div>
                <span className={`admin-tracking-status ${order.status === 'Out for Delivery' ? 'is-live' : ''}`}>
                  {order.status || 'Pending Assignment'}
                </span>
              </div>
              <DeliveryMap order={order} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
