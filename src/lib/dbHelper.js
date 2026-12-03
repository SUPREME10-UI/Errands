import { auth } from '../firebaseConfig';
import { isDemoMode as isDemo } from './runtimeMode';
import { chatChannels } from './chatAuthorization';

const getAuthHeaders = async () => {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) {
    throw new Error('You must be signed in to access this resource.');
  }
  return { Authorization: `Bearer ${token}` };
};

const readApiJson = async (response, fallbackMessage) => {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('json')) {
    const body = await response.text();
    if (body.trimStart().startsWith('<')) {
      throw new Error('The server returned a web page instead of an API response. Restart the backend and confirm the /api proxy points to localhost:3000.');
    }
    throw new Error(body || fallbackMessage);
  }
  return response.json();
};

const defaultServices = [
  {
    id: "service-1",
    title: "Personal & Corporate Errands",
    badge: "Corporate",
    desc: "Personal and business errands, administrative assistance and practical day-to-day coordination.",
    bullets: [
      "Corporate document filing",
      "Office supplies and vendor coordination",
      "Scheduled personal or business assistance"
    ],
    iconName: "Briefcase",
    basePrice: 50
  },
  {
    id: "service-2",
    title: "Parcel Pickup & Delivery",
    badge: "Logistics",
    desc: "Coordinated collection and handover for parcels and documents when transport is required.",
    bullets: [
      "Scheduled document collection",
      "Agreed pickup and handover points",
      "Handling instructions confirmed in advance"
    ],
    iconName: "Truck",
    basePrice: 50
  },
  {
    id: "service-3",
    title: "Travel & Support",
    badge: "Support",
    desc: "On-ground coordination for arrivals, guests, appointments and other agreed travel needs.",
    bullets: [
      "Arrival and guest coordination",
      "Airport or hotel support",
      "Travel-related appointments and follow-up"
    ],
    iconName: "Plane",
    basePrice: 80
  },
  {
    id: "service-4",
    title: "Shopping & Vendor Services",
    badge: "Personal",
    desc: "Client-approved sourcing, purchasing and vendor coordination within an agreed budget.",
    bullets: [
      "Shopping and product sourcing",
      "Vendor liaison and purchasing",
      "Receipts and approved spending updates"
    ],
    iconName: "ShoppingCart",
    basePrice: 60
  },
  {
    id: "service-5",
    title: "House Management",
    badge: "Property",
    desc: "Property checks, tenant communication and maintenance coordination within an agreed scope.",
    bullets: [
      "Property condition checks",
      "Maintenance and service-provider coordination",
      "Tenant communication and reporting"
    ],
    iconName: "Home",
    basePrice: 120
  },
  {
    id: "service-6",
    title: "Documentation & Compliance Assistance",
    badge: "Compliance",
    desc: "Administrative coordination for document collection, appointments, submissions and follow-ups.",
    bullets: [
      "Document collection and submission coordination",
      "Appointment and process follow-up",
      "Administrative support (no legal advice)"
    ],
    iconName: "FileText",
    basePrice: 150
  },
  {
    id: "service-7",
    title: "Site Inspection Updates",
    badge: "Inspections",
    desc: "On-ground site visits and progress updates based on a client-agreed checklist and reporting format.",
    bullets: [
      "Site observations and agreed photo updates",
      "Progress checks against supplied instructions",
      "Written updates for client review"
    ],
    iconName: "Camera",
    basePrice: 250
  }
];

// Helper to seed localStorage
const seedLocalStorage = () => {
  const existing = localStorage.getItem('demo_services');
  if (!existing || JSON.parse(existing).length === 0) {
    localStorage.setItem('demo_services', JSON.stringify(defaultServices));
  }
};

export const getServices = async () => {
  if (isDemo) {
    seedLocalStorage();
    return JSON.parse(localStorage.getItem('demo_services') || '[]');
  }

  try {
    const res = await fetch('/api/services');
    if (!res.ok) throw new Error('Failed to fetch services');
    return await res.json();
  } catch (error) {
    console.error("Error fetching services from the database:", error);
    return defaultServices;
  }
};

