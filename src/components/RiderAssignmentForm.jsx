import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, MapPin, PackageCheck, Truck, UserRound } from 'lucide-react';
import './rider-assignment-form.css';

const isDispatchable = order => !['Out for Delivery', 'Completed', 'Rejected'].includes(order.status);

export default function RiderAssignmentForm({
  orders,
  riders,
  onAssign,
  saving = false,
  defaultOrderId = '',
}) {
  const [orderId, setOrderId] = useState(defaultOrderId);
  const [riderId, setRiderId] = useState('');
  const dispatchableOrders = useMemo(() => orders.filter(isDispatchable), [orders]);
  const availableRiders = useMemo(
    () => riders.filter(rider => rider.status === 'active' && rider.staffType !== 'employee'),
    [riders]
  );
  const selectedOrder = dispatchableOrders.find(order => order.id === orderId);
  const selectedRider = availableRiders.find(rider => rider.id === riderId);

  useEffect(() => {
    if (defaultOrderId && dispatchableOrders.some(order => order.id === defaultOrderId)) {
      setOrderId(defaultOrderId);
    }
  }, [defaultOrderId, dispatchableOrders]);

  useEffect(() => {
    if (orderId && !dispatchableOrders.some(order => order.id === orderId)) {
      setOrderId('');
    }
  }, [dispatchableOrders, orderId]);

  useEffect(() => {
    if (riderId && !availableRiders.some(rider => rider.id === riderId)) {
      setRiderId('');
    }
  }, [availableRiders, riderId]);

  const submitAssignment = event => {
    event.preventDefault();
    if (!selectedOrder || !selectedRider || saving) return;
    onAssign(selectedOrder, selectedRider);
  };

  return (
    <form className="rider-assignment-form" onSubmit={submitAssignment}>
      <header className="rider-assignment-heading">
        <span className="rider-assignment-icon"><Truck size={20} /></span>
        <div>
          <h2>Assign rider to delivery</h2>
          <p>Choose an order and an available rider. Their vehicle details will be added to the dispatch.</p>
        </div>
      </header>

      <div className="rider-assignment-fields">
        <div className="form-group">
          <label className="form-label" htmlFor="dispatch-order">Delivery / order</label>
          <select
            id="dispatch-order"
            className="form-select"
            value={orderId}
            onChange={event => setOrderId(event.target.value)}
            required
          >
            <option value="">Select a delivery</option>
            {dispatchableOrders.map(order => (
              <option key={order.id} value={order.id}>
                #{String(order.id).replace(/^order-/i, '')} · {order.clientName || 'Client'} · {order.category || 'Errand'}
                {order.riderName ? ` (currently ${order.riderName})` : ''}
              </option>
            ))}
          </select>
          {dispatchableOrders.length === 0 && (
            <small className="rider-assignment-help">There are no deliveries waiting for a rider.</small>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="dispatch-rider">Available rider</label>
          <select
            id="dispatch-rider"
            className="form-select"
            value={riderId}
            onChange={event => setRiderId(event.target.value)}
            required
          >
            <option value="">Select a rider</option>
            {availableRiders.map(rider => (
              <option key={rider.id} value={rider.id}>
                {rider.name} · {rider.vehicleType || 'Vehicle not set'}{rider.plate ? ` · ${rider.plate}` : ''}
              </option>
            ))}
          </select>
          {availableRiders.length === 0 && (
            <small className="rider-assignment-help">No active riders are available. Add or activate a rider first.</small>
          )}
        </div>
      </div>

      {(selectedOrder || selectedRider) && (
        <div className="rider-assignment-summary">
          {selectedOrder && (
            <div className="rider-assignment-summary-item">
              <span className="rider-assignment-summary-icon"><MapPin size={17} /></span>
              <div>
                <small>Delivery route</small>
                <strong>{selectedOrder.pickupLocation || 'Pickup not set'} <ArrowRight size={13} /> {selectedOrder.dropoffLocation || 'Drop-off not set'}</strong>
                <span>{selectedOrder.clientName || 'Client'} · {selectedOrder.category || 'Errand'}</span>
              </div>
            </div>
          )}
          {selectedRider && (
            <div className="rider-assignment-summary-item">
              <span className="rider-assignment-summary-icon rider"><UserRound size={17} /></span>
              <div>
                <small>Rider & vehicle</small>
                <strong>{selectedRider.name}</strong>
                <span>
                  {[selectedRider.phone, selectedRider.vehicleType, selectedRider.plate, selectedRider.color]
                    .filter(Boolean)
                    .join(' · ') || 'Rider details are not fully set'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      <footer className="rider-assignment-footer">
        <p><PackageCheck size={16} /> Assignment prepares the delivery for the rider. Live tracking starts when the rider begins the delivery.</p>
        <button className="btn btn-primary" type="submit" disabled={!selectedOrder || !selectedRider || saving}>
          {saving ? 'Assigning…' : 'Assign rider & prepare delivery'}
        </button>
      </footer>
    </form>
  );
}
