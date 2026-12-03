import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { 
  getServices, 
  saveService, 
  deleteService, 
  getContactMessages, 
  updateContactStatus, 
  deleteContactMessage, 
  getRiders,
  getRiderProfilePicture,
  saveRider,
  sendStaffPasswordSetupLink,
  deleteRider,
  getStaffActivityLogs,
  getUsers,
  updateUserRole,
  getOrders,
  updateOrder,
  deleteOrder
} from '../lib/dbHelper';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import DeliveryMap from '../components/DeliveryMap';
import PortalLogo from '../components/PortalLogo';
import MobileSidebarControls from '../components/MobileSidebarControls';
import RoleNavIcon from '../components/RoleNavIcon';
import SidebarCollapseButton from '../components/SidebarCollapseButton';
import RiderAssignmentForm from '../components/RiderAssignmentForm';
import AccountSettings from '../components/AccountSettings';
import ChatForum from '../components/ChatForum';
import StaffDirectChat from '../components/StaffDirectChat';
import useChatUnreadCount from '../hooks/useChatUnreadCount';
import { useAuth } from '../context/AuthContext';
import { isDemoMode as isDemo } from '../lib/runtimeMode';
import { createProfilePictureDataUrl } from '../lib/profilePicture';
import { normalizeGhanaCardNumber } from '../lib/ghanaCard';
import { createWorkflowConfig, getServiceWorkflow } from '../lib/serviceWorkflows';
import '../components/service-request-fields.css';
import './admin.css';

const hasDeliveryRoute = order => Boolean(order?.pickupLocation && order?.dropoffLocation);

/* ── Lucide-style inline SVG icons ─────────────────── */
const Icon = ({ name, size = 18 }) => {
  const icons = {
    Package: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="16.5" y1="9.4" x2="7.5" y2="4.21" /><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" />
      </svg>
    ),
    Wrench: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    ),
    Truck: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="3" width="15" height="13" rx="2" ry="2" />
        <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
        <circle cx="5.5" cy="18.5" r="2.5" />
        <circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    ),
    Users: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
    Mail: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
      </svg>
    ),
    Plus: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    ),
    Edit: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
      </svg>
    ),
    Trash: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      </svg>
    ),
    Check: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    ),
    CheckCircle: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
    Archive: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" />
      </svg>
    ),
    Refresh: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
      </svg>
    ),
    X: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    ),
    Briefcase: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    ),
    Plane: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m17.8 19.2 1.2-7.2 3.2-3.2a2 2 0 0 0-2.8-2.8l-3.2 3.2-7.2 1.2L3 6l-2 2 4.2 5.2L4 17l3.8-1.2L13 20l2-2-2.8-6.8z" />
      </svg>
    ),
    ShoppingCart: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
      </svg>
    ),
    Home: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9M9 21v-7h6v7" />
      </svg>
    ),
    FileText: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h8" />
      </svg>
    ),
    Camera: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 4h-4L8 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-4z" /><circle cx="12" cy="13" r="3" />
      </svg>
    ),
    Search: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
    ArrowRight: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
      </svg>
    ),
    ExternalLink: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    ),
    LogOut: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
    ),
    MapPin: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    ),
    Target: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="1" />
      </svg>
    ),
    Settings: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a7.8 7.8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a7.8 7.8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a7.8 7.8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a7.8 7.8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.9z" />
      </svg>
    )
  };
  return icons[name] || <svg width={size} height={size} viewBox="0 0 24 24" />;
};

/* ── Toast component ──────────────────────────────── */
function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className={`admin-toast ${toast.type}`}>
      {toast.message}
    </div>
  );
}