export const saveService = async (service) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_services') || '[]');
    if (service.id) {
      // Update
      const idx = list.findIndex(s => s.id === service.id);
      if (idx !== -1) {
        list[idx] = service;
      }
    } else {
      // Add
      service.id = `service-${Date.now()}`;
      list.push(service);
    }
    localStorage.setItem('demo_services', JSON.stringify(list));
    return service;
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/services', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(service)
  });
  const result = await readApiJson(res, 'Failed to save service.');
  if (!res.ok) throw new Error(result.error || 'Failed to save service.');
  return result;
};

export const deleteService = async (id) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_services') || '[]');
    const filtered = list.filter(s => s.id !== id);
    localStorage.setItem('demo_services', JSON.stringify(filtered));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/services/${id}`, {
    method: 'DELETE',
    headers
  });
  if (!res.ok) throw new Error('Failed to delete service');
};

export const getContactMessages = async () => {
  if (isDemo) {
    const msgs = JSON.parse(localStorage.getItem('demo_contact_messages') || '[]');
    const testimonials = JSON.parse(localStorage.getItem('demo_testimonials') || '[]').map(review => ({
      ...review,
      subject: review.rating
        ? `Client testimonial - ${review.rating}/5 stars`
        : 'Client testimonial',
      privacyConsent: review.permission,
      status: review.status === 'pending-review' ? 'unread' : review.status,
    }));
    const entries = [...msgs, ...testimonials];
    entries.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return entries;
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/contact-messages', { headers });
  if (!res.ok) throw new Error('Failed to fetch contact messages');
  return await res.json();
};

export const updateContactStatus = async (id, status) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_contact_messages') || '[]');
    const updated = list.map(m => m.id === id ? { ...m, status } : m);
    localStorage.setItem('demo_contact_messages', JSON.stringify(updated));
    const testimonials = JSON.parse(localStorage.getItem('demo_testimonials') || '[]');
    const updatedTestimonials = testimonials.map(review => review.id === id ? { ...review, status } : review);
    localStorage.setItem('demo_testimonials', JSON.stringify(updatedTestimonials));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/contact-messages/${id}`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  if (!res.ok) throw new Error('Failed to update contact status');
};

export const deleteContactMessage = async (id) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_contact_messages') || '[]');
    const filtered = list.filter(m => m.id !== id);
    localStorage.setItem('demo_contact_messages', JSON.stringify(filtered));
    const testimonials = JSON.parse(localStorage.getItem('demo_testimonials') || '[]');
    localStorage.setItem('demo_testimonials', JSON.stringify(testimonials.filter(review => review.id !== id)));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/contact-messages/${id}`, {
    method: 'DELETE',
    headers
  });
  if (!res.ok) throw new Error('Failed to delete contact message');
};

/* ═══════════════════════════════════════════════════
   ORDERS & MOCK DATA
   ═══════════════════════════════════════════════════ */
const defaultOrders = [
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

const recordDemoStaffActivity = activity => {
  const demoUser = JSON.parse(localStorage.getItem('demo_user') || 'null');
  const userData = JSON.parse(localStorage.getItem('demo_user_data') || 'null');
  if (!demoUser || !userData || !['employee', 'rider'].includes(userData.role)) return;
  const profile = JSON.parse(localStorage.getItem('demo_riders') || '[]')
    .find(rider => rider.email?.toLowerCase() === demoUser.email?.toLowerCase());
  const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
  entries.push({
    id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    staffUid: demoUser.uid,
    staffId: profile?.id || null,
    staffName: profile?.name || userData.name || demoUser.displayName,
    staffEmail: demoUser.email,
    staffType: userData.role,
    occurredAt: new Date().toISOString(),
    endedAt: null,
    durationSeconds: null,
    ...activity
  });
  localStorage.setItem('demo_staff_activity_logs', JSON.stringify(entries));
};

export const startStaffAuditSession = async ({ sessionId, user, userData }) => {
  if (!['employee', 'rider'].includes(userData?.role)) return;
  if (isDemo) {
    const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
    if (entries.some(entry => entry.sessionId === sessionId)) return;
    const profile = JSON.parse(localStorage.getItem('demo_riders') || '[]')
      .find(rider => rider.email?.toLowerCase() === user?.email?.toLowerCase());
    entries.push({
      id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sessionId,
      staffUid: user.uid,
      staffId: profile?.id || null,
      staffName: profile?.name || userData.name || user.displayName,
      staffEmail: user.email,
      staffType: userData.role,
      eventType: 'session',
      summary: 'Signed in',
      orderId: null,
      orderCategory: null,
      occurredAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      endedAt: null,
      durationSeconds: null
    });
    localStorage.setItem('demo_staff_activity_logs', JSON.stringify(entries));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/staff-audit/sessions', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId })
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to record staff sign-in.');
  }
};

export const touchStaffAuditSession = async sessionId => {
  if (!sessionId) return;
  if (isDemo) {
    const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
    const updated = entries.map(entry => entry.sessionId === sessionId && !entry.endedAt
      ? { ...entry, lastSeenAt: new Date().toISOString() }
      : entry);
    localStorage.setItem('demo_staff_activity_logs', JSON.stringify(updated));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/staff-audit/sessions/${encodeURIComponent(sessionId)}/heartbeat`, {
    method: 'PUT',
    headers
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to update staff session activity.');
  }
};

