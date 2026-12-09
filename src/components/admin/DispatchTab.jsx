import { useState, useEffect, useCallback } from 'react';
import { getOrders, updateOrder } from '../../lib/api/ordersApi';
import { getRiders } from '../../lib/api/ridersApi';
import { hasDeliveryRoute, Icon } from './AdminShared';

export default function DispatchTab({ triggerToast }) {
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadDispatchData = useCallback(async () => {
    try {
      const [orderList, riderList] = await Promise.all([getOrders(), getRiders()]);
      setOrders(orderList);
      setRiders(riderList);
      setError('');
    } catch (loadError) {
      console.error('Unable to load dispatch data:', loadError);
      setError('Orders and rider availability could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDispatchData();
    const intervalId = window.setInterval(loadDispatchData, 8000);
    return () => window.clearInterval(intervalId);
  }, [loadDispatchData]);

  const assignRider = async (order, rider) => {
    setSaving(true);
    try {
      await updateOrder(order.id, {
        status: 'Assigned',
        riderId: rider.id,
        riderName: rider.name,
        riderPhone: rider.phone || null,
        riderVehicleType: rider.vehicleType || null,
        riderPlate: rider.plate || null,
        riderColor: rider.color || null,
      });
      triggerToast(`${rider.name} assigned to order #${String(order.id).replace(/^order-/i, '')}.`, 'success');
      await loadDispatchData();
    } catch (saveError) {
      console.error('Unable to assign rider from admin dispatch:', saveError);
      triggerToast('Rider could not be assigned. Please try again.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const dispatchOrders = orders.filter(hasDeliveryRoute);
  const dispatchQueue = dispatchOrders.filter(order => !['Out for Delivery', 'Completed', 'Rejected'].includes(order.status));

  return (
    <div className="admin-dispatch">
      {error && <div className="admin-load-error" role="alert">{error}<button className="btn btn-secondary btn-sm" onClick={loadDispatchData}>Retry</button></div>}
      <RiderAssignmentForm
        orders={dispatchOrders}
        riders={riders}
        onAssign={assignRider}
        saving={saving}
      />
      <div className="admin-card">
        <div className="admin-card-header">
          <div>
            <h2>Dispatch queue</h2>
            <p style={{ margin: '0.2rem 0 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Select a pending delivery above and assign an active rider before dispatch.
            </p>
          </div>
          <span className="badge badge-progress">{dispatchQueue.length} awaiting dispatch</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Order</th><th>Client</th><th>Delivery</th><th>Status</th><th>Rider</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Loading dispatch queue…</td></tr>
              ) : dispatchQueue.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No deliveries are waiting for dispatch.</td></tr>
              ) : dispatchQueue.map(order => (
                <tr key={order.id}>
                  <td><code>{String(order.id).replace(/^order-/i, '')}</code></td>
                  <td>{order.clientName || 'Client'}</td>
                  <td>{order.pickupLocation || 'Pickup'} → {order.dropoffLocation || 'Drop-off'}</td>
                  <td>{order.status || 'Pending Assignment'}</td>
                  <td>{order.riderName || 'Not assigned'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
