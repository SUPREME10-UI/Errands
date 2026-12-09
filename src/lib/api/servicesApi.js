import { isDemo, getAuthHeaders } from './client';

export const defaultServices = [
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