/* ── Confirm Dialog ───────────────────────────────── */
function ConfirmDialog({ open, message, onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="admin-modal-overlay open" onClick={onCancel}>
      <div className="admin-modal" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Are you sure?</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>{message}</p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm}>Confirm Delete</button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   ORDERS TAB
═══════════════════════════════════════════════════ */
function OrdersTab({ triggerToast }) {
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStatus, setModalStatus] = useState('');
  const [modalRider, setModalRider] = useState('');
  const [modalRiderId, setModalRiderId] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState(null);

  // Rider vehicle detail fields for the modal
  const [modalRiderPhone, setModalRiderPhone] = useState('');
  const [modalRiderVehicle, setModalRiderVehicle] = useState('');
  const [modalRiderPlate, setModalRiderPlate] = useState('');
  const [modalRiderColor, setModalRiderColor] = useState('');

  const fetchOrders = useCallback(async () => {
    try {
      const [list, ridersList] = await Promise.all([getOrders(), getRiders()]);
      setOrders(list);
      setRiders(ridersList);
      setLoadError('');
    } catch (err) {
      console.error('Error fetching orders:', err);
      setLoadError('Orders and courier data could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    getServices().then(setServices).catch(error => {
      console.error('Unable to load service workflows for order management:', error);
    });
  }, []);
  const workflowFor = title => getServiceWorkflow(
    title,
    services.find(service => service.title.toLowerCase() === String(title || '').toLowerCase())?.workflowConfig
  );

  useEffect(() => {
    fetchOrders();
    const iv = setInterval(fetchOrders, 8000);
    return () => clearInterval(iv);
  }, [fetchOrders]);

  const openModal = order => {
    setSelectedOrder(order);
    setModalStatus(order.status || 'Pending Assignment');
    const assignedRider = riders.find(rider => String(rider.id) === String(order.riderId || ''));
    setModalRiderId(assignedRider?.id || '');
    setModalRider(assignedRider?.name || order.riderName || '');
    setModalRiderPhone(order.riderPhone || '');
    setModalRiderVehicle(order.riderVehicleType || '');
    setModalRiderPlate(order.riderPlate || '');
    setModalRiderColor(order.riderColor || '');
    setModalOpen(true);
  };

  const handleSelectCourierPreset = riderId => {
    const found = riders.find(rider => rider.id === riderId && rider.staffType !== 'employee' && rider.status === 'active');
    setModalRiderId(found?.id || '');
    if (found) {
      setModalRider(found.name);
      setModalRiderPhone(found.phone || '');
      setModalRiderVehicle(found.vehicleType || 'Motorcycle');
      setModalRiderPlate(found.plate || '');
      setModalRiderColor(found.color || '');
    } else {
      setModalRider('');
      setModalRiderPhone('');
      setModalRiderVehicle('');
      setModalRiderPlate('');
      setModalRiderColor('');
    }
  };

  const saveOrder = async () => {
    if (!selectedOrder) return;
    setSaving(true);
    try {
      const riderData = hasDeliveryRoute(selectedOrder) ? {
        riderId: modalRiderId || null,
        riderName: modalRiderId ? modalRider.trim() || null : null,
        riderPhone: modalRiderPhone.trim() || null,
        riderVehicleType: modalRiderVehicle.trim() || null,
        riderPlate: modalRiderPlate.trim() || null,
        riderColor: modalRiderColor.trim() || null,
      } : {};

      await updateOrder(selectedOrder.id, {
        status: modalStatus,
        ...riderData
      });

      triggerToast('Order updated successfully!', 'success');
      setModalOpen(false);
      fetchOrders();
    } catch (err) {
      console.error('Save order error:', err);
      triggerToast('Failed to update order.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrder = async (id) => {
    try {
      await deleteOrder(id);
      triggerToast('Order deleted.', 'info');
      setConfirmDeleteOrder(null);
      if (selectedOrder?.id === id) setModalOpen(false);
      fetchOrders();
    } catch {
      triggerToast('Failed to delete order.', 'danger');
    }
  };

  const badgeClass = s => ({
    'Pending Assignment': 'badge-pending',
    'Order Ready': 'badge-assigned',
    'Out for Delivery': 'badge-progress',
    Completed: 'badge-completed',
  }[s] || 'badge-pending');

  const filtered = orders.filter(o => {
    const matchSearch =
      !search ||
      (o.clientName || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.clientEmail || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.category || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.pickupLocation || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.dropoffLocation || '').toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'All' || o.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const counts = {
    total: orders.length,
    pending: orders.filter(o => o.status === 'Pending Assignment').length,
    inProgress: orders.filter(o => o.status === 'Out for Delivery').length,
    completed: orders.filter(o => o.status === 'Completed').length,
  };

  return (
    <>
      {loadError && (
        <div className="admin-load-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchOrders}>Retry</button>
        </div>
      )}
      {/* Stats */}
      <div className="admin-stats-row">
        <div className="admin-stat-card">
          <span className="stat-label">Total Orders</span>
          <span className="stat-value">{counts.total}</span>
          <span className="stat-sub">All bookings</span>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">Pending</span>
          <span className="stat-value" style={{ color: 'var(--warning)' }}>{counts.pending}</span>
          <span className="stat-sub">Awaiting assignment</span>
        </div>
        <div className="admin-stat-card accent">
          <span className="stat-label">Out for Delivery</span>
          <span className="stat-value">{counts.inProgress}</span>
          <span className="stat-sub">Active runs</span>
        </div>
        <div className="admin-stat-card success">
          <span className="stat-label">Completed</span>
          <span className="stat-value">{counts.completed}</span>
          <span className="stat-sub">Delivered</span>
        </div>
      </div>

      {/* Table card */}
      <div className="admin-card">
        <div className="admin-card-header">
          <h2>Orders</h2>
          <div className="admin-filter-row">
            <div className="admin-search-wrapper">
              <span className="admin-search-icon">
                <Icon name="Search" size={15} />
              </span>
              <input
                className="admin-search"
                placeholder="Search client, category, route…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="admin-filter-select" style={{ width: '160px', height: '38px' }}>
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Statuses</SelectItem>
                <SelectItem value="Pending Assignment">Pending Assignment</SelectItem>
                <SelectItem value="Order Ready">Order Ready</SelectItem>
                <SelectItem value="Out for Delivery">Out for Delivery</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            <button className="btn btn-secondary btn-sm" onClick={fetchOrders} style={{ height: '38px', padding: '0 1rem' }}>
              <Icon name="Refresh" size={14} /> Refresh
            </button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Client</th>
                <th>Category</th>
                <th>Route / Service location</th>
                <th>Assigned team</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading orders…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="7">
                    <div className="admin-empty">
                      <div className="admin-empty-icon"><Icon name="Package" size={24} /></div>
                      <h3>No orders found</h3>
                      <p>Orders will appear here once clients submit bookings.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(order => (
                  <tr key={order.id}>
                    <td>
                      <code style={{ fontSize: '0.78rem', background: 'var(--bg-light)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                        {String(order.id).slice(0, 10)}
                      </code>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.clientName || '—'}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{order.clientEmail}</div>
                    </td>
                    <td>
                      <div>{order.category}</div>
                      <span className={`badge ${order.urgency === 'Express' ? 'badge-urgent' : 'badge-progress'}`} style={{ marginTop: '0.2rem' }}>
                        {order.urgency}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-main)', maxWidth: '240px' }}>
                        {hasDeliveryRoute(order) ? (
                          <>
                            <div><Icon name="MapPin" size={13} /> {order.pickupLocation}</div>
                            <div style={{ marginTop: '0.2rem' }}><Icon name="Target" size={13} /> {order.dropoffLocation}</div>
                          </>
                        ) : (
                          <div>
                            {order.serviceDetails?.serviceLocation
                              || workflowFor(order.category).locationLabel
                              || 'Coordinated service'}
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      {order.riderName ? (
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{order.riderName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{order.riderPlate || order.riderPhone}</div>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Unassigned</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${badgeClass(order.status)}`}>{order.status}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        {order.status === 'Out for Delivery' && (
                          <button className="btn btn-primary btn-sm" onClick={() => openModal(order)}>
                            <Icon name="MapPin" size={13} /> Track live
                          </button>
                        )}
                        <button className="btn btn-secondary btn-sm" onClick={() => openModal(order)}>
                          <Icon name="Edit" size={13} /> Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Order Modal */}
      <div className={`admin-modal-overlay ${modalOpen ? 'open' : ''}`} onClick={() => setModalOpen(false)}>
        <div className="admin-modal admin-order-modal" style={{ maxWidth: 1000, padding: 0, overflow: 'hidden', display: 'flex', minHeight: 520 }} onClick={e => e.stopPropagation()}>

          <div style={{ flex: 1, padding: '2rem 2.5rem', borderRight: '1px solid var(--border-color)', overflowY: 'auto' }}>
            <button className="admin-modal-close" onClick={() => setModalOpen(false)}><Icon name="X" size={16} /></button>
            <h2>Manage Service Request</h2>
            <p className="modal-subtitle">ID: {selectedOrder?.id} &bull; Client: {selectedOrder?.clientName}</p>

            {selectedOrder && (
              <div className="service-request-overview" style={{ marginBottom: '1.25rem' }}>
                <span className="service-request-kicker">REQUEST DETAILS</span>
                <h3>{workflowFor(selectedOrder.category).title}</h3>
                <p>{selectedOrder.description}</p>
                {workflowFor(selectedOrder.category).fields
                  .filter(field => selectedOrder.serviceDetails?.[field.name])
                  .map(field => (
                    <p key={field.name}>
                      <strong>{field.label}:</strong> {selectedOrder.serviceDetails[field.name]}
                    </p>
                  ))}
                {selectedOrder.serviceDetails?.serviceLocation && (
                  <p>
                    <strong>{workflowFor(selectedOrder.category).locationLabel || 'Service location'}:</strong>{' '}
                    {selectedOrder.serviceDetails.serviceLocation}
                  </p>
                )}
                <strong>Handling steps</strong>
                <ol>
                  {workflowFor(selectedOrder.category).steps.map(step => <li key={step}>{step}</li>)}
                </ol>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Order Status</label>
              <Select value={modalStatus} onValueChange={setModalStatus}>
                <SelectTrigger className="form-select">
                  <SelectValue placeholder="Select Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Pending Assignment"><span className="admin-select-option"><i className="admin-select-dot pending" />Pending Assignment</span></SelectItem>
                  <SelectItem value="Assigned"><span className="admin-select-option"><i className="admin-select-dot ready" />{selectedOrder && hasDeliveryRoute(selectedOrder) ? 'Assigned' : 'Coordinator Assigned'}</span></SelectItem>
                  {selectedOrder && hasDeliveryRoute(selectedOrder) && (
                    <>
                      <SelectItem value="Order Ready"><span className="admin-select-option"><i className="admin-select-dot ready" />Order Ready</span></SelectItem>
                      <SelectItem value="Out for Delivery"><span className="admin-select-option"><i className="admin-select-dot transit" />Out for Delivery</span></SelectItem>
                    </>
                  )}
                  <SelectItem value="Completed"><span className="admin-select-option"><i className="admin-select-dot completed" />Completed</span></SelectItem>
                  <SelectItem value="Rejected"><span className="admin-select-option"><i className="admin-select-dot rejected" />Rejected</span></SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Courier assignment is reserved for requests with an actual transport route. */}
            {selectedOrder && hasDeliveryRoute(selectedOrder) && (
              <div style={{ background: 'var(--bg-light)', borderRadius: 'var(--radius-sm)', padding: '1.25rem', marginTop: '1.25rem', border: '1px solid var(--border-color)' }}>
                <p style={{ fontSize: '0.85rem', color: 'var(--primary)', marginBottom: '1rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Courier & Vehicle Assignment
                </p>

                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="form-label">Assign Registered Rider</label>
                  <Select value={modalRiderId || 'unassigned'} onValueChange={handleSelectCourierPreset}>
                    <SelectTrigger className="form-select">
                      <SelectValue placeholder="Choose a rider..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">-- Unassigned --</SelectItem>
                      {riders.filter(r => r.staffType !== 'employee' && (r.status === 'active' || r.id === selectedOrder.riderId)).map(r => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} &mdash; {r.vehicleType} ({r.plate || 'No plate'})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="form-row" style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label">Phone</label>
                    <input className="form-input" value={modalRiderPhone} readOnly aria-label="Rider phone" />
                  </div>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label">Vehicle Type</label>
                    <Select value={modalRiderVehicle || 'none'} disabled>
                      <SelectTrigger className="form-select">
                        <SelectValue placeholder="Select…" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Select…</SelectItem>
                        <SelectItem value="Motorcycle">Motorcycle</SelectItem>
                        <SelectItem value="Car">Car</SelectItem>
                        <SelectItem value="Van">Van</SelectItem>
                        <SelectItem value="Tricycle">Tricycle</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="form-row" style={{ display: 'flex', gap: '1rem' }}>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label">Plate Number</label>
                    <input className="form-input" value={modalRiderPlate} readOnly aria-label="Rider plate number" />
                  </div>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label">Vehicle Color</label>
                    <input className="form-input" value={modalRiderColor} readOnly aria-label="Rider vehicle color" />
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={saveOrder} disabled={saving}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
              <button className="btn btn-danger" type="button" onClick={() => setConfirmDeleteOrder(selectedOrder.id)}>
                Delete Order
              </button>
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 0, display: 'flex', padding: '1rem', background: 'var(--bg-main)' }}>
            {selectedOrder && hasDeliveryRoute(selectedOrder) ? (
              <DeliveryMap order={selectedOrder} />
            ) : (
              <div className="service-request-overview" style={{ alignSelf: 'stretch', flex: 1 }}>
                <span className="service-request-kicker">COORDINATION WORKFLOW</span>
                <h3>{selectedOrder ? workflowFor(selectedOrder.category).title : 'Service request'}</h3>
                <p>Review the request scope, confirm responsibilities and costs with the client, then coordinate the approved work and share an update.</p>
                {selectedOrder && workflowFor(selectedOrder.category).steps.map((step, index) => (
                  <p key={step}><strong>{index + 1}.</strong> {step}</p>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>

      <ConfirmDialog
        open={!!confirmDeleteOrder}
        message="This order will be permanently deleted from the database. This action cannot be undone."
        onConfirm={() => handleDeleteOrder(confirmDeleteOrder)}
        onCancel={() => setConfirmDeleteOrder(null)}
      />
    </>
  );
}

function TrackingTab() {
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

/* ═══════════════════════════════════════════════════
   SERVICES & PRICING TAB (Total Control for Admin)
═══════════════════════════════════════════════════ */
const ICON_OPTIONS = ['Briefcase', 'Truck', 'Plane', 'ShoppingCart', 'Home', 'FileText', 'Camera', 'Wrench', 'Package', 'Mail'];
const BADGE_OPTIONS = ['Corporate', 'Logistics', 'Support', 'Personal', 'Property', 'Compliance', 'Inspections', 'Premium'];

const createEmptyService = () => ({
  title: '',
  badge: 'Corporate',
  desc: '',
  iconName: 'Briefcase',
  basePrice: 50,
  bullets: ['', '', ''],
  workflowConfig: { ...createWorkflowConfig(''), pricingMode: 'starting' }
});

function DispatchTab({ triggerToast }) {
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

function ServicesTab({ triggerToast }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [form, setForm] = useState(createEmptyService);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadServices = useCallback(async () => {
    try {
      const list = await getServices();
      setServices(list);
    } catch (err) {
      console.error(err);
      triggerToast('Unable to load services. Please refresh and try again.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadServices(); }, [loadServices]);

  const openAddModal = () => {
    setEditingService(null);
    setForm(createEmptyService());
    setModalOpen(true);
  };

  const openEditModal = svc => {
    setEditingService(svc);
    setForm({
      ...svc,
      bullets: svc.bullets?.length ? [...svc.bullets] : ['', '', ''],
      workflowConfig: {
        ...createWorkflowConfig(svc.title),
        ...(svc.workflowConfig || {}),
        pricingMode: svc.workflowConfig?.pricingMode || 'fixed',
        fields: (svc.workflowConfig?.fields || createWorkflowConfig(svc.title).fields)
          .map(field => ({ ...field, options: [...(field.options || [])] })),
        steps: [...(svc.workflowConfig?.steps || createWorkflowConfig(svc.title).steps)]
      },
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { triggerToast('Service title is required.', 'danger'); return; }
    const workflow = form.workflowConfig;
    if (!workflow.steps.some(step => step.trim())) {
      triggerToast('Add at least one service handling step.', 'danger');
      return;
    }
    const fieldNames = workflow.fields.map(field => field.name.trim());
    if (fieldNames.some(name => !/^[a-zA-Z][a-zA-Z0-9]*$/.test(name))
      || new Set(fieldNames).size !== fieldNames.length) {
      triggerToast('Each customer question needs a unique field key using letters and numbers only.', 'danger');
      return;
    }
    if (workflow.fields.some(field => !field.label.trim())) {
      triggerToast('Add a label for each customer question.', 'danger');
      return;
    }
    if (workflow.fields.some(field => field.type === 'select' && !field.options.some(option => option.trim()))) {
      triggerToast('Add at least one choice for every dropdown question.', 'danger');
      return;
    }
    if (workflow.fields.length > 20 || workflow.steps.length > 20
      || workflow.fields.some(field => field.type === 'select' && field.options.length > 30)) {
      triggerToast('Use up to 20 questions and handling steps, and up to 30 choices per dropdown.', 'danger');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        basePrice: workflow.pricingMode === 'quote' ? 0 : Number(form.basePrice) || 0,
        bullets: form.bullets.filter(b => b.trim()),
        workflowConfig: {
          ...workflow,
          description: form.desc.trim(),
          fields: workflow.fields.map(field => ({
            ...field,
            name: field.name.trim(),
            label: field.label.trim(),
            options: field.type === 'select' ? field.options.map(option => option.trim()).filter(Boolean) : []
          })),
          steps: workflow.steps.map(step => step.trim()).filter(Boolean)
        },
        id: editingService?.id,
      };
      await saveService(payload);
      triggerToast(editingService ? 'Service & pricing updated!' : 'New service added successfully!', 'success');
      setModalOpen(false);
      loadServices();
    } catch (err) {
      triggerToast(err.message || 'Failed to save service.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async id => {
    try {
      await deleteService(id);
      triggerToast('Service deleted.', 'info');
      loadServices();
    } catch {
      triggerToast('Failed to delete service.', 'danger');
    } finally {
      setConfirmDelete(null);
    }
  };

  const updateBullet = (i, val) => {
    const bullets = [...form.bullets];
    bullets[i] = val;
    setForm(f => ({ ...f, bullets }));
  };
  const updateWorkflow = updates => {
    setForm(current => ({
      ...current,
      workflowConfig: { ...current.workflowConfig, ...updates }
    }));
  };
  const updateWorkflowField = (index, updates) => {
    const fields = [...form.workflowConfig.fields];
    fields[index] = { ...fields[index], ...updates };
    updateWorkflow({ fields });
  };
  const updateWorkflowStep = (index, value) => {
    const steps = [...form.workflowConfig.steps];
    steps[index] = value;
    updateWorkflow({ steps });
  };
  const pricingLabel = service => {
    const mode = service.workflowConfig?.pricingMode || 'fixed';
    if (mode === 'quote') return 'Custom quote';
    return `GHS ${service.basePrice}${mode === 'starting' ? ' starting from' : ' fixed fee'}`;
  };

  return (
    <>
      <div className="admin-card">
        <div className="admin-card-header">
          <div>
            <h2>Services & Pricing Control</h2>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Manage all service categories, edit base pricing (in GHS), and publish new service offerings.
            </p>
          </div>
          <button className="btn btn-primary" onClick={openAddModal}>
            <Icon name="Plus" size={15} /> Add New Service
          </button>
        </div>

        {loading ? (
          <div className="admin-empty"><p>Loading services…</p></div>
        ) : services.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon"><Icon name="Wrench" size={24} /></div>
            <h3>No services yet</h3>
            <p>Click "Add New Service" to create your first offering.</p>
            <button className="btn btn-primary" onClick={openAddModal}><Icon name="Plus" size={15} /> Add Service</button>
          </div>
        ) : (
          <div className="service-grid">
            {services.map(svc => (
              <div key={svc.id} className="service-item-card">
                <div className="service-item-card-top">
                  <div className="service-item-icon"><Icon name={svc.iconName || 'Briefcase'} size={20} /></div>
                  <div style={{ flex: 1 }}>
                    <h3>{svc.title}</h3>
                    <span className="badge badge-progress" style={{ marginTop: '0.25rem', display: 'inline-flex' }}>{svc.badge}</span>
                  </div>
                  <div className="action-group" style={{ flexShrink: 0 }}>
                    <button className="btn-icon" title="Edit Pricing & Details" onClick={() => openEditModal(svc)}><Icon name="Edit" size={14} /></button>
                    <button className="btn-icon danger" title="Delete" onClick={() => setConfirmDelete(svc.id)}><Icon name="Trash" size={14} /></button>
                  </div>
                </div>
                <p className="service-item-desc">{svc.desc}</p>
                {svc.bullets?.length > 0 && (
                  <ul style={{ margin: 0, padding: '0 0 0 1.1rem', listStyle: 'disc' }}>
                    {svc.bullets.map((b, i) => b && <li key={i} style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.15rem' }}>{b}</li>)}
                  </ul>
                )}
                <div className="service-item-price" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                  <div>
                    <strong style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>{pricingLabel(svc)}</strong>
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(svc)}>
                    Change Price
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <div className={`admin-modal-overlay ${modalOpen ? 'open' : ''}`} onClick={() => setModalOpen(false)}>
        <div className="admin-modal" style={{ maxWidth: 820, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
          <button className="admin-modal-close" onClick={() => setModalOpen(false)}><Icon name="X" size={16} /></button>
          <h2>{editingService ? 'Design Service' : 'Design a New Service'}</h2>
          <p className="modal-subtitle">Set the price, what customers will be asked, and the steps your team will follow.</p>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Service Title *</label>
              <input className="form-input" placeholder="e.g. Express Courier" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Badge / Category</label>
              <Select value={form.badge} onValueChange={v => setForm(f => ({ ...f, badge: v }))}>
                <SelectTrigger className="form-select">
                  <SelectValue placeholder="Select Badge" />
                </SelectTrigger>
                <SelectContent>
                  {BADGE_OPTIONS.map(b => (
                    <SelectItem key={b} value={b}>
                      <span className="admin-select-option"><i className="admin-category-mark" />{b}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Icon</label>
              <Select value={form.iconName} onValueChange={v => setForm(f => ({ ...f, iconName: v }))}>
                <SelectTrigger className="form-select">
                  <SelectValue placeholder="Select Icon" />
                </SelectTrigger>
                <SelectContent>
                  {ICON_OPTIONS.map(i => (
                    <SelectItem key={i} value={i}>
                      <span className="admin-select-option"><span className="admin-icon-preview"><Icon name={i} size={15} /></span>{i}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="form-group">
              <label className="form-label">Pricing style</label>
              <Select value={form.workflowConfig.pricingMode} onValueChange={pricingMode => updateWorkflow({ pricingMode })}>
                <SelectTrigger className="form-select"><SelectValue placeholder="Choose pricing style" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed service price</SelectItem>
                  <SelectItem value="starting">Starting price (final quote after review)</SelectItem>
                  <SelectItem value="quote">Quote required before work</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.workflowConfig.pricingMode !== 'quote' && (
            <div className="form-group">
              <label className="form-label">
                {form.workflowConfig.pricingMode === 'starting' ? 'Starting Price (GHS) *' : 'Fixed Price (GHS) *'}
              </label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                value={form.basePrice}
                onChange={e => setForm(current => ({ ...current, basePrice: e.target.value }))}
                style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--primary)' }}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" rows={3} placeholder="Short description of the service…" value={form.desc} onChange={e => setForm(f => ({ ...f, desc: e.target.value }))} />
          </div>

          <section className="staff-type-details" aria-labelledby="service-intake-heading">
            <div className="staff-type-details-heading">
              <h3 id="service-intake-heading">Customer request form</h3>
              <p>Design the questions customers answer when booking this service.</p>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Location requirements</label>
                <Select value={form.workflowConfig.locationMode} onValueChange={locationMode => updateWorkflow({ locationMode })}>
                  <SelectTrigger className="form-select"><SelectValue placeholder="Choose location rules" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No location needed</SelectItem>
                    <SelectItem value="single">One required service location</SelectItem>
                    <SelectItem value="optional-single">One optional service location</SelectItem>
                    <SelectItem value="route">Required pickup and destination</SelectItem>
                    <SelectItem value="optional-route">Ask if pickup/delivery is needed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(form.workflowConfig.locationMode === 'single' || form.workflowConfig.locationMode === 'optional-single') && (
                <div className="form-group">
                  <label className="form-label">Location field label</label>
                  <input className="form-input" value={form.workflowConfig.locationLabel || ''} onChange={e => updateWorkflow({ locationLabel: e.target.value })} placeholder="e.g. Property address" maxLength={120} />
                </div>
              )}
            </div>
            {form.workflowConfig.locationMode !== 'none' && (
              <div className="form-group">
                <label className="form-label">Location instructions</label>
                <input className="form-input" value={form.workflowConfig.locationPrompt || ''} onChange={e => updateWorkflow({ locationPrompt: e.target.value })} placeholder="Explain what location details customers should provide" maxLength={500} />
              </div>
            )}
            <div className="form-group">
              <div className="staff-type-details-heading">
                <h3>Custom questions</h3>
                <p>Choose the question type and whether an answer is required.</p>
              </div>
              {form.workflowConfig.fields.map((field, index) => (
                <div key={`${field.name}-${index}`} className="admin-card" style={{ padding: '0.85rem', marginBottom: '0.65rem' }}>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Question label</label>
                      <input className="form-input" value={field.label} onChange={e => updateWorkflowField(index, { label: e.target.value })} maxLength={120} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Field key</label>
                      <input className="form-input" value={field.name} onChange={e => updateWorkflowField(index, { name: e.target.value })} maxLength={64} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Answer type</label>
                      <Select value={field.type} onValueChange={type => updateWorkflowField(index, { type, options: type === 'select' ? (field.options.length ? field.options : ['']) : [] })}>
                        <SelectTrigger className="form-select"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="text">Short text</SelectItem>
                          <SelectItem value="textarea">Long text</SelectItem>
                          <SelectItem value="number">Number / budget</SelectItem>
                          <SelectItem value="date">Date</SelectItem>
                          <SelectItem value="select">Dropdown choices</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <label className="service-request-route-toggle" style={{ alignSelf: 'center' }}>
                      <input type="checkbox" checked={Boolean(field.required)} onChange={e => updateWorkflowField(index, { required: e.target.checked })} />
                      <span>Required</span>
                    </label>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateWorkflow({ fields: form.workflowConfig.fields.filter((_, fieldIndex) => fieldIndex !== index) })}>Remove question</button>
                  </div>
                  {field.type === 'select' && (
                    <div className="form-group">
                      <label className="form-label">Dropdown choices (one per line)</label>
                      <textarea className="form-textarea" rows={3} value={field.options.join('\n')} onChange={e => updateWorkflowField(index, { options: e.target.value.split('\n') })} placeholder={'Option one\nOption two'} />
                    </div>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={form.workflowConfig.fields.length >= 20}
                onClick={() => updateWorkflow({ fields: [...form.workflowConfig.fields, { name: `question${form.workflowConfig.fields.length + 1}`, label: '', type: 'text', required: false, options: [] }] })}
              >
                <Icon name="Plus" size={14} /> Add customer question
              </button>
            </div>
          </section>

          <section className="staff-type-details" aria-labelledby="service-handling-heading">
            <div className="staff-type-details-heading">
              <h3 id="service-handling-heading">How your team handles it</h3>
              <p>Write the service process in the order it should happen.</p>
            </div>
            <div className="form-group">
              <label className="form-label">Process title</label>
              <input className="form-input" value={form.workflowConfig.handlingTitle || ''} onChange={e => updateWorkflow({ handlingTitle: e.target.value })} placeholder="e.g. Property inspection process" maxLength={120} />
            </div>
            {form.workflowConfig.steps.map((step, index) => (
              <div className="form-row" key={`step-${index}`}>
                <div className="form-group">
                  <label className="form-label">Step {index + 1}</label>
                  <input className="form-input" value={step} onChange={e => updateWorkflowStep(index, e.target.value)} placeholder="Describe what happens at this stage" maxLength={500} />
                </div>
                <button type="button" className="btn btn-danger btn-sm" style={{ alignSelf: 'center' }} disabled={form.workflowConfig.steps.length === 1} onClick={() => updateWorkflow({ steps: form.workflowConfig.steps.filter((_, stepIndex) => stepIndex !== index) })}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" disabled={form.workflowConfig.steps.length >= 20} onClick={() => updateWorkflow({ steps: [...form.workflowConfig.steps, ''] })}>
              <Icon name="Plus" size={14} /> Add handling step
            </button>
            <div className="form-group" style={{ marginTop: '0.75rem' }}>
              <label className="form-label">Additional note (optional)</label>
              <textarea className="form-textarea" rows={2} value={form.workflowConfig.note || ''} onChange={e => updateWorkflow({ note: e.target.value })} maxLength={1000} />
            </div>
          </section>

          <div className="form-group">
            <label className="form-label">Key Features / Bullets (up to 3)</label>
            {[0, 1, 2].map(i => (
              <input
                key={i}
                className="form-input"
                style={{ marginBottom: '0.5rem' }}
                placeholder={`Feature point ${i + 1}…`}
                value={form.bullets[i] || ''}
                onChange={e => updateBullet(i, e.target.value)}
              />
            ))}
          </div>

          <button className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : editingService ? 'Save Price & Details' : 'Create Service'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        message="This service will be permanently deleted and removed from the website and client calculator. This cannot be undone."
        onConfirm={() => handleDelete(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
}

/* ═══════════════════════════════════════════════════
   EMPLOYEES / COURIERS MANAGEMENT TAB
═══════════════════════════════════════════════════ */
function EmployeesTab({ triggerToast, onConversationRead }) {
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [chatStaff, setChatStaff] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRider, setEditingRider] = useState(null);
  const [confirmDeleteStaff, setConfirmDeleteStaff] = useState(null);
  const [savingStaff, setSavingStaff] = useState(false);
  const [sendingPasswordSetup, setSendingPasswordSetup] = useState(false);
  const [processingProfilePicture, setProcessingProfilePicture] = useState(false);
  const [existingProfilePicture, setExistingProfilePicture] = useState('');
  const [profilePictureSource, setProfilePictureSource] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const uploadPictureInputRef = useRef(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    ghanaCardNumber: '',
    staffType: 'rider',
    vehicleType: '',
    plate: '',
    color: '',
    status: 'active',
    profilePicture: ''
  });

  const loadRiders = useCallback(async () => {
    try {
      const data = await getRiders();
      setRiders(data);
    } catch (err) {
      console.error(err);
      triggerToast('Unable to load the courier roster.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRiders(); }, [loadRiders]);

  useEffect(() => {
    if (!modalOpen || !editingRider?.hasProfilePicture) {
      setExistingProfilePicture('');
      return undefined;
    }

    let active = true;
    let imageUrl = '';
    getRiderProfilePicture(editingRider.id).then(url => {
      imageUrl = url || '';
      if (active) {
        setExistingProfilePicture(imageUrl);
      } else if (imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }
    }).catch(error => {
      console.error('Unable to load staff profile picture:', error);
      if (active) setExistingProfilePicture('');
    });

    return () => {
      active = false;
      if (imageUrl.startsWith('blob:')) URL.revokeObjectURL(imageUrl);
    };
  }, [modalOpen, editingRider?.id, editingRider?.hasProfilePicture]);

  useEffect(() => {
    if (!cameraOpen) return undefined;

    let cancelled = false;
    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is unavailable. Use a supported browser over HTTPS or localhost.');
        setCameraLoading(false);
        return;
      }

      setCameraLoading(true);
      setCameraError('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false
        });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        cameraStreamRef.current = stream;
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play();
      } catch (error) {
        cameraStreamRef.current?.getTracks().forEach(track => track.stop());
        cameraStreamRef.current = null;
        if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
        if (!cancelled) {
          console.error('Unable to access the device camera:', error);
          setCameraError(error.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings and try again.'
            : error.name === 'NotFoundError'
              ? 'No camera was found on this device.'
              : 'Unable to start the camera. Check that it is connected and not being used by another app.');
        }
      } finally {
        if (!cancelled) setCameraLoading(false);
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      cameraStreamRef.current?.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
      if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    };
  }, [cameraOpen]);

  const openAddModal = () => {
    setEditingRider(null);
    setForm({ name: '', email: '', phone: '', ghanaCardNumber: '', staffType: 'rider', vehicleType: '', plate: '', color: '', status: 'active', profilePicture: '' });
    setModalOpen(true);
  };

  const openEditModal = (r) => {
    setEditingRider(r);
    setForm({
      name: r.name || '',
      email: r.email || '',
      phone: r.phone || '',
      ghanaCardNumber: r.ghanaCardNumber || '',
      staffType: r.staffType || 'rider',
      vehicleType: r.vehicleType || '',
      plate: r.plate || '',
      color: r.color || '',
      status: r.status || 'active',
      profilePicture: ''
    });
    setModalOpen(true);
  };

  const handleProfilePictureChange = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProcessingProfilePicture(true);
    try {
      const profilePicture = await createProfilePictureDataUrl(file);
      setForm(current => ({ ...current, profilePicture }));
    } catch (error) {
      triggerToast(error.message || 'Unable to process the profile picture.', 'danger');
    } finally {
      event.target.value = '';
      setProcessingProfilePicture(false);
    }
  };

  const handleProfilePictureSourceChange = event => {
    const source = event.target.value;
    setProfilePictureSource('');
    setCameraError('');
    if (source === 'camera') {
      setCameraOpen(true);
    } else if (source === 'upload') {
      setCameraOpen(false);
      uploadPictureInputRef.current?.click();
    }
  };

  const handleCaptureProfilePicture = () => {
    const video = cameraVideoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('The camera is not ready yet. Please wait a moment and try again.');
      return;
    }

    const scale = Math.min(1, 512 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      setCameraError('Unable to capture a photo from the camera.');
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const profilePicture = canvas.toDataURL('image/jpeg', 0.75);
    if (profilePicture.length > 1_400_000) {
      setCameraError('The captured photo is too large. Move closer and try again.');
      return;
    }

    setForm(current => ({ ...current, profilePicture }));
    setCameraOpen(false);
  };

  const closeStaffModal = () => {
    setCameraOpen(false);
    setModalOpen(false);
  };

  const handleSave = async () => {
    if (processingProfilePicture) return;
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      triggerToast(`${form.staffType === 'employee' ? 'Front desk employee' : 'Rider'} name, email and phone are required.`, 'danger');
      return;
    }
    const ghanaCardNumber = normalizeGhanaCardNumber(form.ghanaCardNumber);
    if (!ghanaCardNumber) {
      triggerToast('Enter a Ghana Card number like GHA-123456789-0 (9 digits, then 1 digit).', 'danger');
      return;
    }
    setSavingStaff(true);
    try {
      const savedStaff = await saveRider({
        ...form,
        vehicleType: form.vehicleType.trim(),
        ghanaCardNumber,
        id: editingRider?.id
      });
      if (editingRider) {
        triggerToast('Staff member updated!', 'success');
      } else if (isDemo) {
        triggerToast('Staff profile added in demo mode. No login account or setup email was created.', 'info');
      } else if (savedStaff.loginInvitationSent) {
        triggerToast(`Staff profile added. Password setup link sent to ${form.email.trim()}.`, 'success');
      } else {
        triggerToast('Staff profile saved, but no password setup email was sent.', 'danger');
      }
      closeStaffModal();
      await loadRiders();
    } catch (error) {
      console.error('Unable to save staff profile:', error);
      triggerToast(error.message || `Failed to save ${form.staffType === 'employee' ? 'front desk employee' : 'rider'}.`, 'danger');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleSendPasswordSetupLink = async () => {
    if (!editingRider || isDemo) return;
    setSendingPasswordSetup(true);
    try {
      const result = await sendStaffPasswordSetupLink(editingRider.id);
      if (result.loginInvitationSent) {
        triggerToast(`Password setup link sent to ${editingRider.email}.`, 'success');
      } else {
        triggerToast('No password setup email was sent.', 'danger');
      }
    } catch (error) {
      console.error('Unable to send staff password setup link:', error);
      triggerToast(error.message || 'Failed to send the password setup link.', 'danger');
    } finally {
      setSendingPasswordSetup(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (!confirmDeleteStaff) return;
    try {
      await deleteRider(confirmDeleteStaff.id);
      setConfirmDeleteStaff(null);
      closeStaffModal();
      setEditingRider(null);
      triggerToast('Staff profile deleted from the roster.', 'info');
      await loadRiders();
    } catch (error) {
      console.error('Unable to delete staff profile:', error);
      triggerToast('Failed to delete the staff profile.', 'danger');
      setConfirmDeleteStaff(null);
    }
  };

  const toggleStatus = async (r) => {
    const nextStatus = r.status === 'active' ? 'inactive' : 'active';
    try {
      await saveRider({ ...r, status: nextStatus });
      triggerToast(`Courier status changed to ${nextStatus}`, 'success');
      loadRiders();
    } catch {
      triggerToast('Failed to change status', 'danger');
    }
  };

  const activeRiders = riders.filter(r => r.status === 'active').length;
  const inactiveRiders = riders.length - activeRiders;
  const filteredRiders = riders.filter(r => {
    const term = search.trim().toLowerCase();
    return !term || [r.name, r.email, r.phone, r.plate, r.vehicleType]
      .some(value => (value || '').toLowerCase().includes(term));
  });

  return (
    <>
      <div className="admin-stats-row employee-roster-stats">
        <div className="admin-stat-card">
          <span className="stat-label">Team members</span>
          <span className="stat-value">{riders.length}</span>
          <span className="stat-sub">Registered on the roster</span>
        </div>
        <div className="admin-stat-card success">
          <span className="stat-label">Active</span>
          <span className="stat-value">{activeRiders}</span>
          <span className="stat-sub">Available for dispatch</span>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">Inactive</span>
          <span className="stat-value">{inactiveRiders}</span>
          <span className="stat-sub">Not currently dispatchable</span>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-card-header">
          <div>
            <h2>Front Desk & Rider Roster</h2>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Add front desk employees and riders, with separate login roles and dispatch details.
            </p>
          </div>
          <div className="admin-filter-row">
            <div className="admin-search-wrapper">
              <span className="admin-search-icon"><Icon name="Search" size={15} /></span>
              <input
                className="admin-search"
                placeholder="Search team members…"
                aria-label="Search team members"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <button className="btn btn-secondary btn-sm" onClick={loadRiders} disabled={loading} aria-label="Refresh roster">
              <Icon name="Refresh" size={14} /> Refresh
            </button>
            <button className="btn btn-primary" onClick={openAddModal}>
              <Icon name="Plus" size={15} /> Add Employee
            </button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name & Email</th>
                <th>Staff Type</th>
                <th>Phone</th>
                <th>Vehicle Type</th>
                <th>Plate Number</th>
                <th>Vehicle Color</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading staff…</td></tr>
              ) : riders.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <div className="admin-empty">
                      <div className="admin-empty-icon"><Icon name="Truck" size={24} /></div>
                      <h3>No staff on roster</h3>
                      <p>Add a front desk employee or rider to start operations.</p>
                      <button className="btn btn-primary btn-sm" onClick={openAddModal} style={{ marginTop: '0.5rem' }}>
                        Add Employee
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filteredRiders.length === 0 ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No team members match this search.</td></tr>
              ) : (
                filteredRiders.map(r => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{r.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.email || 'employee@errands.com'}</div>
                    </td>
                      <td>
                        <span className={`badge ${r.staffType === 'employee' ? 'badge-assigned' : 'badge-progress'}`}>
                          {r.staffType === 'employee' ? 'Front Desk' : 'Rider'}
                        </span>
                      </td>
                    <td>{r.phone}</td>
                    <td>
                      <span className="badge badge-progress">
                        {r.staffType === 'employee' ? '—' : r.vehicleType || 'Motorcycle'}
                      </span>
                    </td>
                    <td>
                      <code>{r.staffType === 'employee' ? '—' : r.plate || 'N/A'}</code>
                    </td>
                    <td>{r.staffType === 'employee' ? '—' : r.color || 'Standard'}</td>
                    <td>
                      <button
                        type="button"
                        className={`badge ${r.status === 'active' ? 'badge-completed' : 'badge-pending'}`}
                        style={{ cursor: 'pointer', border: 'none' }}
                        onClick={() => toggleStatus(r)}
                        title="Click to toggle status"
                      >
                        {r.status === 'active' ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          aria-label={`Chat with ${r.name}`}
                          title={`Chat with ${r.name}`}
                          onClick={() => setChatStaff(r)}
                        >
                          <RoleNavIcon name="MessageCircle" size={13} />
                        </button>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(r)}>
                          <Icon name="Edit" size={13} /> Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {chatStaff && (
        <div
          className="admin-modal-overlay open"
          role="presentation"
          onClick={() => setChatStaff(null)}
        >
          <div
            className="admin-modal staff-direct-chat-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Private chat with ${chatStaff.name}`}
            onClick={event => event.stopPropagation()}
          >
            <button
              type="button"
              className="admin-modal-close"
              aria-label="Close direct staff chat"
              onClick={() => setChatStaff(null)}
            >
              <Icon name="X" size={16} />
            </button>
            <StaffDirectChat
              key={chatStaff.id}
              role="admin"
              staff={chatStaff}
              displayName="Admin"
              onConversationRead={onConversationRead}
            />
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      <div className={`admin-modal-overlay ${modalOpen ? 'open' : ''}`} onClick={closeStaffModal}>
        <div className="admin-modal staff-form-modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
          <button className="admin-modal-close" onClick={closeStaffModal}><Icon name="X" size={16} /></button>
          <h2>
            {editingRider
              ? `Edit ${form.staffType === 'employee' ? 'Front Desk Employee' : 'Rider'} Profile`
              : `Add ${form.staffType === 'employee' ? 'Front Desk Employee' : 'Rider'}`}
          </h2>
          <p className="modal-subtitle">
            {editingRider
              ? `Update this ${form.staffType === 'employee' ? 'front desk employee' : 'rider'} profile.`
              : isDemo
                ? 'Demo mode saves the staff profile only; no login or email invitation is created.'
              : form.staffType === 'employee'
                ? 'Enter contact details; a password setup link will be sent to the work email.'
                : 'Enter contact details and vehicle information; a password setup link will be sent to the email.'}
          </p>

          <div className="form-row staff-form-select-row">
            <div className="form-group staff-type-field">
              <label className="form-label" htmlFor="staff-type">Staff Type *</label>
              <Select
                value={form.staffType}
                disabled={Boolean(editingRider)}
                onValueChange={staffType => setForm(current => ({
                  ...current,
                  staffType,
                  vehicleType: staffType === 'rider' ? current.vehicleType : '',
                  plate: staffType === 'rider' ? current.plate : '',
                  color: staffType === 'rider' ? current.color : '',
                }))}
              >
                <SelectTrigger id="staff-type" className="form-select">
                  <SelectValue placeholder="Select staff type">
                    {form.staffType === 'employee' ? 'Front Desk' : 'Rider'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="employee">Front Desk Employee</SelectItem>
                  <SelectItem value="rider">Rider</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="staff-status">Account Status</label>
              <Select value={form.status} onValueChange={status => setForm(f => ({ ...f, status }))}>
                <SelectTrigger id="staff-status" className="form-select">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{form.staffType === 'employee' ? 'Active' : 'Active (On Call)'}</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input
              className="form-input"
              placeholder={form.staffType === 'employee' ? 'e.g. Ama Osei' : 'e.g. Kofi Mensah'}
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>

          <div className="form-group staff-profile-picture-field">
            <label className="form-label" htmlFor="staff-profile-picture">Profile Picture (optional)</label>
            <div className="staff-profile-picture-preview">
              {form.profilePicture || existingProfilePicture
                ? <img src={form.profilePicture || existingProfilePicture} alt="Staff profile preview" />
                : <span>No profile picture selected</span>}
            </div>
            <input
              ref={uploadPictureInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleProfilePictureChange}
              disabled={processingProfilePicture}
              hidden
              tabIndex={-1}
              aria-hidden="true"
            />
            <select
              className="form-select"
              id="staff-profile-picture"
              value={profilePictureSource}
              onChange={handleProfilePictureSourceChange}
              disabled={processingProfilePicture}
              aria-describedby="staff-profile-picture-hint"
            >
              <option value="">Choose photo source</option>
              <option value="camera">Take a picture</option>
              <option value="upload">Upload from device</option>
            </select>
            <small id="staff-profile-picture-hint" className="staff-sensitive-field-hint">
              {processingProfilePicture
                ? 'Processing profile photo…'
                : 'Choose how to add a photo. Leave this empty to keep the current photo.'}
            </small>
            {cameraOpen && (
              <div className="staff-camera-panel">
                <video
                  ref={cameraVideoRef}
                  className="staff-camera-preview"
                  autoPlay
                  playsInline
                  muted
                  aria-label="Live camera preview"
                />
                {cameraLoading && <span className="staff-camera-status">Starting camera…</span>}
                {cameraError && <span className="staff-camera-error" role="alert">{cameraError}</span>}
                <div className="staff-camera-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleCaptureProfilePicture}
                    disabled={cameraLoading || Boolean(cameraError)}
                  >
                    Take photo
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setCameraOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">{form.staffType === 'employee' ? 'Work phone *' : 'Phone *'}</label>
              <input className="form-input" placeholder="+233 24 000 0000" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">{form.staffType === 'employee' ? 'Work email *' : 'Email *'}</label>
              <input
                className="form-input"
                type="email"
                placeholder={form.staffType === 'employee' ? 'employee@errands.com' : 'rider@errands.com'}
                value={form.email}
                disabled={Boolean(editingRider)}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              />
              {editingRider && (
                <small className="staff-sensitive-field-hint">
                  Login email and staff type are fixed after account creation.
                </small>
              )}
            </div>
          </div>

          {editingRider && (
            <section className="staff-type-details staff-password-details" aria-labelledby="staff-password-heading">
              <div className="staff-type-details-heading">
                <h3 id="staff-password-heading">Password</h3>
                <p>
                  Passwords can’t be viewed here. Send a secure setup link so this staff member can choose a new one.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSendPasswordSetupLink}
                disabled={isDemo || sendingPasswordSetup || savingStaff}
              >
                {isDemo
                  ? 'Unavailable in demo mode'
                  : sendingPasswordSetup ? 'Sending link…' : 'Send password setup link'}
              </button>
            </section>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="staff-ghana-card">Ghana Card Number *</label>
            <input
              className="form-input"
              type="text"
              id="staff-ghana-card"
              name="ghanaCardNumber"
              placeholder="GHA-123456789-0"
              value={form.ghanaCardNumber}
              onChange={e => setForm(f => ({ ...f, ghanaCardNumber: e.target.value.toUpperCase() }))}
              maxLength={24}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              aria-describedby="staff-ghana-card-hint"
            />
            <small id="staff-ghana-card-hint" className="staff-sensitive-field-hint">
              Example: GHA-123456789-0. Enter 9 digits followed by a hyphen and the final digit. Spaces or omitted hyphens are normalized.
            </small>
          </div>

          {form.staffType === 'rider' && (
            <section className="staff-type-details" aria-labelledby="rider-vehicle-details">
              <div className="staff-type-details-heading">
                <h3 id="rider-vehicle-details">Rider dispatch details</h3>
                <p>Vehicle details appear on assigned deliveries for clients and operations staff.</p>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="staff-vehicle-type">Vehicle / Car Type</label>
                  <input
                    className="form-input"
                    id="staff-vehicle-type"
                    name="vehicleType"
                    placeholder="e.g. Toyota Corolla, Honda Fit, Motorcycle"
                    value={form.vehicleType}
                    onChange={e => setForm(f => ({ ...f, vehicleType: e.target.value }))}
                    maxLength={80}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Plate / Registration</label>
                  <input className="form-input" placeholder="GW-4521-23" value={form.plate} onChange={e => setForm(f => ({ ...f, plate: e.target.value }))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Vehicle Color</label>
                <input className="form-input" placeholder="e.g. Black" value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))} />
              </div>
            </section>
          )}

          <div className="staff-form-actions">
            {editingRider && (
              <button
                type="button"
                className="btn btn-danger staff-form-delete"
                onClick={() => setConfirmDeleteStaff(editingRider)}
              >
                <Icon name="Trash" size={14} /> Delete
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary staff-form-submit"
              onClick={handleSave}
              disabled={savingStaff || processingProfilePicture}
            >
              {processingProfilePicture
                ? 'Processing photo…'
                : savingStaff
                ? isDemo || editingRider ? 'Saving…' : 'Creating login…'
                : editingRider
                  ? `Update ${form.staffType === 'employee' ? 'Front Desk Employee' : 'Rider'}`
                  : form.staffType === 'employee' ? 'Add Front Desk Employee' : 'Add Rider'}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmDeleteStaff}
        message="This staff profile will be permanently removed from the roster. The login account will not be deleted."
        onConfirm={handleDeleteStaff}
        onCancel={() => setConfirmDeleteStaff(null)}
      />

    </>
  );
}

/* ═══════════════════════════════════════════════════
   USERS / CLIENTS TAB
═══════════════════════════════════════════════════ */
function UsersTab({ triggerToast }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
      triggerToast('Unable to load the user directory.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const handleRoleChange = async (uid, newRole) => {
    try {
      await updateUserRole(uid, newRole);
      triggerToast(`User role updated to ${newRole}`, 'success');
      loadUsers();
    } catch {
      triggerToast('Failed to update role', 'danger');
    }
  };

  const filtered = users.filter(u =>
    !search ||
    (u.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (u.email || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="admin-card">
      <div className="admin-card-header">
        <div>
          <h2>Clients & System Users</h2>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            View registered clients and manage roles (Client, Front Desk, Rider, Admin).
          </p>
        </div>
        <div className="admin-search-wrapper">
          <span className="admin-search-icon"><Icon name="Search" size={15} /></span>
          <input className="admin-search" placeholder="Search user by name or email…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Change Role</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="4" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading users…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="4" style={{ textAlign: 'center', padding: '2rem' }}>No users found.</td></tr>
            ) : (
              filtered.map(u => (
                <tr key={u.uid}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{u.name || 'Anonymous User'}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.email}</div>
                  </td>
                  <td>{u.phone || 'N/A'}</td>
                  <td>
                    <span className={`badge ${u.role === 'admin' ? 'badge-urgent' : u.role === 'employee' ? 'badge-assigned' : 'badge-completed'}`}>
                      {u.role === 'admin' ? 'Admin' : u.role === 'employee' ? 'Front Desk' : u.role === 'rider' ? 'Rider' : 'Client'}
                    </span>
                  </td>
                  <td>
                    <Select value={u.role || 'user'} onValueChange={val => handleRoleChange(u.uid, val)}>
                      <SelectTrigger className="form-select" style={{ width: '140px', height: '34px', fontSize: '0.82rem' }}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">Client</SelectItem>
                        <SelectItem value="employee">Employee</SelectItem>
                        <SelectItem value="rider">Rider</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   CONTACT TICKETS TAB
═══════════════════════════════════════════════════ */
function ContactTab({ triggerToast, setBadgeCount }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [filterStatus, setFilterStatus] = useState('All');

  const loadMessages = useCallback(async () => {
    try {
      const list = await getContactMessages();
      setMessages(list);
      setBadgeCount(list.filter(m => m.status === 'unread' || !m.status).length);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [setBadgeCount]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  const markStatus = async (id, status) => {
    try {
      await updateContactStatus(id, status);
      setMessages(prev => prev.map(m => m.id === id ? { ...m, status } : m));
      if (selected?.id === id) setSelected(m => ({ ...m, status }));
      triggerToast(`Marked as ${status}.`, 'success');
      loadMessages();
    } catch {
      triggerToast('Failed to update ticket.', 'danger');
    }
  };

  const handleDelete = async id => {
    try {
      await deleteContactMessage(id);
      triggerToast('Ticket deleted.', 'info');
      if (selected?.id === id) setSelected(null);
      setConfirmDelete(null);
      loadMessages();
    } catch {
      triggerToast('Failed to delete ticket.', 'danger');
    }
  };

  const openTicket = async msg => {
    setSelected(msg);
    if (!msg.status || msg.status === 'unread') {
      await markStatus(msg.id, 'read');
    }
  };

  const filtered = messages.filter(m => {
    if (filterStatus === 'All') return true;
    if (filterStatus === 'Unread') return !m.status || m.status === 'unread';
    return m.status === filterStatus.toLowerCase();
  });

  const unreadCount = messages.filter(m => !m.status || m.status === 'unread').length;

  const statusBadge = status => {
    if (!status || status === 'unread') return <span className="badge badge-unread">Unread</span>;
    if (status === 'read') return <span className="badge badge-read">Read</span>;
    if (status === 'published') return <span className="badge badge-read">Published</span>;
    if (status === 'archived') return <span className="badge badge-archived">Archived</span>;
    return null;
  };

  const isSelectedTestimonial = selected?.subject?.startsWith('Client testimonial');
  const legacyRating = selected?.subject?.match(/^Client testimonial - ([1-5])\/5 stars$/);
  const selectedRating = Number(selected?.rating) || (legacyRating ? Number(legacyRating[1]) : 0);

  const initials = name => (name || '?').split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);

  const formatDate = dt => {
    if (!dt) return '—';
    return new Date(dt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      <div className="admin-stats-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        <div className="admin-stat-card">
          <span className="stat-label">Total Tickets</span>
          <span className="stat-value">{messages.length}</span>
        </div>
        <div className="admin-stat-card danger">
          <span className="stat-label">Unread</span>
          <span className="stat-value">{unreadCount}</span>
        </div>
        <div className="admin-stat-card success">
          <span className="stat-label">Read</span>
          <span className="stat-value">{messages.filter(m => m.status === 'read').length}</span>
        </div>
        <div className="admin-stat-card success">
          <span className="stat-label">Published Reviews</span>
          <span className="stat-value">{messages.filter(m => m.status === 'published').length}</span>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">Archived</span>
          <span className="stat-value" style={{ color: 'var(--text-muted)' }}>{messages.filter(m => m.status === 'archived').length}</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 380px' : '1fr', gap: '1.25rem', alignItems: 'start' }}>
        <div className="admin-card">
          <div className="admin-card-header">
            <h2>Inbox {unreadCount > 0 && <span className="badge badge-unread" style={{ marginLeft: '0.5rem' }}>{unreadCount} new</span>}</h2>
            <div className="admin-filter-row">
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="admin-filter-select" style={{ minWidth: '150px' }}>
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All</SelectItem>
                  <SelectItem value="Unread">Unread</SelectItem>
                  <SelectItem value="Read">Read</SelectItem>
                  <SelectItem value="Published">Published</SelectItem>
                  <SelectItem value="Archived">Archived</SelectItem>
                </SelectContent>
              </Select>
              <button className="btn btn-secondary btn-sm" onClick={loadMessages}><Icon name="Refresh" size={14} /></button>
            </div>
          </div>

          {loading ? (
            <div className="admin-empty"><p>Loading tickets…</p></div>
          ) : filtered.length === 0 ? (
            <div className="admin-empty">
              <div className="admin-empty-icon"><Icon name="Mail" size={24} /></div>
              <h3>No messages yet</h3>
              <p>Contact form submissions will appear here.</p>
            </div>
          ) : (
            <div className="ticket-list">
              {filtered.map(msg => (
                <div
                  key={msg.id}
                  className={`ticket-item ${(!msg.status || msg.status === 'unread') ? 'unread' : ''} ${selected?.id === msg.id ? 'active' : ''}`}
                  style={selected?.id === msg.id ? { background: 'rgba(0,82,255,0.06)' } : {}}
                  onClick={() => openTicket(msg)}
                >
                  <div className="ticket-avatar">{initials(msg.name)}</div>
                  <div className="ticket-body">
                    <div className="ticket-sender">{msg.name || 'Anonymous'}</div>
                    <div className="ticket-preview">{msg.subject ? `${msg.subject} — ` : ''}{msg.message}</div>
                  </div>
                  <div className="ticket-meta">
                    <div className="ticket-date">{formatDate(msg.createdAt)}</div>
                    {statusBadge(msg.status)}
                  </div>
                  <div className="action-group" onClick={e => e.stopPropagation()}>
                    {(!msg.status || msg.status === 'unread') && (
                      <button className="btn-icon" title="Mark as read" onClick={() => markStatus(msg.id, 'read')}><Icon name="Check" size={13} /></button>
                    )}
                    <button className="btn-icon" title="Archive" onClick={() => markStatus(msg.id, 'archived')}><Icon name="Archive" size={13} /></button>
                    <button className="btn-icon danger" title="Delete" onClick={() => setConfirmDelete(msg.id)}><Icon name="Trash" size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selected && (
          <div className="admin-card" style={{ position: 'sticky', top: 'calc(var(--header-height) + 1rem)' }}>
            <div className="admin-card-header" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: '0.95rem' }}>Message Detail</h2>
              <button className="btn-icon" onClick={() => setSelected(null)}><Icon name="X" size={14} /></button>
            </div>
            <div style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div className="ticket-avatar" style={{ width: 48, height: 48, fontSize: '1.1rem' }}>{initials(selected.name)}</div>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{selected.name}</div>
                  <a href={`mailto:${selected.email}`} style={{ fontSize: '0.82rem', color: 'var(--secondary)', textDecoration: 'none' }}>{selected.email}</a>
                  {selected.phone && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{selected.phone}</div>}
                </div>
              </div>

              {selected.subject && (
                <div style={{ marginBottom: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Subject</div>
                  <div style={{ fontWeight: 600, color: 'var(--primary)' }}>{selected.subject}</div>
                </div>
              )}

              {isSelectedTestimonial && selectedRating > 0 && (
                <div role="img" style={{ marginBottom: '0.75rem', color: '#f4b740', fontSize: '1.1rem' }} aria-label={`${selectedRating} out of 5 stars`}>
                  {'★'.repeat(selectedRating)}{'☆'.repeat(5 - selectedRating)}
                  <span style={{ marginLeft: '0.5rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>{selectedRating}/5</span>
                </div>
              )}

              {(selected.country || selected.serviceCategory || selected.preferredDate || selected.location || selected.preferredContact) && (
                <div style={{ marginBottom: '1rem', fontSize: '0.85rem', color: 'var(--text-main)' }}>
                  {selected.country && <p><strong>Country of residence:</strong> {selected.country}</p>}
                  {selected.serviceCategory && <p><strong>Service category:</strong> {selected.serviceCategory}</p>}
                  {selected.preferredDate && <p><strong>Preferred date:</strong> {selected.preferredDate}</p>}
                  {selected.location && <p><strong>Assignment location:</strong> {selected.location}</p>}
                  {selected.preferredContact && <p><strong>Preferred contact:</strong> {selected.preferredContact}</p>}
                  <p><strong>Privacy consent:</strong> {selected.privacyConsent ? 'Yes' : 'No'}</p>
                </div>
              )}

              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Message</div>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-main)', lineHeight: 1.7, margin: 0, padding: '1rem', background: 'var(--bg-light)', borderRadius: 'var(--radius-sm)', whiteSpace: 'pre-wrap' }}>
                  {selected.message}
                </p>
              </div>

              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '1.25rem' }}>
                Received: {formatDate(selected.createdAt)}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {isSelectedTestimonial && selected.status !== 'published' && selected.privacyConsent && (
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => markStatus(selected.id, 'published')}>
                    Publish testimonial
                  </button>
                )}
                {isSelectedTestimonial && selected.status !== 'published' && !selected.privacyConsent && (
                  <p style={{ color: 'var(--danger)', fontSize: '0.78rem', margin: 0 }}>
                    This testimonial cannot be published without permission.
                  </p>
                )}
                {isSelectedTestimonial && selected.status === 'published' && (
                  <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => markStatus(selected.id, 'read')}>
                    Remove from public testimonials
                  </button>
                )}
                <a href={`mailto:${selected.email}?subject=Re: ${selected.subject || 'Your Enquiry'}`} className="btn btn-primary" style={{ width: '100%' }}>
                  Reply via Email
                </a>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {selected.status !== 'published' && (
                    <button className="btn btn-success" style={{ flex: 1 }} onClick={() => markStatus(selected.id, 'read')}>
                      <Icon name="Check" size={14} /> Mark Read
                    </button>
                  )}
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => markStatus(selected.id, 'archived')}>
                    <Icon name="Archive" size={14} /> Archive
                  </button>
                  <button className="btn btn-danger" onClick={() => setConfirmDelete(selected.id)}>
                    <Icon name="Trash" size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        message="This contact message will be permanently deleted."
        onConfirm={() => handleDelete(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
}

function OverviewTab({ onNavigate }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rangeId, setRangeId] = useState('30d');
  const [comparePrevious, setComparePrevious] = useState(true);
  const [focusedService, setFocusedService] = useState('');

  const ranges = [
    { id: '7d', label: '7D', days: 7, bucket: 1 },
    { id: '30d', label: '30D', days: 30, bucket: 1 },
    { id: '90d', label: '90D', days: 90, bucket: 7 },
    { id: '12m', label: '12M', days: 364, bucket: 14 }
  ];
  const range = ranges.find(item => item.id === rangeId) || ranges[1];

  const loadOrders = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      setOrders(await getOrders());
      setLoadError('');
    } catch (error) {
      console.error('Unable to load operations overview:', error);
      setLoadError('Operations data could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders(true);
    const intervalId = window.setInterval(() => loadOrders(), 30000);
    return () => window.clearInterval(intervalId);
  }, [loadOrders]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentStart = new Date(today);
  currentStart.setDate(currentStart.getDate() - (range.days - 1));
  const previousStart = new Date(currentStart);
  previousStart.setDate(previousStart.getDate() - range.days);
  const endExclusive = new Date(today);
  endExclusive.setDate(endExclusive.getDate() + 1);

  const createdAt = order => {
    if (!order.createdAt) return null;
    const date = new Date(order.createdAt);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const inPeriod = (order, start, end) => {
    const date = createdAt(order);
    return date && date >= start && date < end;
  };
  const dashboardOrders = focusedService ? orders.filter(order => order.category === focusedService) : orders;
  const currentOrders = dashboardOrders.filter(order => inPeriod(order, currentStart, endExclusive));
  const previousOrders = dashboardOrders.filter(order => inPeriod(order, previousStart, currentStart));
  const metricDefinitions = [
    { id: 'requests', label: 'New requests', detail: `Submitted in the last ${range.days} days`, icon: 'Package', select: list => list.length },
    { id: 'assigned', label: 'Rider assigned', detail: 'Requests with a rider assigned', icon: 'Truck', select: list => list.filter(order => order.riderName).length },
    { id: 'completed', label: 'Completed', detail: 'Requests now marked complete', icon: 'CheckCircle', select: list => list.filter(order => order.status === 'Completed').length },
    { id: 'pending', label: 'Awaiting review', detail: 'Requests still pending assignment', icon: 'Clock', select: list => list.filter(order => order.status === 'Pending Assignment').length }
  ];
  const chartBuckets = (start, days, select = list => list.length) => {
    const buckets = [];
    for (let offset = 0; offset < days; offset += range.bucket) {
      const bucketStart = new Date(start);
      bucketStart.setDate(bucketStart.getDate() + offset);
      const bucketEnd = new Date(start);
      bucketEnd.setDate(bucketEnd.getDate() + Math.min(days, offset + range.bucket));
      const bucketOrders = dashboardOrders.filter(order => inPeriod(order, bucketStart, bucketEnd));
      buckets.push({
        label: bucketStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        count: select(bucketOrders)
      });
    }
    return buckets;
  };
  const metrics = metricDefinitions.map(metric => {
    const current = metric.select(currentOrders);
    const previous = metric.select(previousOrders);
    const delta = previous ? ((current - previous) / previous) * 100 : current ? null : 0;
    const spark = chartBuckets(currentStart, range.days, metric.select);
    const maxSparkValue = Math.max(1, ...spark.map(bucket => bucket.count));
    return { ...metric, current, previous, delta, spark, maxSparkValue };
  });

  const currentBuckets = chartBuckets(currentStart, range.days);
  const previousBuckets = chartBuckets(previousStart, range.days);
  const maxChartValue = Math.max(1, ...currentBuckets.map(bucket => bucket.count), ...(comparePrevious ? previousBuckets.map(bucket => bucket.count) : []));
  const chartPoints = values => values.map((bucket, index) => {
    const x = values.length < 2 ? 50 : (index / (values.length - 1)) * 100;
    const y = 94 - (bucket.count / maxChartValue) * 84;
    return `${x},${y}`;
  }).join(' ');

  const currentAllPending = dashboardOrders.filter(order => order.status === 'Pending Assignment').length;
  const currentAllAssigned = dashboardOrders.filter(order => ['Assigned', 'Order Ready'].includes(order.status)).length;
  const currentAllTransit = dashboardOrders.filter(order => order.status === 'Out for Delivery').length;
  const currentAllCompleted = dashboardOrders.filter(order => order.status === 'Completed').length;
  const currentAllRejected = dashboardOrders.filter(order => order.status === 'Rejected').length;
  const statusSummary = [
    { label: 'Pending assignment', count: currentAllPending, color: 'pending' },
    { label: 'Assigned / ready', count: currentAllAssigned, color: 'active' },
    { label: 'Out for delivery', count: currentAllTransit, color: 'active' },
    { label: 'Completed', count: currentAllCompleted, color: 'complete' },
    { label: 'Rejected', count: currentAllRejected, color: 'rejected' }
  ];
  const statusTotal = statusSummary.reduce((total, item) => total + item.count, 0);
  const serviceCounts = orders.filter(order => inPeriod(order, currentStart, endExclusive)).reduce((counts, order) => {
    const title = order.category || 'Other service';
    counts[title] = (counts[title] || 0) + 1;
    return counts;
  }, {});
  const serviceRows = Object.entries(serviceCounts)
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const heatmapStart = new Date(today);
  heatmapStart.setDate(heatmapStart.getDate() - 90);
  const heatmapDays = Array.from({ length: 91 }, (_, index) => {
    const date = new Date(heatmapStart);
    date.setDate(date.getDate() + index);
    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);
    return {
      date,
      count: dashboardOrders.filter(order => inPeriod(order, date, nextDate)).length
    };
  });
  const maxHeatmapCount = Math.max(1, ...heatmapDays.map(day => day.count));
  const recentOrders = [...dashboardOrders].sort((a, b) => (createdAt(b)?.getTime() || 0) - (createdAt(a)?.getTime() || 0)).slice(0, 6);
  const statusClass = status => ({
    'Pending Assignment': 'badge-pending',
    Assigned: 'badge-assigned',
    'Order Ready': 'badge-assigned',
    'Out for Delivery': 'badge-progress',
    Completed: 'badge-completed',
    Rejected: 'badge-rejected'
  }[status] || 'badge-pending');
  const periodLabel = range.id === '12m' ? 'last 12 months' : `last ${range.days} days`;

  return (
    <div className="admin-overview">
      {loadError && (
        <div className="admin-load-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadOrders(true)} disabled={loading}>
            Retry
          </button>
        </div>
      )}

      <header className="admin-overview-toolbar">
        <div>
          <strong>Operations performance</strong>
          <span>Live service activity and fulfilment trends</span>
        </div>
        <div className="admin-overview-toolbar-actions" role="group" aria-label="Select overview date range">
          {ranges.map(option => (
            <button
              type="button"
              key={option.id}
              className={rangeId === option.id ? 'is-active' : ''}
              aria-pressed={rangeId === option.id}
              onClick={() => setRangeId(option.id)}
            >
              {option.label}
            </button>
          ))}
          <button type="button" className="admin-overview-refresh" onClick={() => loadOrders(true)} disabled={loading} aria-label="Refresh overview">
            <Icon name="Refresh" size={14} />
          </button>
        </div>
      </header>

      <section className="admin-overview-kpis" aria-label="Operations performance metrics">
        {metrics.map(metric => (
          <article className={`admin-overview-kpi kpi-${metric.id}`} key={metric.id}>
            <div className="admin-overview-kpi-top">
              <span>{metric.label}</span>
              <i><Icon name={metric.icon} size={16} /></i>
            </div>
            <strong>{loading ? '—' : metric.current.toLocaleString()}</strong>
            <div className="admin-overview-kpi-foot">
              <span className={metric.delta === null ? 'is-new' : metric.delta >= 0 ? 'is-up' : 'is-down'}>
                {loading ? ' ' : metric.delta === null ? 'New' : `${metric.delta >= 0 ? '+' : ''}${metric.delta.toFixed(0)}%`}
              </span>
              <small>{metric.detail}</small>
            </div>
            <div className="admin-overview-kpi-spark" aria-hidden="true">
              {metric.spark.slice(-12).map((bucket, sparkIndex) => (
                <i key={`${metric.id}-${sparkIndex}`} style={{ height: `${Math.max(10, (bucket.count / metric.maxSparkValue) * 100)}%` }} />
              ))}
            </div>
          </article>
        ))}
      </section>

      <section className="admin-overview-main-grid">
        <div className="admin-card admin-overview-chart">
          <div className="admin-card-header">
            <div>
              <h2>Request activity</h2>
              <p>New service requests · {periodLabel}</p>
            </div>
          </div>
          <div className="admin-overview-chart-legend">
            <span><i className="current" />This period</span>
            {comparePrevious && <span><i className="previous" />Previous period</span>}
            <button type="button" aria-pressed={comparePrevious} onClick={() => setComparePrevious(value => !value)}>
              {comparePrevious ? 'Hide comparison' : 'Compare previous period'}
            </button>
          </div>
          <div className="admin-overview-line-chart" role="img" aria-label={`New requests over the ${periodLabel}${comparePrevious ? ', compared with the previous period' : ''}`}>
            <div className="admin-overview-y-labels">
              {[1, 0.66, 0.33, 0].map((fraction, index) => (
                <span key={index}>{Math.round(maxChartValue * fraction)}</span>
              ))}
            </div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {[10, 38, 66, 94].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} />)}
              {comparePrevious && <polyline className="previous" points={chartPoints(previousBuckets)} />}
              <polyline className="current" points={chartPoints(currentBuckets)} />
            </svg>
          </div>
          <div className="admin-overview-chart-labels">
            {currentBuckets.filter((_, index) => index === 0 || index === currentBuckets.length - 1 || index % Math.ceil(currentBuckets.length / 4) === 0).map((bucket, index) => (
              <span key={`${bucket.label}-${index}`}>{bucket.label}</span>
            ))}
          </div>
        </div>

        <aside className="admin-card admin-overview-live">
          <div className="admin-card-header">
            <div>
              <h2>Latest activity</h2>
              <p>Recently submitted service requests</p>
            </div>
          </div>
          <div className="admin-overview-live-list">
            {loading && orders.length === 0 ? (
              <p className="admin-overview-empty">Loading activity…</p>
            ) : recentOrders.length === 0 ? (
              <p className="admin-overview-empty">No service requests yet.</p>
            ) : recentOrders.map(order => (
              <article key={order.id} className="admin-overview-live-item">
                <span className="admin-overview-live-icon"><Icon name="Package" size={15} /></span>
                <div>
                  <strong>{order.category || 'Service request'}</strong>
                  <span>{order.clientName || 'Client'} · {createdAt(order)?.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) || 'Date unavailable'}</span>
                </div>
                <b className={`badge ${statusClass(order.status)}`}>{order.status || 'Pending Assignment'}</b>
              </article>
            ))}
          </div>
          <button type="button" className="btn btn-secondary btn-sm admin-overview-link" onClick={() => onNavigate('orders')}>
            Open order management <Icon name="ArrowRight" size={14} />
          </button>
        </aside>
      </section>

      <section className="admin-overview-lower-grid">
        <div className="admin-card admin-overview-status">
          <div className="admin-card-header">
            <div><h2>Request pipeline</h2><p>Current status across all service requests</p></div>
          </div>
          <div className="admin-status-breakdown">
            {statusSummary.map(item => (
              <div className="admin-status-breakdown-row" key={item.label}>
                <div className="admin-status-breakdown-copy">
                  <span><i className={`admin-status-dot ${item.color}`} />{item.label}</span>
                  <strong>{loading ? '—' : item.count}</strong>
                </div>
                <div className="admin-status-track">
                  <div className={`admin-status-fill ${item.color}`} style={{ width: `${statusTotal ? (item.count / statusTotal) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-card admin-overview-services">
          <div className="admin-card-header">
            <div><h2>Popular services</h2><p>Requests created {periodLabel}</p></div>
            {focusedService && <button type="button" className="admin-overview-clear-filter" onClick={() => setFocusedService('')}>Clear filter</button>}
          </div>
          <div className="admin-overview-service-list">
            {serviceRows.length === 0 ? (
              <p className="admin-overview-empty">Service demand will appear here as requests arrive.</p>
            ) : serviceRows.map(service => (
              <button
                type="button"
                key={service.title}
                className={`admin-overview-service-row${focusedService === service.title ? ' is-selected' : ''}`}
                onClick={() => setFocusedService(current => current === service.title ? '' : service.title)}
                aria-pressed={focusedService === service.title}
              >
                <span>{service.title}</span>
                <strong>{service.count}</strong>
                <i><b style={{ width: `${(service.count / serviceRows[0].count) * 100}%` }} /></i>
              </button>
            ))}
          </div>
          {focusedService && <p className="admin-overview-filter-note">Showing {focusedService} in recent activity.</p>}
        </div>

        <div className="admin-card admin-overview-heatmap">
          <div className="admin-card-header">
            <div><h2>Request activity</h2><p>Daily demand over the last 13 weeks</p></div>
          </div>
          <div className="admin-overview-heatmap-grid" role="img" aria-label="Daily request activity heatmap for the last 13 weeks">
            {heatmapDays.map(day => {
              const intensity = day.count / maxHeatmapCount;
              return (
                <i
                  key={day.date.toISOString()}
                  className={day.count ? 'has-activity' : ''}
                  style={{ opacity: day.count ? 0.25 + intensity * 0.75 : 1 }}
                  title={`${day.date.toLocaleDateString()}: ${day.count} requests`}
                />
              );
            })}
          </div>
          <div className="admin-overview-heatmap-legend"><span>Less</span><i /><i /><i /><i /><span>More</span></div>
          <p className="admin-overview-heatmap-total">{loading ? '—' : heatmapDays.reduce((total, day) => total + day.count, 0).toLocaleString()} requests in this view</p>
        </div>
      </section>

      <section className="admin-card admin-overview-recent">
        <div className="admin-card-header">
          <div><h2>{focusedService || 'Recent service requests'}</h2><p>Latest orders {focusedService ? `for ${focusedService}` : 'across the operation'}</p></div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('orders')}>
            View all orders <Icon name="ArrowRight" size={14} />
          </button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Request</th><th>Client</th><th>Created</th><th>Rider</th><th>Status</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5" className="admin-overview-empty">Loading requests…</td></tr>
              ) : recentOrders.length === 0 ? (
                <tr><td colSpan="5" className="admin-overview-empty">No matching requests found.</td></tr>
              ) : recentOrders.map(order => (
                <tr key={order.id}>
                  <td><strong>{order.category || 'Service request'}</strong><span className="admin-overview-order-id">#{String(order.id).slice(-8).toUpperCase()}</span></td>
                  <td>{order.clientName || 'Client'}</td>
                  <td>{createdAt(order)?.toLocaleDateString() || '—'}</td>
                  <td>{order.riderName || 'Unassigned'}</td>
                  <td><span className={`badge ${statusClass(order.status)}`}>{order.status || 'Pending Assignment'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function formatAuditDuration(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return '—';
  const totalMinutes = Math.floor(Number(seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m`;
  return `${Math.max(0, Number(seconds))}s`;
}

function AuditLogTab() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [staffType, setStaffType] = useState('all');

  const loadLogs = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      setLogs(await getStaffActivityLogs());
      setLoadError('');
    } catch (error) {
      console.error('Unable to load staff activity log:', error);
      setLoadError(error.message || 'Staff activity could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs(true);
    const intervalId = window.setInterval(() => loadLogs(), 30000);
    return () => window.clearInterval(intervalId);
  }, [loadLogs]);

  const filteredLogs = logs.filter(log => {
    const matchesType = staffType === 'all' || log.staffType === staffType;
    const query = search.trim().toLowerCase();
    const searchableText = [
      log.staffName,
      log.staffEmail,
      log.staffType,
      log.summary,
      log.orderId,
      log.orderCategory
    ].join(' ').toLowerCase();
    return matchesType && (!query || searchableText.includes(query));
  });
  const activeSessions = logs.filter(log => log.eventType === 'session' && log.isActive).length;
  const completedDeliveries = logs.filter(log => log.eventType === 'delivery_completed').length;
  const staffCount = new Set(logs.map(log => log.staffUid)).size;

  return (
    <>
      <div className="admin-stats-row staff-audit-stats">
        <div className="admin-stat-card"><div className="stat-label">Staff recorded</div><div className="stat-value">{staffCount}</div></div>
        <div className="admin-stat-card"><div className="stat-label">Active sessions</div><div className="stat-value">{activeSessions}</div></div>
        <div className="admin-stat-card"><div className="stat-label">Deliveries completed</div><div className="stat-value">{completedDeliveries}</div></div>
        <div className="admin-stat-card"><div className="stat-label">Recorded activities</div><div className="stat-value">{logs.length}</div></div>
      </div>

      <section className="admin-card staff-audit-card">
        <div className="admin-card-header staff-audit-toolbar">
          <div>
            <h2>Employee & rider activity</h2>
            <p>Sign-in sessions, duty changes, dispatch assignments and delivery progress.</p>
          </div>
          <div className="staff-audit-filters">
            <input
              className="admin-search"
              type="search"
              placeholder="Search staff or activity…"
              aria-label="Search staff activity"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
            <select
              className="form-select"
              aria-label="Filter by staff type"
              value={staffType}
              onChange={event => setStaffType(event.target.value)}
            >
              <option value="all">All staff</option>
              <option value="employee">Front desk</option>
              <option value="rider">Riders</option>
            </select>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadLogs(true)} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        {loadError && <p className="staff-audit-error" role="alert">{loadError}</p>}
        <div className="admin-table-wrap">
          <table className="admin-table staff-audit-table">
            <thead>
              <tr><th>Staff member</th><th>Type</th><th>Activity</th><th>Work item</th><th>Time</th><th>Duration</th></tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 ? (
                <tr><td colSpan="6" className="staff-audit-empty">Loading staff activity…</td></tr>
              ) : filteredLogs.map(log => (
                <tr key={log.id || `${log.staffUid}-${log.eventType}-${log.occurredAt}`}>
                  <td><strong>{log.staffName || 'Staff member'}</strong><br /><small>{log.staffEmail || ''}</small></td>
                  <td><span className={`staff-audit-type ${log.staffType}`}>{log.staffType === 'employee' ? 'Front desk' : 'Rider'}</span></td>
                  <td>
                    <strong>{log.summary}</strong>
                    {log.eventType === 'session' && (
                      <small className="staff-audit-session-state">
                        {log.isActive ? 'Session active' : log.isStale ? 'Inactive · no recent activity' : 'Signed out'}
                      </small>
                    )}
                  </td>
                  <td>{log.orderId ? <><strong>#{String(log.orderId).replace(/^order-/i, '').slice(0, 8)}</strong><br /><small>{log.orderCategory || 'Delivery'}</small></> : '—'}</td>
                  <td>
                    {log.occurredAt ? new Date(log.occurredAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                    {log.endedAt && (
                      <small className="staff-audit-session-state">
                        {log.isStale ? 'Last active ' : 'Signed out '}
                        {new Date(log.endedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                      </small>
                    )}
                  </td>
                  <td>{formatAuditDuration(log.durationSeconds)}</td>
                </tr>
              ))}
              {!loading && !loadError && filteredLogs.length === 0 && (
                <tr><td colSpan="6" className="staff-audit-empty">
                  {logs.length ? 'No activity matches those filters.' : 'No staff activity has been recorded yet. Staff sign-ins and work actions will appear here.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="staff-audit-note">Delivery duration is measured from “Start delivery” to “Mark delivered”. Sign-out is recorded when staff sign out; sessions with no activity for 5 minutes are shown as inactive and timed to their last heartbeat.</p>
      </section>
    </>
  );
}

/* ═══════════════════════════════════════════════════
   MAIN ADMIN PAGE
═══════════════════════════════════════════════════ */
export default function Admin() {
  const { currentUser, userData } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState(null);
  const [contactBadge, setContactBadge] = useState(0);
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [experienceSubmitted, setExperienceSubmitted] = useState(false);
  const [experienceLoading, setExperienceLoading] = useState(false);
  const [experienceStatus, setExperienceStatus] = useState('');
  const [experienceRating, setExperienceRating] = useState('');
  const [experienceHoverRating, setExperienceHoverRating] = useState(0);
  const [experienceForm, setExperienceForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    experience: '',
    permission: false,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const { unreadCount: chatUnreadCount, markConversationRead } = useChatUnreadCount(
    'admin',
    currentUser?.uid || userData?.uid || (isDemo ? 'demo-admin' : '')
  );

  const triggerToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const openExperienceModal = () => {
    setExperienceSubmitted(false);
    setExperienceStatus('');
    setExperienceOpen(true);
  };

  const closeExperienceModal = () => {
    if (!experienceLoading) setExperienceOpen(false);
  };

  const handleExperienceChange = event => {
    const { name, value, type, checked } = event.target;
    setExperienceForm(current => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleExperienceSubmit = async event => {
    event.preventDefault();
    setExperienceLoading(true);
    setExperienceStatus('');
    const testimonial = {
      id: `testimonial-${Date.now()}`,
      name: experienceForm.name,
      email: experienceForm.email,
      phone: experienceForm.phone,
      location: experienceForm.location,
      message: experienceForm.experience,
      rating: Number(experienceRating),
      permission: experienceForm.permission,
      status: 'published',
      createdAt: new Date().toISOString(),
    };

    try {
      if (isDemo) {
        const entries = JSON.parse(localStorage.getItem('demo_testimonials') || '[]');
        entries.push(testimonial);
        localStorage.setItem('demo_testimonials', JSON.stringify(entries));
      } else {
        const token = await auth?.currentUser?.getIdToken();
        if (!token) throw new Error('Please sign in again before submitting.');
        const response = await fetch('/api/contact-messages', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: experienceForm.name,
            email: experienceForm.email,
            phone: experienceForm.phone,
            country: experienceForm.location,
            serviceCategory: 'Other',
            preferredDate: '',
            location: experienceForm.location,
            message: experienceForm.experience,
            preferredContact: 'Email',
            privacyConsent: experienceForm.permission,
            subject: 'Client testimonial',
            rating: Number(experienceRating),
            website: '',
          }),
        });
        if (!response.ok) throw new Error('Unable to submit your experience.');
      }
      setExperienceSubmitted(true);
      setExperienceRating('');
      setExperienceForm({ name: '', email: '', phone: '', location: '', experience: '', permission: false });
      window.dispatchEvent(new Event('rme:testimonials-updated'));
    } catch (error) {
      setExperienceStatus(error.message || 'We could not submit your experience. Please try again.');
    } finally {
      setExperienceLoading(false);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'Home' },
    { id: 'orders', label: 'Orders', icon: 'Package' },
    { id: 'dispatch', label: 'Dispatch', icon: 'Truck' },
    { id: 'tracking', label: 'Delivery Map', icon: 'MapPin' },
    { id: 'services', label: 'Services & Pricing', icon: 'Wrench' },
    { id: 'employees', label: 'Front Desk & Riders', icon: 'Truck' },
    { id: 'activity', label: 'Staff Activity Log', icon: 'FileText' },
    { id: 'users', label: 'Clients & Users', icon: 'Users' },
    { id: 'chat', label: 'Chat Forum', icon: 'MessageCircle', badge: chatUnreadCount },
    { id: 'contact', label: 'Contact', icon: 'Mail', badge: contactBadge },
    { id: 'settings', label: 'Settings', icon: 'Settings' },
  ];

  useEffect(() => {
    if (!experienceOpen) return undefined;
    const handleKeyDown = event => {
      if (event.key === 'Escape') closeExperienceModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [experienceOpen, experienceLoading]);

  return (
    <div className="admin-wrapper">
      <Toast toast={toast} />
      <MobileSidebarControls
        open={mobileMenuOpen}
        onToggle={() => setMobileMenuOpen(open => !open)}
        onClose={closeMobileMenu}
        sidebarId="admin-dashboard-sidebar"
      />

      {/* Sidebar */}
      <aside id="admin-dashboard-sidebar" className={`admin-sidebar mobile-portal-sidebar ${mobileMenuOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'portal-sidebar-collapsed' : ''}`}>
        <SidebarCollapseButton
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(value => !value)}
          sidebarId="admin-dashboard-sidebar"
        />
        <div className="admin-sidebar-brand">
          <PortalLogo />
          <p>Operations</p>
        </div>
        <ul className="admin-nav">
          {tabs.map(tab => (
            <li key={tab.id} className="admin-nav-item">
              <button
                className={`admin-nav-btn ${activeTab === tab.id ? 'active' : ''}`}
                aria-label={tab.badge > 0 ? `${tab.label}, ${tab.badge} unread conversations` : tab.label}
                title={sidebarCollapsed ? tab.label : undefined}
                onClick={() => { setActiveTab(tab.id); closeMobileMenu(); }}
              >
                <RoleNavIcon name={tab.icon} size={17} />
                <span>{tab.label}</span>
                {tab.badge > 0 && <span className="admin-nav-badge">{tab.badge}</span>}
              </button>
            </li>
          ))}
        </ul>

        {/* Workspace actions */}
        <div className="admin-workspace-actions">
          <Link to="/" className="btn btn-secondary btn-sm admin-workspace-action" onClick={closeMobileMenu} aria-label="View Public Site" title="View Public Site">
            <Icon name="ExternalLink" size={14} /><span>View Public Site</span>
          </Link>
          <button type="button" className="btn btn-secondary btn-sm admin-workspace-action" aria-label="Share Your Experience" title="Share Your Experience" onClick={() => { openExperienceModal(); closeMobileMenu(); }}>
            <RoleNavIcon name="Star" size={15} /><span>Share Your Experience</span>
          </button>
          <Link to="/logout" className="btn btn-secondary btn-sm admin-workspace-action" aria-label="Log Out" title="Log Out" onClick={closeMobileMenu}>
            <Icon name="LogOut" size={13} />
            <span><span className="admin-logout-label-desktop">Log Out</span><span className="admin-logout-label-mobile">Sign Out</span></span>
          </Link>
        </div>
      </aside>

      {/* Main content */}
      <main className="admin-content">
        <div className="admin-page-header">
          <div>
            <h1>
              {activeTab === 'overview' && 'Operations Overview'}
              {activeTab === 'orders' && 'Orders Management'}
              {activeTab === 'dispatch' && 'Rider Dispatch'}
              {activeTab === 'tracking' && 'Delivery Tracking'}
              {activeTab === 'services' && 'Services & Pricing Control'}
              {activeTab === 'employees' && 'Front Desk & Rider Management'}
              {activeTab === 'activity' && 'Staff Activity & Audit Log'}
              {activeTab === 'users' && 'Clients & System Users'}
              {activeTab === 'chat' && 'Chat Forum'}
              {activeTab === 'contact' && 'Contact Inquiries'}
              {activeTab === 'settings' && 'Account Settings'}
            </h1>
            <p>
              {activeTab === 'overview' && 'A live summary of incoming errands, dispatch activity and delivery progress.'}
              {activeTab === 'orders' && 'Review new requests, assign a courier and keep delivery status current.'}
              {activeTab === 'dispatch' && 'Assign an available rider and vehicle to a delivery before it goes out.'}
              {activeTab === 'tracking' && 'Monitor live courier locations and active delivery routes.'}
              {activeTab === 'services' && 'Maintain service descriptions and published base prices.'}
              {activeTab === 'employees' && 'Add front desk employees and riders, and maintain rider dispatch details.'}
              {activeTab === 'activity' && 'Review staff sign-in times, duty changes, dispatch work and delivery durations.'}
              {activeTab === 'users' && 'Review registered accounts and update access where needed.'}
              {activeTab === 'chat' && 'Send private task messages to the front desk or the rider assigned to that task. Client chats remain private.'}
              {activeTab === 'contact' && 'Respond to client enquiries and track follow-up.'}
              {activeTab === 'settings' && 'Manage your profile information, photo, and account security.'}
            </p>
          </div>
        </div>

        {activeTab === 'overview' && <OverviewTab onNavigate={setActiveTab} />}
        {activeTab === 'orders' && <OrdersTab triggerToast={triggerToast} />}
        {activeTab === 'dispatch' && <DispatchTab triggerToast={triggerToast} />}
        {activeTab === 'tracking' && <TrackingTab />}
        {activeTab === 'services' && <ServicesTab triggerToast={triggerToast} />}
        {activeTab === 'employees' && (
          <EmployeesTab
            triggerToast={triggerToast}
            onConversationRead={markConversationRead}
          />
        )}
        {activeTab === 'activity' && <AuditLogTab />}
        {activeTab === 'users' && <UsersTab triggerToast={triggerToast} />}
        {activeTab === 'chat' && (
          <ChatForum role="admin" displayName="Admin" onConversationRead={markConversationRead} />
        )}
        {activeTab === 'contact' && <ContactTab triggerToast={triggerToast} setBadgeCount={setContactBadge} />}
        {activeTab === 'settings' && <AccountSettings variant="admin" />}
      </main>

      {experienceOpen && (
        <div
          className="admin-experience-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeExperienceModal();
          }}
        >
          <section className="admin-experience-modal" role="dialog" aria-modal="true" aria-labelledby="admin-experience-title">
            {experienceSubmitted ? (
              <div className="admin-experience-success">
                <div className="admin-experience-success-icon" aria-hidden="true">✓</div>
                <h2 id="admin-experience-title">Experience submitted</h2>
                <p>Thank you for sharing your experience with Run My Errand.</p>
                <button type="button" className="btn btn-primary" onClick={closeExperienceModal} autoFocus>Done</button>
              </div>
            ) : (
              <>
                <header className="admin-experience-header">
                  <div>
                    <span>Client feedback</span>
                    <h2 id="admin-experience-title">Share your experience</h2>
                  </div>
                  <button type="button" className="admin-experience-close" onClick={closeExperienceModal} aria-label="Close">×</button>
                </header>
                <form className="admin-experience-form" onSubmit={handleExperienceSubmit}>
                  <div className="admin-experience-fields">
                    <label><span>Name</span><input name="name" value={experienceForm.name} onChange={handleExperienceChange} required maxLength={255} /></label>
                    <label><span>Location</span><input name="location" value={experienceForm.location} onChange={handleExperienceChange} required maxLength={255} /></label>
                    <label><span>Email address</span><input name="email" type="email" value={experienceForm.email} onChange={handleExperienceChange} required maxLength={255} /></label>
                    <label><span>Telephone or WhatsApp</span><input name="phone" type="tel" value={experienceForm.phone} onChange={handleExperienceChange} required maxLength={100} /></label>
                  </div>
                  <fieldset className="admin-experience-rating">
                    <legend>Your rating</legend>
                    <div onMouseLeave={() => setExperienceHoverRating(0)}>
                      {[1, 2, 3, 4, 5].map(rating => (
                        <label key={rating} title={`${rating} ${rating === 1 ? 'star' : 'stars'}`}>
                          <input
                            type="radio"
                            name="rating"
                            value={rating}
                            checked={experienceRating === String(rating)}
                            onChange={event => setExperienceRating(event.target.value)}
                            onMouseEnter={() => setExperienceHoverRating(rating)}
                            required
                          />
                          <span className={Math.max(experienceHoverRating, Number(experienceRating)) >= rating ? 'filled' : ''}>★</span>
                        </label>
                      ))}
                      <small>{experienceRating ? `${experienceRating} out of 5` : 'Select a rating'}</small>
                    </div>
                  </fieldset>
                  <label className="admin-experience-message"><span>Your experience</span><textarea name="experience" value={experienceForm.experience} onChange={handleExperienceChange} rows={5} required maxLength={5000} /></label>
                  <label className="admin-experience-permission">
                    <input name="permission" type="checkbox" checked={experienceForm.permission} onChange={handleExperienceChange} required />
                    <span>I give permission for Run My Errand to review this feedback for possible publication.</span>
                  </label>
                  {experienceStatus && <p className="admin-experience-error" role="alert">{experienceStatus}</p>}
                  <button type="submit" className="btn btn-primary" disabled={experienceLoading}>
                    {experienceLoading ? 'Submitting…' : 'Submit Experience'}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
