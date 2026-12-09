import DeliveryMap from '../DeliveryMap';
import { getStatusKey, Icon } from './DashboardShared';

export default function DeliveryMapTab({ ordersLoading, activeDeliveryOrders, onViewActiveRequests }) {
  return (
    <div className="dash-tracking-map-list">
      {ordersLoading ? (
        <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--text-muted)' }}>
          <p>Loading active delivery routes…</p>
        </div>
      ) : activeDeliveryOrders.length === 0 ? (
        <div className="empty-state">
          <Icon name="map" size={32} />
          <h3>No active delivery routes</h3>
          <p>Map tracking is used for requests that include collection or transport.</p>
          <button className="order-btn primary" style={{ margin: '0 auto' }} onClick={onViewActiveRequests}>
            View Active Requests
          </button>
        </div>
      ) : (
        activeDeliveryOrders.map(order => (
          <article key={order.id} className="order-card status-delivering dash-tracking-map-card">
            <div className="order-card-top">
              <div>
                <span className="order-id-badge">#{String(order.id).slice(-8).toUpperCase()}</span>
                <div className="dash-tracking-map-category">{order.category}</div>
                <p>{order.pickupLocation} <span aria-hidden="true">→</span> {order.dropoffLocation}</p>
              </div>
              <span className={`status-pill ${getStatusKey(order.status)}`}>
                <span className="status-pill-dot" />
                {order.status}
              </span>
            </div>
            <DeliveryMap order={order} />
          </article>
        ))
      )}
    </div>
  );
}