export const endStaffAuditSession = async sessionId => {
  if (!sessionId) return;
  if (isDemo) {
    const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
    const endedAt = new Date();
    const updated = entries.map(entry => {
      if (entry.sessionId !== sessionId || entry.endedAt) return entry;
      return {
        ...entry,
        endedAt: endedAt.toISOString(),
        durationSeconds: Math.max(0, Math.floor((endedAt.getTime() - new Date(entry.occurredAt).getTime()) / 1000))
      };
    });
    localStorage.setItem('demo_staff_activity_logs', JSON.stringify(updated));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/staff-audit/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'PUT',
    headers
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to record staff sign-out.');
  }
};

export const getStaffActivityLogs = async () => {
  if (isDemo) {
    const now = Date.now();
    return JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]')
      .map(entry => {
        if (entry.eventType !== 'session') return entry;
        const lastSeenAt = entry.lastSeenAt || entry.occurredAt;
        const isActive = !entry.endedAt && now - new Date(lastSeenAt).getTime() < 5 * 60 * 1000;
        const endedAt = entry.endedAt || (isActive ? null : lastSeenAt);
        const endTime = endedAt ? new Date(endedAt).getTime() : now;
        return {
          ...entry,
          endedAt,
          isActive,
          isStale: !entry.endedAt && !isActive,
          durationSeconds: entry.durationSeconds ?? Math.max(0, Math.floor((endTime - new Date(entry.occurredAt).getTime()) / 1000))
        };
      })
      .sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt));
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/staff-activity-logs', { headers });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to load staff activity logs.');
  }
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

/* ═══════════════════════════════════════════════════
   RIDERS
   ═══════════════════════════════════════════════════ */
const defaultRiders = [
  {
    id: 'employee-demo',
    name: 'Front Desk Team',
    email: 'employee@demo.com',
    phone: '+233 24 123 4567',
    status: 'active',
    staffType: 'employee'
  },
  {
    id: "rider-1",
    name: "Kofi Mensah",
    email: "rider@demo.com",
    phone: "+233 24 123 4567",
    vehicleType: "Motorcycle",
    plate: "GW-4521-23",
    color: "Black",
    status: "active",
    staffType: "rider"
  },
  {
    id: "rider-2",
    name: "Kwame Asante",
    email: "kwame@errands.com",
    phone: "+233 20 987 6543",
    vehicleType: "Van",
    plate: "GE-8902-22",
    color: "White",
    status: "active",
    staffType: "rider"
  },
  {
    id: "rider-3",
    name: "Ama Boateng",
    email: "ama@errands.com",
    phone: "+233 55 456 7890",
    vehicleType: "Car",
    plate: "GT-3312-24",
    color: "Blue",
    status: "active",
    staffType: "rider"
  }
];

export const getRiders = async () => {
  if (isDemo) {
    const existing = localStorage.getItem('demo_riders');
    if (!existing || JSON.parse(existing).length === 0) {
      localStorage.setItem('demo_riders', JSON.stringify(defaultRiders));
      return defaultRiders;
    }
    return getDemoStaffChatProfiles();
  }
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/riders', { headers });
    if (!res.ok) throw new Error('Failed to fetch riders');
    return await res.json();
  } catch (error) {
    console.error("Error fetching riders:", error);
    throw error;
  }
};

