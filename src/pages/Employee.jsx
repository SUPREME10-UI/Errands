import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getOrders, getRiders, updateOrder } from '../lib/dbHelper';
import DeliveryMap from '../components/DeliveryMap';
import MobileSidebarControls from '../components/MobileSidebarControls';
import PortalLogo from '../components/PortalLogo';
import RiderAssignmentForm from '../components/RiderAssignmentForm';
import './employee.css';

const shortOrderId = id => String(id || '').replace(/^order-/i, '').slice(0, 8);

export default function Employee() {
  const { userData, currentUser } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [dispatchOrderId, setDispatchOrderId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [toast, setToast] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    try {
      const [orderData, riderData] = await Promise.all([getOrders(), getRiders()]);
      setOrders(orderData);
      setRiders(riderData);
    } catch (error) {
      console.error('Unable to load front desk data:', error);
      notify('Unable to refresh front desk data.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = window.setInterval(loadData, 8000);
    return () => window.clearInterval(interval);
  }, [loadData]);

  const assignRider = async (order, rider) => {
    setAssigning(true);
    try {
      await updateOrder(order.id, {
        status: 'Order Ready',
        riderName: rider.name,
        riderPhone: rider.phone || null,
        riderVehicleType: rider.vehicleType || null,
        riderPlate: rider.plate || null,
        riderColor: rider.color || null,
      });
      notify(`${rider.name} assigned to order #${String(order.id).slice(0, 8)}.`);
      setSelectedTrackId(order.id);
      await loadData();
      setActiveTab('tracking');
    } catch (error) {
      console.error('Unable to assign rider:', error);
      notify('Unable to assign this rider.', 'danger');
    } finally {
      setAssigning(false);
    }
  };

  const filteredOrders = orders.filter(order =>
    !search ||
    [order.clientName, order.clientEmail, order.category, order.status, order.riderName]
      .some(value => String(value || '').toLowerCase().includes(search.toLowerCase()))
  );
  const pending = orders.filter(order => order.status === 'Pending Assignment' || !order.status);
  const active = orders.filter(order => order.status === 'Order Ready' || order.status === 'Out for Delivery');
  const completed = orders.filter(order => order.status === 'Completed');
  const trackableOrders = orders.filter(order =>
    order.riderName && !['Completed', 'Rejected'].includes(order.status)
  );
  const liveOrders = trackableOrders.filter(order => order.status === 'Out for Delivery');
  const trackedOrder = trackableOrders.find(order => order.id === selectedTrackId)
    || liveOrders[0]
    || trackableOrders[0]
    || null;
  const onDutyRiders = riders.filter(rider => rider.status === 'active' && rider.staffType !== 'employee');

  return (
    <div className="employee-wrapper">
      {toast && <div className={`admin-toast ${toast.type}`}>{toast.message}</div>}
      <MobileSidebarControls
        open={mobileMenuOpen}
        onToggle={() => setMobileMenuOpen(open => !open)}
        onClose={closeMobileMenu}
        sidebarId="employee-dashboard-sidebar"
      />

      <aside id="employee-dashboard-sidebar" className={`employee-sidebar mobile-portal-sidebar ${mobileMenuOpen ? 'is-open' : ''}`}>
        <div className="employee-brand">
          <PortalLogo />
          <p>Front Desk Portal</p>
        </div>
        <div className="employee-courier-card">
          <div className="employee-courier-name">{userData?.name || currentUser?.displayName || 'Front Desk Team'}</div>
          <div className="employee-courier-meta">
            <span>Client & dispatch coordination</span>
          </div>
        </div>
        <ul className="employee-nav">
          {[
            ['overview', 'Desk Overview'],
            ['orders', 'Incoming Orders'],
            ['dispatch', 'Rider Dispatch'],
            ['tracking', 'Rider Tracking'],
          ].map(([id, label]) => (
            <li key={id}>
              <button
                type="button"
                className={`employee-nav-btn ${activeTab === id ? 'active' : ''}`}
                onClick={() => { setActiveTab(id); closeMobileMenu(); }}
              >
                {label}
                {id === 'orders' && pending.length > 0 && <span className="employee-nav-badge">{pending.length}</span>}
                {id === 'tracking' && liveOrders.length > 0 && <span className="employee-nav-badge">{liveOrders.length}</span>}
              </button>
            </li>
          ))}
        </ul>
        <button className="btn btn-secondary btn-sm" style={{ marginTop: 'auto' }} onClick={() => navigate('/logout')}>
          Log Out
        </button>
      </aside>

      <main className="employee-content">
        <div className="employee-header">
          <div>
            <h1>{activeTab === 'overview' ? 'Front Desk Overview' : activeTab === 'orders' ? 'Incoming Orders' : activeTab === 'dispatch' ? 'Rider Dispatch' : 'Rider Tracking'}</h1>
            <p>{activeTab === 'tracking'
              ? 'Follow assigned deliveries and monitor rider GPS updates as they happen.'
              : 'Receive requests, confirm details, coordinate clients and assign riders.'}</p>
          </div>
          <button className="btn btn-secondary btn-sm" type="button" onClick={loadData}>Refresh</button>
        </div>

        {activeTab === 'overview' && (
          <>
            <div className="employee-stats-grid">
              <div className="employee-stat-card"><div className="employee-stat-title">Awaiting assignment</div><div className="employee-stat-val">{pending.length}</div></div>
              <div className="employee-stat-card"><div className="employee-stat-title">Active jobs</div><div className="employee-stat-val" style={{ color: 'var(--secondary)' }}>{active.length}</div></div>
              <div className="employee-stat-card"><div className="employee-stat-title">Riders available</div><div className="employee-stat-val" style={{ color: '#059669' }}>{onDutyRiders.length}</div></div>
              <div className="employee-stat-card"><div className="employee-stat-title">Completed</div><div className="employee-stat-val">{completed.length}</div></div>
            </div>
            <div className="admin-card">
              <div className="admin-card-header"><h2>Newest requests</h2></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Client</th><th>Service</th><th>Route</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {loading ? <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>Loading requests…</td></tr> :
                      pending.slice(0, 8).map(order => (
                        <tr key={order.id}>
                          <td><strong>{order.clientName || 'Client'}</strong><br /><small>{order.clientEmail}</small></td>
                          <td>{order.category}</td>
                          <td>{order.pickupLocation} → {order.dropoffLocation}</td>
                          <td>{order.status || 'Pending Assignment'}</td>
                          <td><button className="btn btn-primary btn-sm" onClick={() => { setDispatchOrderId(order.id); setActiveTab('dispatch'); }}>Assign rider</button></td>
                        </tr>
                      ))}
                    {!loading && pending.length === 0 && <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>No requests are waiting.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === 'tracking' && (
          <section className="employee-tracking">
            <div className="employee-tracking-heading">
              <div>
                <h2>Assigned rider deliveries</h2>
                <p>Rider locations refresh automatically while a delivery is in progress.</p>
              </div>
              <span className="employee-tracking-live-count">
                <i />
                {liveOrders.length} {liveOrders.length === 1 ? 'rider on route' : 'riders on route'}
              </span>
            </div>

            {loading ? (
              <div className="employee-tracking-empty">
                <p className="employee-tracking-loading">Loading assigned rider deliveries…</p>
              </div>
            ) : trackedOrder ? (
              <div className="employee-tracking-layout">
                <div className="employee-tracking-map">
                  <DeliveryMap order={trackedOrder} />
                </div>
                <aside className="employee-tracking-list">
                  <label htmlFor="employee-track-order">Choose a delivery</label>
                  <select
                    id="employee-track-order"
                    className="form-select"
                    value={trackedOrder.id}
                    onChange={event => setSelectedTrackId(event.target.value)}
                  >
                    {trackableOrders.map(order => (
                      <option key={order.id} value={order.id}>
                        {order.clientName || 'Client'} · #{shortOrderId(order.id)}
                      </option>
                    ))}
                  </select>

                  {trackableOrders.map(order => (
                    <button
                      type="button"
                      key={order.id}
                      className={`employee-track-order ${trackedOrder.id === order.id ? 'active' : ''}`}
                      onClick={() => setSelectedTrackId(order.id)}
                    >
                      <span className={`employee-track-status-dot ${order.status === 'Out for Delivery' ? 'live' : ''}`} />
                      <span className="employee-track-order-copy">
                        <strong>{order.riderName}</strong>
                        <small>{order.clientName || 'Client'} · {order.category || 'Delivery'}</small>
                      </span>
                      <span className={`badge ${order.status === 'Out for Delivery' ? 'badge-progress' : 'badge-assigned'}`}>
                        {order.status || 'Assigned'}
                      </span>
                    </button>
                  ))}
                  {trackedOrder.status !== 'Out for Delivery' && (
                    <p className="employee-track-waiting">
                      The rider’s route is ready. Live GPS will appear here after they start the delivery and share location.
                    </p>
                  )}
                </aside>
              </div>
            ) : (
              <div className="employee-tracking-empty">
                <div className="admin-empty">
                  <div className="admin-empty-icon"><MapPin size={24} /></div>
                  <h3>No rider deliveries to track</h3>
                  <p>Assign a rider to an order first. Once the rider starts delivery, their live location will appear here.</p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('dispatch')}>
                    Assign a rider
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {activeTab === 'dispatch' && (
          <div className="employee-dispatch-page">
            <RiderAssignmentForm
              orders={orders}
              riders={riders}
              onAssign={assignRider}
              saving={assigning}
              defaultOrderId={dispatchOrderId}
            />
            <div className="admin-card">
              <div className="admin-card-header">
                <h2>Dispatch queue</h2>
                <span>{orders.filter(order => !['Out for Delivery', 'Completed', 'Rejected'].includes(order.status)).length} deliveries ready for assignment</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Order / Client</th><th>Delivery</th><th>Status</th><th>Rider</th><th /></tr></thead>
                  <tbody>
                    {orders.filter(order => !['Out for Delivery', 'Completed', 'Rejected'].includes(order.status)).map(order => (
                      <tr key={order.id}>
                        <td><strong>#{shortOrderId(order.id)}</strong><br /><small>{order.clientName || 'Client'}</small></td>
                        <td>{order.pickupLocation || 'Pickup'} → {order.dropoffLocation || 'Drop-off'}</td>
                        <td>{order.status || 'Pending Assignment'}</td>
                        <td>{order.riderName || 'Not assigned'}</td>
                        <td>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDispatchOrderId(order.id)}>
                            Select delivery
                          </button>
                        </td>
                      </tr>
                    ))}
                    {orders.every(order => ['Out for Delivery', 'Completed', 'Rejected'].includes(order.status)) && (
                      <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>No deliveries are waiting for dispatch.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="admin-card">
            <div className="admin-card-header">
              <h2>All incoming orders</h2>
              <input className="admin-search" placeholder="Search client or order…" value={search} onChange={event => setSearch(event.target.value)} />
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>Order / Client</th><th>Service</th><th>Status</th><th>Assigned Rider</th><th>Actions</th></tr></thead>
                <tbody>
                  {filteredOrders.map(order => (
                    <tr key={order.id}>
                      <td><strong>#{String(order.id).slice(0, 10)}</strong><br /><small>{order.clientName}</small></td>
                      <td>{order.category}</td>
                      <td>{order.status || 'Pending Assignment'}</td>
                      <td>
                        {order.riderName || 'Unassigned'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                          {order.riderName && !['Completed', 'Rejected'].includes(order.status) && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => { setSelectedTrackId(order.id); setActiveTab('tracking'); }}
                            >
                              Track rider
                            </button>
                          )}
                          {!['Out for Delivery', 'Completed', 'Rejected'].includes(order.status) && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => { setDispatchOrderId(order.id); setActiveTab('dispatch'); }}
                            >
                              {order.riderName ? 'Change rider' : 'Assign rider'}
                            </button>
                          )}
                          {order.status === 'Completed' && 'Completed'}
                          {order.status === 'Rejected' && 'Rejected'}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>No orders found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
