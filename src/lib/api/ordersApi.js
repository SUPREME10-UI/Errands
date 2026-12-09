import { isDemo, getAuthHeaders, readApiJson, recordDemoStaffActivity } from './client';

export const defaultOrders = [
  {
    id: "order-101",
    category: "Parcel Pickup & Delivery",
    pickupLocation: "East Legon, Lagos Avenue, Accra",
    dropoffLocation: "Airport Residential Area, 5th Circular Rd, Accra",
    description: "Urgent contract documents and flash drive delivery. Call upon arrival.",
    urgency: "Urgent",
    clientName: "Abena Osei",
    clientEmail: "abena@example.com",
    clientPhone: "+233 24 555 1234",
    userId: "demo-user-uid",
    status: "Out for Delivery",
    riderId: "rider-1",
    riderName: "Kofi Mensah",
    riderPhone: "+233 24 123 4567",
    riderVehicleType: "Motorcycle",
    riderPlate: "GW-4521-23",
    riderColor: "Black",
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: "order-102",
    category: "Personal & Corporate Errands",
    pickupLocation: "Ridge Towers, 4th Floor, Accra",
    dropoffLocation: "Registrar General's Department, Accra",
    description: "Submit certified true copy filings and collect registration stamp receipts.",
    urgency: "Standard",
    clientName: "David Mensah",
    clientEmail: "david@example.com",
    clientPhone: "+233 20 777 9876",
    userId: "demo-user-2",
    status: "Order Ready",
    riderId: "rider-1",
    riderName: "Kofi Mensah",
    riderPhone: "+233 24 123 4567",
    riderVehicleType: "Motorcycle",
    riderPlate: "GW-4521-23",
    riderColor: "Black",
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: "order-103",
    category: "Shopping & Vendor Services",
    pickupLocation: "Makola Market, Row B-14, Accra",
    dropoffLocation: "Cantonments, Embassy Gardens, Accra",
    description: "Procure organic produce and deliver with receipt.",
    urgency: "Standard",
    clientName: "Sarah Addo",
    clientEmail: "sarah@example.com",
    clientPhone: "+233 50 333 4444",
    userId: "demo-user-3",
    status: "Pending Assignment",
    riderId: null,
    riderName: null,
    riderPhone: null,
    riderVehicleType: null,
    riderPlate: null,
    riderColor: null,
    createdAt: new Date(Date.now() - 3600000 * 1).toISOString()
  },
  {
    id: "order-104",
    category: "Travel & Support",
    pickupLocation: "Kotoka International Airport, Terminal 3",
    dropoffLocation: "Kempinski Hotel Gold Coast City, Accra",
    description: "Luggage reception protocol and transfer for international guest.",
    urgency: "Express",
    clientName: "Michael Owusu",
    clientEmail: "michael@example.com",
    clientPhone: "+233 27 111 2222",
    userId: "demo-user-4",
    status: "Completed",
    riderId: "rider-2",
    riderName: "Kwame Asante",
    riderPhone: "+233 20 987 6543",
    riderVehicleType: "Van",
    riderPlate: "GE-8902-22",
    riderColor: "White",
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
  }
];

export const getOrders = async () => {
  if (isDemo) {
    const existing = localStorage.getItem('demo_orders');
    if (!existing || JSON.parse(existing).length === 0) {
      localStorage.setItem('demo_orders', JSON.stringify(defaultOrders));
      return defaultOrders;
    }
    const all = JSON.parse(existing);
    const sampleDelivery = all.find(order => order.id === 'order-101' && order.userId === 'demo-user-1');
    if (sampleDelivery) {
      sampleDelivery.userId = defaultOrders[0].userId;
    }
    all.forEach(order => {
      if (!order.riderId && order.riderName) {
        const matchingRiders = defaultRiders.filter(rider => rider.name.toLowerCase() === order.riderName.toLowerCase());
        if (matchingRiders.length === 1) order.riderId = matchingRiders[0].id;
      }
    });
    localStorage.setItem('demo_orders', JSON.stringify(all));
    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return all;
  }
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/orders', { headers });
    if (!res.ok) throw new Error('Failed to fetch orders');
    const list = await res.json();
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return list;
  } catch (err) {
    console.error('Error fetching orders:', err);
    throw err;
  }
};