export const getRiderProfilePicture = async id => {
  if (isDemo) {
    const riders = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    return riders.find(rider => rider.id === id)?.profilePicture || null;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/riders/${encodeURIComponent(id)}/profile-picture`, { headers });
  if (response.status === 404 || response.status === 204) return null;
  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error || 'Unable to load the staff profile picture.');
  }

  return URL.createObjectURL(await response.blob());
};

export const saveRider = async (rider) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    if (rider.id) {
      const idx = list.findIndex(r => r.id === rider.id);
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          ...rider,
          profilePicture: rider.profilePicture || list[idx].profilePicture || ''
        };
      }
      else list.push(rider);
    } else {
      rider.id = `rider-${Date.now()}`;
      list.push(rider);
    }
    localStorage.setItem('demo_riders', JSON.stringify(list));
    return rider;
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/riders', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(rider)
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Failed to save staff profile.');
  return result;
};

export const sendStaffPasswordSetupLink = async (id) => {
  if (isDemo) return { loginInvitationSent: false };

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/riders/${encodeURIComponent(id)}/password-setup`, {
    method: 'POST',
    headers
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Failed to send the password setup link.');
  return result;
};

export const updateRiderAvailability = async (id, status) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    const previous = list.find(rider => rider.id === id);
    const updated = list.map(rider => rider.id === id ? { ...rider, status } : rider);
    localStorage.setItem('demo_riders', JSON.stringify(updated));
    if (previous && previous.status !== status) {
      recordDemoStaffActivity({
        eventType: status === 'active' ? 'duty_started' : 'duty_ended',
        summary: status === 'active' ? 'Went on duty' : 'Went off duty'
      });
    }
    return updated.find(rider => rider.id === id);
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/riders/${encodeURIComponent(id)}/availability`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  if (!res.ok) throw new Error('Failed to update courier availability');
  return await res.json();
};

export const deleteRider = async (id) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    localStorage.setItem('demo_riders', JSON.stringify(list.filter(r => r.id !== id)));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/riders/${id}`, {
    method: 'DELETE',
    headers
  });
  if (!res.ok) throw new Error('Failed to delete rider');
};

/* ═══════════════════════════════════════════════════
   USERS MANAGEMENT
   ═══════════════════════════════════════════════════ */
export const getUsers = async () => {
  if (isDemo) {
    const demoUsers = [
      { uid: 'demo-admin-uid', name: 'Demo Administrator', email: 'admin@demo.com', role: 'admin', phone: '+233 24 000 0000', createdAt: '2025-01-15T10:00:00Z' },
      { uid: 'demo-employee-uid', name: 'Front Desk Team', email: 'employee@demo.com', role: 'employee', phone: '+233 24 000 0001', createdAt: '2025-02-01T12:00:00Z' },
      { uid: 'demo-rider-uid', name: 'Kofi Mensah', email: 'rider@demo.com', role: 'rider', phone: '+233 24 123 4567', createdAt: '2025-02-02T12:00:00Z' },
      { uid: 'demo-user-1', name: 'Abena Osei', email: 'abena@example.com', role: 'user', phone: '+233 24 555 1234', createdAt: '2025-02-10T14:30:00Z' },
      { uid: 'demo-user-2', name: 'David Mensah', email: 'david@example.com', role: 'user', phone: '+233 20 777 9876', createdAt: '2025-02-12T09:15:00Z' },
      { uid: 'demo-user-3', name: 'Sarah Addo', email: 'sarah@example.com', role: 'user', phone: '+233 50 333 4444', createdAt: '2025-02-14T11:45:00Z' }
    ];
    const saved = localStorage.getItem('demo_users_list');
    if (!saved) {
      localStorage.setItem('demo_users_list', JSON.stringify(demoUsers));
      return demoUsers;
    }
    return JSON.parse(saved);
  }
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/users', { headers });
    if (!res.ok) throw new Error('Failed to fetch users');
    return await res.json();
  } catch (err) {
    console.error("Error fetching users:", err);
    throw err;
  }
};

export const updateUserRole = async (uid, role) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_users_list') || '[]');
    const updated = list.map(u => u.uid === uid ? { ...u, role } : u);
    localStorage.setItem('demo_users_list', JSON.stringify(updated));
    return;
  }
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/users/${uid}/role`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ role })
  });
  if (!res.ok) throw new Error('Failed to update user role');
};

export const getUserProfilePicture = async uid => {
  if (isDemo) {
    return localStorage.getItem(`demo_profile_picture_${uid}`);
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/users/${encodeURIComponent(uid)}/profile-picture`, { headers });
  if (response.status === 404 || response.status === 204) return null;
  if (!response.ok) {
    const result = await readApiJson(response, 'Unable to load your profile picture.');
    throw new Error(result.error || 'Unable to load your profile picture.');
  }

  return URL.createObjectURL(await response.blob());
};

