import { db } from './firebase.js';

export const COLLECTIONS = {
  USERS: 'users',
  SERVICES: 'services',
  ORDERS: 'orders',
  RIDERS: 'riders',
  CONTACT_MESSAGES: 'contact_messages',
  CHAT_MESSAGES: 'chat_messages',
  STAFF_CHAT_MESSAGES: 'staff_chat_messages',
  STAFF_ACTIVITY_LOGS: 'staff_activity_logs',
};

export function getDb() {
  if (!db) {
    throw new Error(
      'Firebase Firestore is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON (and VITE_FIREBASE_PROJECT_ID) in .env.'
    );
  }
  return db;
}

export const isDuplicateKeyError = error =>
  error?.code === 6 || error?.code === 'ALREADY_EXISTS' || error?.code === 'already-exists';

export const toIsoString = value => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  return String(value);
};

export const toMillis = value => {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value.toMillis === 'function') return value.toMillis();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const normalizeEmail = email => String(email || '').trim().toLowerCase();

const defaultServices = [
  {
    id: 'service-1',
    title: 'Personal & Corporate Errands',
    badge: 'Corporate',
    desc: 'Personal and business errands, administrative assistance and practical day-to-day coordination.',
    bullets: ['Corporate document filing', 'Office supplies and vendor coordination', 'Scheduled personal or business assistance'],
    iconName: 'Briefcase',
    basePrice: 50
  },
  {
    id: 'service-2',
    title: 'Parcel Pickup & Delivery',
    badge: 'Logistics',
    desc: 'Coordinated collection and handover for parcels and documents when transport is required.',
    bullets: ['Scheduled document collection', 'Agreed pickup and handover points', 'Handling instructions confirmed in advance'],
    iconName: 'Truck',
    basePrice: 50
  },
  {
    id: 'service-3',
    title: 'Travel & Support',
    badge: 'Support',
    desc: 'On-ground coordination for arrivals, guests, appointments and other agreed travel needs.',
    bullets: ['Arrival and guest coordination', 'Airport or hotel support', 'Travel-related appointments and follow-up'],
    iconName: 'Plane',
    basePrice: 80
  },
  {
    id: 'service-4',
    title: 'Shopping & Vendor Services',
    badge: 'Personal',
    desc: 'Client-approved sourcing, purchasing and vendor coordination within an agreed budget.',
    bullets: ['Shopping and product sourcing', 'Vendor liaison and purchasing', 'Receipts and approved spending updates'],
    iconName: 'ShoppingCart',
    basePrice: 60
  },
  {
    id: 'service-5',
    title: 'House Management',
    badge: 'Property',
    desc: 'Property checks, tenant communication and maintenance coordination within an agreed scope.',
    bullets: ['Property condition checks', 'Maintenance and service-provider coordination', 'Tenant communication and reporting'],
    iconName: 'Home',
    basePrice: 120
  },
  {
    id: 'service-6',
    title: 'Documentation & Compliance Assistance',
    badge: 'Compliance',
    desc: 'Administrative coordination for document collection, appointments, submissions and follow-ups.',
    bullets: ['Document collection and submission coordination', 'Appointment and process follow-up', 'Administrative support (no legal advice)'],
    iconName: 'FileText',
    basePrice: 150
  },
  {
    id: 'service-7',
    title: 'Site Inspection Updates',
    badge: 'Inspections',
    desc: 'On-ground site visits and progress updates based on a client-agreed checklist and reporting format.',
    bullets: ['Site observations and agreed photo updates', 'Progress checks against supplied instructions', 'Written updates for client review'],
    iconName: 'Camera',
    basePrice: 250
  }
];

export async function initDb() {
  try {
    const firestore = getDb();
    const servicesSnap = await firestore.collection(COLLECTIONS.SERVICES).limit(1).get();
    if (servicesSnap.empty) {
      console.log('🌱 Seeding initial services catalogue into Firestore...');
      const batch = firestore.batch();
      const now = new Date().toISOString();
      for (const service of defaultServices) {
        const ref = firestore.collection(COLLECTIONS.SERVICES).doc(service.id);
        batch.set(ref, {
          id: service.id,
          title: service.title,
          badge: service.badge,
          desc: service.desc,
          iconName: service.iconName,
          basePrice: service.basePrice,
          bullets: service.bullets,
          workflowConfig: null,
          createdAt: now,
        });
      }
      await batch.commit();
      console.log('🌱 Services catalogue successfully seeded into Firestore.');
    } else {
      console.log('✅ Firestore services collection verified.');
    }
  } catch (error) {
    console.error('❌ Error initializing Firestore:', error.message || error);
  }
}

export async function verifyDbConnection() {
  try {
    const firestore = getDb();
    await firestore.collection(COLLECTIONS.SERVICES).limit(1).get();
    console.log('✅ Connected to Firebase Cloud Firestore.');
  } catch (error) {
    console.error('❌ Firestore connection error:', error.message || error);
  }
}
