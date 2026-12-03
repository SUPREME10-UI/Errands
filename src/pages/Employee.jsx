import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getOrders, getRiders, getRiderProfilePicture, getServices, updateOrder } from '../lib/dbHelper';
import DeliveryMap from '../components/DeliveryMap';
import AccountSettings from '../components/AccountSettings';
import ChatForum from '../components/ChatForum';
import useChatUnreadCount from '../hooks/useChatUnreadCount';
import MobileSidebarControls from '../components/MobileSidebarControls';
import RoleNavIcon from '../components/RoleNavIcon';
import SidebarCollapseButton from '../components/SidebarCollapseButton';
import PortalLogo from '../components/PortalLogo';
import RiderAssignmentForm from '../components/RiderAssignmentForm';
import { getServiceWorkflow } from '../lib/serviceWorkflows';
import './employee.css';

const shortOrderId = id => String(id || '').replace(/^order-/i, '').slice(0, 8);
const hasDeliveryRoute = order => Boolean(order?.pickupLocation && order?.dropoffLocation);

export default function Employee() {
  const { userData, currentUser } = useAuth();
  const { unreadCount: chatUnreadCount, markConversationRead } = useChatUnreadCount(
    'employee',
    currentUser?.uid || userData?.uid
  );
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [services, setServices] = useState([]);
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [dispatchOrderId, setDispatchOrderId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [toast, setToast] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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
      setServices(serviceData);
    } catch (error) {
      console.error('Unable to load front desk data:', error);
      notify('Unable to refresh front desk data.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    getServices().then(setServices).catch(error => {
      console.error('Unable to load service workflows for front desk:', error);
    });
  }, []);
  const workflowFor = title => getServiceWorkflow(
    title,
    services.find(service => service.title.toLowerCase() === String(title || '').toLowerCase())?.workflowConfig
  );

  useEffect(() => {
    loadData();
    const interval = window.setInterval(loadData, 8000);
    return () => window.clearInterval(interval);
  }, [loadData]);

  const employeeProfile = riders.find(rider =>
    rider.staffType === 'employee'
    && rider.email?.toLowerCase() === currentUser?.email?.toLowerCase()
  );

  useEffect(() => {
    let active = true;
    let imageUrl = '';
    if (!employeeProfile?.hasProfilePicture) {
      setProfilePictureUrl('');
      return undefined;
    }

    getRiderProfilePicture(employeeProfile.id).then(url => {
      imageUrl = url || '';
      if (active) {
        setProfilePictureUrl(imageUrl);
      } else if (imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }
    }).catch(error => {
      console.error('Unable to load employee profile picture:', error);
    });

    return () => {
      active = false;
      if (imageUrl.startsWith('blob:')) URL.revokeObjectURL(imageUrl);
    };
  }, [employeeProfile?.id, employeeProfile?.hasProfilePicture]);

  const assignRider = async (order, rider) => {
    setAssigning(true);
    try {
      await updateOrder(order.id, {
        status: 'Order Ready',
        riderId: rider.id,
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

  const updateCoordinationStatus = async (order, status) => {
    setAssigning(true);
    try {
      await updateOrder(order.id, { status });
      notify(status === 'Assigned' ? 'Coordination started.' : 'Service request marked complete.');
      await loadData();
    } catch (error) {
      console.error('Unable to update service coordination status:', error);
      notify('Unable to update this service request.', 'danger');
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
  const active = orders.filter(order => ['Assigned', 'Order Ready', 'Out for Delivery'].includes(order.status));
  const completed = orders.filter(order => order.status === 'Completed');
  const trackableOrders = orders.filter(order =>
    hasDeliveryRoute(order) && order.riderName && !['Completed', 'Rejected'].includes(order.status)
  );
  const deliveryOrders = orders.filter(hasDeliveryRoute);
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

      <aside id="employee-dashboard-sidebar" className={`employee-sidebar mobile-portal-sidebar ${mobileMenuOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'portal-sidebar-collapsed' : ''}`}>
        <SidebarCollapseButton
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(value => !value)}
          sidebarId="employee-dashboard-sidebar"
        />
        <div className="employee-brand">
          <PortalLogo />
          <p>Front Desk Portal</p>
        </div>
        <div className="employee-courier-card">
          <div className="employee-courier-identity">
            <span className="employee-profile-avatar">
              {profilePictureUrl
                ? <img src={profilePictureUrl} alt={`${userData?.name || 'Employee'} profile`} />
                : <UserRound size={20} />}
            </span>
            <div>
              <div className="employee-courier-name">{userData?.name || currentUser?.displayName || 'Front Desk Team'}</div>
              <div className="employee-courier-meta">
                <span>Client & dispatch coordination</span>
              </div>
            </div>
          </div>
        </div>
        <ul className="employee-nav">
          {[
            ['overview', 'Desk Overview', 'LayoutDashboard'],
            ['orders', 'Incoming Orders', 'ClipboardList'],
            ['chat', 'Chat Forum', 'MessageCircle'],
            ['dispatch', 'Rider Dispatch', 'Truck'],
            ['tracking', 'Rider Tracking', 'MapPin'],
            ['settings', 'Settings', 'Settings'],
          ].map(([id, label, icon]) => (
            <li key={id}>
              <button
                type="button"
                className={`employee-nav-btn ${activeTab === id ? 'active' : ''}`}
                aria-label={id === 'chat' && chatUnreadCount > 0 ? `${label}, ${chatUnreadCount} unread conversations` : label}
                title={sidebarCollapsed ? label : undefined}
                onClick={() => { setActiveTab(id); closeMobileMenu(); }}
              >
                <RoleNavIcon name={icon} size={18} />
                <span>{label}</span>
                {id === 'chat' && chatUnreadCount > 0 && <span className="employee-nav-badge">{chatUnreadCount}</span>}
                {id === 'orders' && pending.length > 0 && <span className="employee-nav-badge">{pending.length}</span>}
                {id === 'tracking' && liveOrders.length > 0 && <span className="employee-nav-badge">{liveOrders.length}</span>}
              </button>
            </li>
          ))}
        </ul>
        <button className="btn btn-secondary btn-sm employee-logout" style={{ marginTop: 'auto' }} aria-label="Log out" title="Log out" onClick={() => navigate('/logout')}>
          <RoleNavIcon name="LogOut" size={17} /><span>Log Out</span>
        </button>
      </aside>

      <main className="employee-content">
        <div className="employee-header">
          <div>
            <h1>{activeTab === 'overview' ? 'Front Desk Overview' : activeTab === 'orders' ? 'Incoming Orders' : activeTab === 'chat' ? 'Chat Forum' : activeTab === 'dispatch' ? 'Rider Dispatch' : activeTab === 'settings' ? 'Account Settings' : 'Rider Tracking'}</h1>
            <p>{activeTab === 'chat'
              ? 'Respond to clients and use a separate private channel to message Admin. Client-rider chats remain private.'
              : activeTab === 'tracking'
              ? 'Follow active delivery routes and monitor rider GPS updates as they happen.'
              : activeTab === 'settings'
                ? 'Manage your profile information, photo, and account security.'
                : 'Receive requests, confirm details, coordinate clients and assign riders.'}</p>
          </div>
          {activeTab !== 'settings' && <button className="btn btn-secondary btn-sm" type="button" onClick={loadData}>Refresh</button>}
        </div>

        {activeTab === 'settings' && <AccountSettings variant="employee" />}
        {activeTab === 'chat' && (
          <ChatForum
            role="employee"
            displayName={userData?.name || currentUser?.displayName || 'Front Desk'}
            onConversationRead={markConversationRead}
          />
        )}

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
                  <thead><tr><th>Client</th><th>Service</th><th>Route / location</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {loading ? <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>Loading requests…</td></tr> :
                      pending.slice(0, 8).map(order => (
                        <tr key={order.id}>
                          <td><strong>{order.clientName || 'Client'}</strong><br /><small>{order.clientEmail}</small></td>
                          <td>{order.category}</td>
                          <td>{hasDeliveryRoute(order)
                            ? `${order.pickupLocation} → ${order.dropoffLocation}`
                            : order.serviceDetails?.serviceLocation || workflowFor(order.category).title}</td>
                          <td>{order.status || 'Pending Assignment'}</td>
                          <td>{hasDeliveryRoute(order) ? (
                            <button className="btn btn-primary btn-sm" onClick={() => { setDispatchOrderId(order.id); setActiveTab('dispatch'); }}>Assign rider</button>
                          ) : (
                            <button
                              className="btn btn-primary btn-sm"
                              disabled={assigning}
                              onClick={() => updateCoordinationStatus(order, 'Assigned')}
                            >
                              Start coordination
                            </button>
                          )}</td>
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
              orders={deliveryOrders}
              riders={riders}
              onAssign={assignRider}
              saving={assigning}
              defaultOrderId={dispatchOrderId}
            />
            <div className="admin-card">
              <div className="admin-card-header">
                <h2>Dispatch queue</h2>
                <span>{deliveryOrders.filter(order => !['Out for Delivery', 'Completed', 'Rejected'].includes(order.status)).length} deliveries ready for assignment</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Order / Client</th><th>Delivery</th><th>Status</th><th>Rider</th><th /></tr></thead>
                  <tbody>
                    {deliveryOrders.filter(order => !['Out for Delivery', 'Completed', 'Rejected'].includes(order.status)).map(order => (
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
                    {deliveryOrders.every(order => ['Out for Delivery', 'Completed', 'Rejected'].includes(order.status)) && (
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
                      <td>
                        <div>{order.category}</div>
                        {!hasDeliveryRoute(order) && order.serviceDetails && (
                          <small>
                            {workflowFor(order.category).fields
                              .filter(field => order.serviceDetails[field.name])
                              .map(field => `${field.label}: ${order.serviceDetails[field.name]}`)
                              .join(' · ')}
                          </small>
                        )}
                        <details>
                          <summary>Handling steps</summary>
                          <ol>{workflowFor(order.category).steps.map(step => <li key={step}>{step}</li>)}</ol>
                        </details>
                      </td>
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
                          {hasDeliveryRoute(order) && !['Out for Delivery', 'Completed', 'Rejected'].includes(order.status) && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => { setDispatchOrderId(order.id); setActiveTab('dispatch'); }}
                            >
                              {order.riderName ? 'Change rider' : 'Assign rider'}
                            </button>
                          )}
                          {!hasDeliveryRoute(order) && !['Completed', 'Rejected'].includes(order.status) && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={assigning}
                              onClick={() => updateCoordinationStatus(order, order.status === 'Assigned' ? 'Completed' : 'Assigned')}
                            >
                              {order.status === 'Assigned' ? 'Mark complete' : 'Start coordination'}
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