export const updateUserProfile = async (uid, profile) => {
  if (isDemo) {
    const current = JSON.parse(localStorage.getItem('demo_user_data') || '{}');
    const updated = { ...current, ...profile };
    localStorage.setItem('demo_user_data', JSON.stringify(updated));
    return updated;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/users/${encodeURIComponent(uid)}/profile`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(profile)
  });
  const result = await readApiJson(response, 'Unable to update your account details.');
  if (!response.ok) throw new Error(result.error || 'Unable to update your account details.');
  return result;
};

export const saveUserProfilePicture = async (uid, profilePicture) => {
  if (isDemo) {
    localStorage.setItem(`demo_profile_picture_${uid}`, profilePicture);
    return;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/users/${encodeURIComponent(uid)}/profile-picture`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ profilePicture })
  });
  const result = await readApiJson(response, 'Unable to save your profile picture.');
  if (!response.ok) throw new Error(result.error || 'Unable to save your profile picture.');
};


/* ═══════════════════════════════════════════════════
   CHAT MESSAGES
   ═══════════════════════════════════════════════════ */
const getDemoChatStorageKey = (orderId, channel) => `demo_chat_${orderId}_${channel}`;

const getDemoChatMessages = (orderId, channel) => {
  const storageKey = getDemoChatStorageKey(orderId, channel);
  const channelMessages = localStorage.getItem(storageKey);
  if (channelMessages !== null) return JSON.parse(channelMessages);

  const legacyMessages = localStorage.getItem(`demo_chat_${orderId}`);
  if (legacyMessages === null) return [];

  const migratedMessages = JSON.parse(legacyMessages).filter(message => {
    const messageChannel = message.channel
      || (message.senderType === 'courier' ? chatChannels.RIDER : chatChannels.FRONT_DESK);
    return messageChannel === channel;
  });
  localStorage.setItem(storageKey, JSON.stringify(migratedMessages));
  return migratedMessages;
};

const getDemoStaffChatProfiles = () => {
  const saved = localStorage.getItem('demo_riders');
  const profiles = saved ? JSON.parse(saved) : defaultRiders;
  const demoEmployee = defaultRiders.find(profile => profile.staffType === 'employee');
  if (saved && demoEmployee && !profiles.some(profile => profile.email?.toLowerCase() === demoEmployee.email)) {
    profiles.push(demoEmployee);
    localStorage.setItem('demo_riders', JSON.stringify(profiles));
  }
  return profiles;
};

const getDemoStaffChatProfile = staffId => {
  const profiles = getDemoStaffChatProfiles();
  if (staffId !== 'me') return profiles.find(profile => String(profile.id) === String(staffId));

  const currentUser = JSON.parse(localStorage.getItem('demo_user') || 'null');
  const userData = JSON.parse(localStorage.getItem('demo_user_data') || 'null');
  return profiles.find(profile => (
    profile.email?.toLowerCase() === currentUser?.email?.toLowerCase()
    && profile.staffType === userData?.role
  ));
};

const getDemoStaffChatStorageKey = staffId => `demo_staff_chat_${staffId}`;

