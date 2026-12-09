import { useState, useEffect, useCallback } from 'react';
import { getOrders, getServices, getRiders, updateOrder, deleteOrder } from '../../lib/dbHelper';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import DeliveryMap from '../DeliveryMap';
import RiderAssignmentForm from '../RiderAssignmentForm';
import { getServiceWorkflow } from '../../lib/serviceWorkflows';
import { hasDeliveryRoute, Icon, ConfirmDialog } from './AdminShared';

export default function OrdersTab({ triggerToast }) {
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