export const updateOrder = async (id, data) => {
  if (isDemo) {
    const all = JSON.parse(localStorage.getItem('demo_orders') || '[]');
    const previousOrder = all.find(order => order.id === id);
    const updated = all.map(o => {
      if (o.id !== id) return o;
      const next = { ...o, ...data };
      if (next.status !== 'Out for Delivery' || next.riderName !== o.riderName) {
        delete next.riderLatitude;
        delete next.riderLongitude;
        delete next.riderLocationUpdatedAt;
      }
      return next;
    });
    localStorage.setItem('demo_orders', JSON.stringify(updated));
    const updatedOrder = updated.find(o => o.id === id);
    const demoUser = JSON.parse(localStorage.getItem('demo_user') || 'null');
    const demoUserData = JSON.parse(localStorage.getItem('demo_user_data') || 'null');
    if (previousOrder && updatedOrder && demoUserData && ['employee', 'rider'].includes(demoUserData.role)) {
      if (demoUserData.role === 'employee'
        && updatedOrder.riderName
        && updatedOrder.riderName !== previousOrder.riderName) {
        recordDemoStaffActivity({
          eventType: 'delivery_assigned',
          summary: `Assigned delivery to ${updatedOrder.riderName}`,
          orderId: id,
          orderCategory: updatedOrder.category
        });
      } else if (demoUserData.role === 'rider' && updatedOrder.status !== previousOrder.status) {
        const activity = {
          Accepted: ['delivery_accepted', 'Accepted delivery'],
          'Out for Delivery': ['delivery_started', 'Started delivery'],
          Completed: ['delivery_completed', 'Completed delivery']
        }[updatedOrder.status];
        if (activity) {
          const logEntry = {
            eventType: activity[0],
            summary: activity[1],
            orderId: id,
            orderCategory: updatedOrder.category
          };
          if (updatedOrder.status === 'Completed') {
            const logs = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
            const started = [...logs].reverse().find(entry =>
              entry.staffUid === demoUser?.uid
              && entry.orderId === id
              && entry.eventType === 'delivery_started'
            );
            logEntry.durationSeconds = started
              ? Math.max(0, Math.floor((Date.now() - new Date(started.occurredAt).getTime()) / 1000))
              : null;
          }
          recordDemoStaffActivity(logEntry);
        }
      }
    }
    return updatedOrder;
  }
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/orders/${id}`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('Failed to update order');
  return await res.json();
};

export const getDeliveryLocation = async (id) => {
  if (isDemo) {
    const orders = JSON.parse(localStorage.getItem('demo_orders') || '[]');
    const order = orders.find(item => item.id === id);
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'Out for Delivery') {
      return { latitude: null, longitude: null, updatedAt: null };
    }
    return {
      latitude: order.riderLatitude ?? null,
      longitude: order.riderLongitude ?? null,
      updatedAt: order.riderLocationUpdatedAt ?? null
    };
  }

  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error('Sign in to view this delivery location.');
  const res = await fetch(`/api/orders/${encodeURIComponent(id)}/location`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Failed to fetch delivery location.');
  }
  return await res.json();
};

export const updateDeliveryLocation = async (id, { latitude, longitude }) => {
  if (isDemo) {
    const orders = JSON.parse(localStorage.getItem('demo_orders') || '[]');
    const order = orders.find(item => item.id === id);
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'Out for Delivery') {
      throw new Error('Location sharing is only enabled while the delivery is out for delivery.');
    }
    const updatedAt = new Date().toISOString();
    const updatedOrders = orders.map(item => item.id === id
      ? { ...item, riderLatitude: latitude, riderLongitude: longitude, riderLocationUpdatedAt: updatedAt }
      : item);
    localStorage.setItem('demo_orders', JSON.stringify(updatedOrders));
    return { latitude, longitude, updatedAt };
  }

  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error('Sign in to share your delivery location.');
  const res = await fetch(`/api/orders/${encodeURIComponent(id)}/location`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude, longitude })
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Failed to update delivery location.');
  }
  return await res.json();
};

export const deleteOrder = async (id) => {
  if (isDemo) {
    const all = JSON.parse(localStorage.getItem('demo_orders') || '[]');
    const filtered = all.filter(o => o.id !== id);
    localStorage.setItem('demo_orders', JSON.stringify(filtered));
    return;
  }
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { method: 'DELETE', headers });
  if (!res.ok) throw new Error('Failed to delete order');
};