export const getStaffDirectMessages = async staffId => {
  if (isDemo) {
    const profile = getDemoStaffChatProfile(staffId);
    if (!profile) throw new Error('Staff profile is not linked to this account.');
    return {
      staffId: profile.id,
      messages: JSON.parse(localStorage.getItem(getDemoStaffChatStorageKey(profile.id)) || '[]'),
    };
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/staff-chats/${encodeURIComponent(staffId)}/messages`, { headers });
  if (!response.ok) {
    const result = await readApiJson(response, 'Failed to fetch staff messages');
    throw new Error(result.error || 'Failed to fetch staff messages');
  }
  return response.json();
};

export const sendStaffDirectMessage = async (staffId, text, senderName, senderType) => {
  if (isDemo) {
    const profile = getDemoStaffChatProfile(staffId);
    if (!profile) throw new Error('Staff profile is not linked to this account.');
    const storageKey = getDemoStaffChatStorageKey(profile.id);
    const messages = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const message = {
      id: `staffmsg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      staffId: profile.id,
      text,
      senderName,
      senderType,
      createdAt: new Date().toISOString(),
    };
    messages.push(message);
    localStorage.setItem(storageKey, JSON.stringify(messages));
    return message;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/staff-chats/${encodeURIComponent(staffId)}/messages`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) {
    const result = await readApiJson(response, 'Failed to send staff message');
    throw new Error(result.error || 'Failed to send staff message');
  }
  return response.json();
};

export const sendMessage = async (orderId, text, senderName, senderType, channel = chatChannels.FRONT_DESK) => {
  const payload = {
    text,
    senderName,
    senderType, // Demo-only; production derives the sender type from the authenticated account.
    channel,
    createdAt: new Date().toISOString()
  };

  if (isDemo) {
    const messages = getDemoChatMessages(orderId, channel);
    messages.push({ id: `msg-${Date.now()}`, ...payload });
    localStorage.setItem(getDemoChatStorageKey(orderId, channel), JSON.stringify(messages));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/orders/${orderId}/messages`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, channel })
  });
  if (!res.ok) throw new Error('Failed to send message');
};

export const getMessages = async (orderId, channel = chatChannels.FRONT_DESK) => {
  if (isDemo) {
    return getDemoChatMessages(orderId, channel);
  }
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/orders/${orderId}/messages?channel=${encodeURIComponent(channel)}`, { headers });
    if (!res.ok) throw new Error('Failed to fetch messages');
    return await res.json();
  } catch (error) {
    console.error("Error fetching messages:", error);
    throw error;
  }
};

export const getLatestChatMessages = async () => {
  if (isDemo) {
    const orders = await getOrders();
    const orderMessages = orders.flatMap(order => {
      const channels = order.riderId
        ? [
            chatChannels.FRONT_DESK,
            chatChannels.RIDER,
            chatChannels.ADMIN_FRONT_DESK,
            chatChannels.ADMIN_RIDER,
          ]
        : [chatChannels.FRONT_DESK, chatChannels.ADMIN_FRONT_DESK];
      return channels.map(channel => {
        const messages = getDemoChatMessages(order.id, channel);
        const sortedMessages = messages.slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        const latest = sortedMessages[sortedMessages.length - 1];
        return {
          orderId: order.id,
          channel,
          id: latest?.id || null,
          senderType: latest?.senderType || null,
          createdAt: latest?.createdAt || null,
        };
      });
    });
    const currentUser = JSON.parse(localStorage.getItem('demo_user') || 'null');
    const userData = JSON.parse(localStorage.getItem('demo_user_data') || 'null');
    const staffProfiles = getDemoStaffChatProfiles();
    const visibleProfiles = userData?.role === 'admin'
      ? staffProfiles.filter(profile => ['employee', 'rider'].includes(profile.staffType))
      : ['employee', 'rider'].includes(userData?.role)
        ? staffProfiles.filter(profile => (
            profile.staffType === userData.role
            && profile.email?.toLowerCase() === currentUser?.email?.toLowerCase()
          ))
        : [];
    const staffMessages = visibleProfiles.map(profile => {
      const messages = JSON.parse(localStorage.getItem(getDemoStaffChatStorageKey(profile.id)) || '[]');
      const latest = messages[messages.length - 1];
      return {
        orderId: profile.id,
        staffId: profile.id,
        channel: chatChannels.STAFF_DIRECT,
        id: latest?.id || null,
        senderType: latest?.senderType || null,
        createdAt: latest?.createdAt || null,
      };
    });
    return [...orderMessages, ...staffMessages];
  }

  const headers = await getAuthHeaders();
  const response = await fetch('/api/chat/latest', { headers });
  if (!response.ok) throw new Error('Failed to fetch latest chat messages');
  const [orderMessages, staffMessagesResponse] = await Promise.all([
    response.json(),
    fetch('/api/staff-chats/latest', { headers }),
  ]);
  if (!staffMessagesResponse.ok) {
    const result = await readApiJson(staffMessagesResponse, 'Failed to fetch latest staff messages');
    throw new Error(result.error || 'Failed to fetch latest staff messages');
  }
  const staffMessages = await staffMessagesResponse.json();
  return [...orderMessages, ...staffMessages];
};
