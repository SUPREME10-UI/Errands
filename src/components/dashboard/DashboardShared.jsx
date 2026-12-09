import { coreServiceCategories, getServiceWorkflow } from '../../lib/serviceWorkflows';

export const uniqueCategories = categories => categories.filter((category, index, list) =>
  list.findIndex(candidate => candidate.value === category.value) === index
);

export const CATEGORIES = uniqueCategories([
  { value: 'Personal & Corporate Errands', base: 50, icon: '🏢', desc: 'Personal tasks, lifestyle assistance and business errands' },
  { value: 'Parcel Pickup & Delivery', base: 50, icon: '📦', desc: 'Coordinated parcel and document collection and handover' },
  { value: 'Travel & Support', base: 80, icon: '✈️', desc: 'On-ground arrival, guest and travel support' },
  { value: 'Shopping & Vendor Services', base: 60, icon: '🛒', desc: 'Sourcing, purchasing and vendor coordination' },
  { value: 'House Management', base: 120, icon: '🏠', desc: 'Property checks, tenant and maintenance coordination' },
  { value: 'Documentation & Compliance Assistance', base: 150, icon: '📋', desc: 'Document collection, appointments and administrative follow-ups' },
  { value: 'Site Inspection Updates', base: 250, icon: '🔍', desc: 'On-site progress checks and client-agreed reporting' },
  ...coreServiceCategories.map(service => ({
    value: service.title,
    base: 0,
    icon: '📋',
    desc: getServiceWorkflow(service.title).description
  })),
]);

export const URGENCY_OPTIONS = [
  { value: 'Standard', label: 'Standard', sub: 'Planned review', price: 0, colour: '#64748b' },
  { value: 'Urgent', label: 'Time-sensitive', sub: 'Prompt review requested', price: 0, colour: '#d97706' },
  { value: 'Express', label: 'Highest priority', sub: 'Subject to availability', price: 0, colour: '#dc2626' },
];

export const STATUS_STEPS = ['Pending Assignment', 'Assigned', 'Out for Delivery', 'Completed'];

export const getStepIdx = (s) => {
  if (s === 'Order Ready' || s === 'Accepted') return 1;
  return STATUS_STEPS.indexOf(s);
};

export const getStatusKey = (s) => {
  if (s === 'Pending Assignment') return 'pending';
  if (s === 'Order Ready' || s === 'Assigned' || s === 'Accepted') return 'ready';
  if (s === 'Out for Delivery') return 'delivering';
  if (s === 'Completed') return 'completed';
  if (s === 'Rejected') return 'rejected';
  return 'pending';
};

export const STEP_LABELS = ['Submitted', 'Prepared', 'En Route', 'Delivered'];

export const hasDeliveryRoute = order => Boolean(order?.pickupLocation && order?.dropoffLocation);

export const getETA = (status, hasRoute = true) => {
  if (status === 'Completed') return { label: hasRoute ? 'Delivered' : 'Request completed', cls: 'done' };
  if (status === 'Out for Delivery') return { label: 'Courier en route', cls: 'live' };
  if (status === 'Order Ready' || status === 'Assigned' || status === 'Accepted') {
    return { label: hasRoute ? 'Courier assigned' : 'Coordination started', cls: 'soon' };
  }
  return { label: hasRoute ? 'Awaiting courier assignment' : 'Awaiting request review', cls: '' };
};

export const Icon = ({ name, size = 18, className = '' }) => {
  const paths = {
    map: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></>,
    star: <polygon points="12 3 14.8 8.7 21 9.6 16.5 14 17.6 20.2 12 17.3 6.4 20.2 7.5 14 3 9.6 9.2 8.7 12 3"/>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    clock: <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>,
    check: <><polyline points="20 6 9 17 4 12"/></>,
    search: <><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></>,
    bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9zm-8 13a2 2 0 0 0 4 0"/></>,
    chat: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>,
    user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>,
    down: <><polyline points="6 9 12 15 18 9"/></>,
    up: <><polyline points="18 15 12 9 6 15"/></>,
    print: <><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></>,
    send: <><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></>,
    pin: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></>,
    target: <><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></>,
    upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></>,
    phone: <><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></>,
    x: <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>,
    logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a7.8 7.8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a7.8 7.8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a7.8 7.8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a7.8 7.8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.9z"/></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {paths[name]}
    </svg>
  );
};
