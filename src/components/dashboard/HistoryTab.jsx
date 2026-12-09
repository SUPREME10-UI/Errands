import { getServiceWorkflow } from '../../lib/serviceWorkflows';
import { getStatusKey, hasDeliveryRoute, Icon } from './DashboardShared';

export default function HistoryTab({
  searchTerm,
  setSearchTerm,
  orders,
  onReorder,
}) {
  return (
    <div>
      <div className="dash-filter-bar">
        <div className="dash-search-wrap">
          <Icon name="search" size={16} />
          <input
            id="history-search"
            className="dash-search-input"
            type="text"
            placeholder="Search request history…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="empty-state">
          <Icon name="file" size={30} />
          <h3>No request history</h3>
          <p>{searchTerm ? 'No results for that search.' : 'Completed and closed requests will appear here.'}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {orders.map(order => (
            <div key={order.id} className="history-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span className="order-id-badge">#{String(order.id).slice(-8).toUpperCase()}</span>
                  <span className={`status-pill ${getStatusKey(order.status)}`}>
                    <span className="status-pill-dot" />{order.status}
                  </span>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {new Date(order.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                  {' · '}
                  {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div style={{ fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.1rem' }}>{order.category}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.875rem' }}>
                {order.description?.slice(0, 90)}{order.description?.length > 90 ? '…' : ''}
              </div>

              <div className="history-meta-grid">
                {hasDeliveryRoute(order) ? (
                  <>
                    <div className="history-meta-item">
                      <span className="history-meta-label">Pickup</span>
                      <span className="history-meta-value">{order.pickupLocation}</span>
                    </div>
                    <div className="history-meta-item">
                      <span className="history-meta-label">Destination</span>
                      <span className="history-meta-value">{order.dropoffLocation}</span>
                    </div>
                  </>
                ) : (
                  <div className="history-meta-item">
                    <span className="history-meta-label">{getServiceWorkflow(order.category).locationLabel || 'Service location'}</span>
                    <span className="history-meta-value">{order.serviceDetails?.serviceLocation || 'Coordinated service'}</span>
                  </div>
                )}
                <div className="history-meta-item">
                  <span className="history-meta-label">Courier</span>
                  <span className="history-meta-value">{order.riderName || '—'}</span>
                </div>
                <div className="history-meta-item">
                  <span className="history-meta-label">Priority</span>
                  <span className="history-meta-value">{order.urgency || 'Standard'}</span>
                </div>
              </div>

              <div className="order-actions">
                {order.status === 'Completed' && (
                  <button
                    className="order-btn primary"
                    onClick={() => onReorder(order)}
                  >
                    <Icon name="plus" size={14} /> Request this service again
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
