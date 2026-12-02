import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Camera, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getMessages, sendMessage, getServices, getOrders, getUserProfilePicture, saveUserProfilePicture } from '../lib/dbHelper';
import AccountSettings from '../components/AccountSettings';
import DeliveryMap from '../components/DeliveryMap';
import ServiceRequestFields from '../components/ServiceRequestFields';
import PortalLogo from '../components/PortalLogo';
import MobileSidebarControls from '../components/MobileSidebarControls';
import RoleNavIcon from '../components/RoleNavIcon';
import SidebarCollapseButton from '../components/SidebarCollapseButton';
import { isDemoUser } from '../lib/runtimeMode';
import { createProfilePictureDataUrl } from '../lib/profilePicture';
import { coreServiceCategories, getServiceWorkflow, requiresDeliveryRoute, validateServiceRequest } from '../lib/serviceWorkflows';
import './dashboard.css';

// ── Helper: category data ─────────────────────────
const uniqueCategories = categories => categories.filter((category, index, list) =>
  list.findIndex(candidate => candidate.value === category.value) === index
);

const CATEGORIES = uniqueCategories([
  { value: 'Personal & Corporate Errands', base: 50, icon: '🏢', desc: 'Personal tasks, lifestyle assistance and business errands' },
  { value: 'Parcel Pickup & Delivery',     base: 50, icon: '📦', desc: 'Coordinated parcel and document collection and handover' },
  { value: 'Travel & Support',             base: 80, icon: '✈️', desc: 'On-ground arrival, guest and travel support' },
  { value: 'Shopping & Vendor Services',   base: 60, icon: '🛒', desc: 'Sourcing, purchasing and vendor coordination' },
  { value: 'House Management',             base: 120, icon: '🏠', desc: 'Property checks, tenant and maintenance coordination' },
  { value: 'Documentation & Compliance Assistance', base: 150, icon: '📋', desc: 'Document collection, appointments and administrative follow-ups' },
  { value: 'Site Inspection Updates',      base: 250, icon: '🔍', desc: 'On-site progress checks and client-agreed reporting' },
  ...coreServiceCategories.map(service => ({
    value: service.title,
    base: 0,
    icon: '📋',
    desc: getServiceWorkflow(service.title).description
  })),
]);

const URGENCY_OPTIONS = [
  { value: 'Standard', label: 'Standard',     sub: 'Planned review', price: 0,   colour: '#64748b' },
  { value: 'Urgent',   label: 'Time-sensitive', sub: 'Prompt review requested', price: 0, colour: '#d97706' },
  { value: 'Express',  label: 'Highest priority', sub: 'Subject to availability', price: 0, colour: '#dc2626' },
];

// ── Status helpers ─────────────────────────────────
const STATUS_STEPS = ['Pending Assignment', 'Assigned', 'Out for Delivery', 'Completed'];
const getStepIdx = (s) => {
  if (s === 'Order Ready' || s === 'Accepted') return 1;
  return STATUS_STEPS.indexOf(s);
};
const getStatusKey = (s) => {
  if (s === 'Pending Assignment') return 'pending';
  if (s === 'Order Ready' || s === 'Assigned' || s === 'Accepted') return 'ready';
  if (s === 'Out for Delivery')   return 'delivering';
  if (s === 'Completed')          return 'completed';
  if (s === 'Rejected')           return 'rejected';
  return 'pending';
};
const STEP_LABELS = ['Submitted', 'Prepared', 'En Route', 'Delivered'];

const hasDeliveryRoute = order => {
  if (!order?.pickupLocation || !order?.dropoffLocation) return false;
  return !order.serviceDetails || requiresDeliveryRoute(order.category, order.serviceDetails);
};

const getETA = (status, hasRoute = true) => {
  if (status === 'Completed') return { label: hasRoute ? 'Delivered' : 'Request completed', cls: 'done' };
  if (status === 'Out for Delivery') return { label: 'Courier en route', cls: 'live' };
  if (status === 'Order Ready' || status === 'Assigned' || status === 'Accepted') {
    return { label: hasRoute ? 'Courier assigned' : 'Coordination started', cls: 'soon' };
  }
  return { label: hasRoute ? 'Awaiting courier assignment' : 'Awaiting request review', cls: '' };
};

// ── Icon svgs ─────────────────────────────────────
const Icon = ({ name, size = 18, className = '' }) => {
  const paths = {
    map:    <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></>,
    star:   <polygon points="12 3 14.8 8.7 21 9.6 16.5 14 17.6 20.2 12 17.3 6.4 20.2 7.5 14 3 9.6 9.2 8.7 12 3"/>,
    plus:   <><path d="M12 5v14M5 12h14"/></>,
    clock:  <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>,
    check:  <><polyline points="20 6 9 17 4 12"/></>,
    search: <><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></>,
    bell:   <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9zm-8 13a2 2 0 0 0 4 0"/></>,
    chat:   <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>,
    user:   <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>,
    down:   <><polyline points="6 9 12 15 18 9"/></>,
    up:     <><polyline points="18 15 12 9 6 15"/></>,
    print:  <><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></>,
    send:   <><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></>,
    file:   <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></>,
    pin:    <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></>,
    target: <><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></>,
    upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></>,
    phone:  <><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></>,
    x:      <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>,
    logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a7.8 7.8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a7.8 7.8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a7.8 7.8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a7.8 7.8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.9z"/></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {paths[name]}
    </svg>
  );
};

// ═══════════════════════════════════════════════════
export default function Dashboard() {
  const { currentUser, userData } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // ── Tab / navigation ──────────────────────────────
  const [activeTab, setActiveTab] = useState(() => (
    new URLSearchParams(location.search).get('tab') === 'tracking' ? 'tracking' : 'book'
  ));

  useEffect(() => {
    const tab = new URLSearchParams(location.search).get('tab');
    setActiveTab(tab === 'tracking' ? 'tracking' : 'book');
  }, [location.search]);

  // ── Orders ────────────────────────────────────────
  const [orders, setOrders]             = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [expandedId, setExpandedId]     = useState(null);
  const [searchTerm, setSearchTerm]     = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  // ── Notifications ─────────────────────────────────
  const [alertHistory, setAlertHistory] = useState([]);
  const [bellOpen, setBellOpen]         = useState(false);
  const [toast, setToast]               = useState(null);
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [experienceSubmitted, setExperienceSubmitted] = useState(false);
  const [experienceLoading, setExperienceLoading] = useState(false);
  const [experienceStatus, setExperienceStatus] = useState('');
  const [experienceHoverRating, setExperienceHoverRating] = useState(0);
  const [experienceForm, setExperienceForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    rating: '',
    experience: '',
    permission: false,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const [savingProfilePicture, setSavingProfilePicture] = useState(false);
  const [profilePictureError, setProfilePictureError] = useState('');
  const profilePictureInputRef = useRef(null);

  // ── Chat ─────────────────────────────────────────
  const [chatOrderId, setChatOrderId] = useState(null);
  const [messages, setMessages]       = useState([]);
  const [newMessage, setNewMessage]   = useState('');
  const chatBodyRef = useRef(null);

  // ── Booking wizard ────────────────────────────────
  const [categoriesList, setCategoriesList] = useState(CATEGORIES);
  const [currentStep, setCurrentStep]   = useState(1);
  const [category, setCategory]         = useState('');
  const [pickup, setPickup]             = useState('');
  const [dropoff, setDropoff]           = useState('');
  const [serviceDetails, setServiceDetails] = useState({});
  const [description, setDescription]   = useState('');
  const [urgency, setUrgency]           = useState('Standard');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const loadLiveServices = async () => {
      try {
        const list = await getServices();
        if (list && list.length > 0) {
          const iconMap = {
            Briefcase: '🏢',
            Truck: '📦',
            Plane: '✈️',
            ShoppingCart: '🛒',
            Home: '🏠',
            FileText: '📋',
            Camera: '🔍',
            Wrench: '🔧',
            Package: '📦',
            Mail: '✉️'
          };
          const mapped = list.map(s => ({
            value: s.title,
            base: Number(s.basePrice) || 50,
            icon: iconMap[s.iconName] || '💼',
            desc: getServiceWorkflow(s.title).description
          }));
          const coreServices = coreServiceCategories
            .filter(service => !mapped.some(existing => existing.value === service.title))
            .map(service => ({
              value: service.title,
              base: 0,
              icon: '📋',
              desc: getServiceWorkflow(service.title).description
            }));
          setCategoriesList(uniqueCategories([...mapped, ...coreServices]));
        }
      } catch (err) {
        console.error("Error loading dynamic services:", err);
      }
    };
    loadLiveServices();
  }, []);

  // ── Helpers ───────────────────────────────────────
  const isDemo = isDemoUser(currentUser);

  const triggerToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    let active = true;
    let imageUrl = '';
    const uid = currentUser?.uid;

    if (!uid) {
      setProfilePictureUrl('');
      return undefined;
    }
    if (activeTab === 'settings') {
      setProfilePictureUrl('');
      return undefined;
    }

    if (isDemo) {
      setProfilePictureUrl(localStorage.getItem(`demo_profile_picture_${uid}`) || '');
      return undefined;
    }

    getUserProfilePicture(uid).then(url => {
      imageUrl = url || '';
      if (active) {
        setProfilePictureUrl(imageUrl);
      } else if (imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }
    }).catch(error => {
      console.error('Unable to load client profile picture:', error);
      if (active) setProfilePictureError(error.message || 'Unable to load your profile photo.');
    });

    return () => {
      active = false;
      if (imageUrl.startsWith('blob:')) URL.revokeObjectURL(imageUrl);
    };
  }, [currentUser?.uid, isDemo, activeTab === 'settings']);

  const handleProfilePictureChange = async event => {
    const file = event.target.files?.[0];
    if (!file || !currentUser?.uid) return;

    setSavingProfilePicture(true);
    setProfilePictureError('');
    try {
      const picture = await createProfilePictureDataUrl(file);
      await saveUserProfilePicture(currentUser.uid, picture);
      if (profilePictureUrl.startsWith('blob:')) URL.revokeObjectURL(profilePictureUrl);
      setProfilePictureUrl(picture);
      triggerToast('Profile photo updated.', 'success');
    } catch (error) {
      console.error('Unable to save client profile picture:', error);
      setProfilePictureError(error.message || 'Unable to save your profile photo.');
    } finally {
      event.target.value = '';
      setSavingProfilePicture(false);
    }
  };

  const openExperienceModal = () => {
    setExperienceSubmitted(false);
    setExperienceStatus('');
    setExperienceForm(current => ({
      ...current,
      name: current.name || currentUser?.displayName || '',
      email: current.email || currentUser?.email || '',
    }));
    setExperienceOpen(true);
  };

  const closeExperienceModal = () => {
    if (!experienceLoading) setExperienceOpen(false);
  };

  const handleExperienceChange = (event) => {
    const { name, value, type, checked } = event.target;
    setExperienceForm(current => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleExperienceSubmit = async (event) => {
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
      rating: Number(experienceForm.rating),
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
        const token = await currentUser.getIdToken();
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
            rating: Number(experienceForm.rating),
            website: '',
          }),
        });
        if (!response.ok) throw new Error('Unable to submit your experience.');
      }
      setExperienceSubmitted(true);
      setExperienceForm({
        name: currentUser?.displayName || '',
        email: currentUser?.email || '',
        phone: '',
        location: '',
        rating: '',
        experience: '',
        permission: false,
      });
      window.dispatchEvent(new Event('rme:testimonials-updated'));
    } catch (error) {
      console.error('Unable to submit testimonial:', error);
      setExperienceStatus(error.message || 'We could not submit your experience. Please try again.');
    } finally {
      setExperienceLoading(false);
    }
  };

  const addAlert = (text) => {
    setAlertHistory(prev => [{ text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), id: Date.now() }, ...prev]);
  };

  // ── Fetch orders ──────────────────────────────────
  const fetchOrders = async () => {
    if (!currentUser) return;
    if (isDemo) {
      const all = await getOrders();
      const mine = all.filter(o => o.userId === currentUser.uid)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setOrders(prev => {
        mine.forEach(o => {
          const old = prev.find(x => x.id === o.id);
          if (old && (old.status !== o.status || old.riderName !== o.riderName)) {
            triggerToast(`Request status: ${o.status}`, 'warning');
            addAlert(`Order ${o.id} → ${o.status}${o.riderName ? ` · Rider: ${o.riderName}` : ''}`);
          }
        });
        return mine;
      });
      setOrdersLoading(false);
      return;
    }
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch(`/api/orders?userId=${encodeURIComponent(currentUser.uid)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch orders');
      const data = await res.json();
      setOrders(prev => {
        data.forEach(o => {
          const old = prev.find(x => x.id === o.id);
          if (old && (old.status !== o.status || old.riderName !== o.riderName)) {
            triggerToast(`Request status updated → ${o.status}`, 'warning');
            addAlert(`Order ${o.id} is now: ${o.status}${o.riderName ? `. Rider: ${o.riderName}` : ''}`);
          }
        });
        return data;
      });
    } catch (e) {
      console.error('fetchOrders error:', e);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const iv = setInterval(fetchOrders, 6000);
    return () => clearInterval(iv);
  }, [currentUser]);

  useEffect(() => {
    if (!experienceOpen) return undefined;
    const handleKeyDown = event => {
      if (event.key === 'Escape') closeExperienceModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [experienceOpen, experienceLoading]);

  // Pre-select service from URL param
  useEffect(() => {
    const p = new URLSearchParams(location.search).get('service');
    if (p) {
      const match = categoriesList.find(c => c.value === p) || CATEGORIES.find(c => c.value === p);
      if (match) { setCategory(match.value); setActiveTab('book'); }
    }
  }, [location.search, categoriesList]);

  // Scroll chat to bottom on new messages
  useEffect(() => {
    if (chatBodyRef.current) chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
  }, [messages]);

  // ── Filtered orders ───────────────────────────────
  const filterOrders = (tab) => {
    let list = orders;
    if (tab === 'tracking') list = list.filter(o => o.status !== 'Completed' && o.status !== 'Rejected');
    if (tab === 'history')  list = list.filter(o => o.status === 'Completed' || o.status === 'Rejected');
    if (filterStatus !== 'all' && tab === 'tracking') {
      const map = { pending: 'Pending Assignment', ready: 'Order Ready', delivering: 'Out for Delivery' };
      if (map[filterStatus]) list = list.filter(o => o.status === map[filterStatus]);
    }
    if (searchTerm.trim()) {
      const t = searchTerm.toLowerCase();
      list = list.filter(o =>
        (o.id || '').toLowerCase().includes(t) ||
        (o.category || '').toLowerCase().includes(t) ||
        (o.pickupLocation || '').toLowerCase().includes(t) ||
        (o.dropoffLocation || '').toLowerCase().includes(t)
      );
    }
    return list;
  };

  // ── Chat ─────────────────────────────────────────
  const openChat = async (orderId) => {
    if (chatOrderId === orderId) { setChatOrderId(null); return; }
    setChatOrderId(orderId);
    try {
      const msgs = await getMessages(orderId);
      setMessages(msgs);
    } catch (error) {
      console.error('Unable to load order chat:', error);
      setChatOrderId(null);
      triggerToast('Unable to load this conversation.', 'danger');
    }
  };
  const handleSend = async () => {
    if (!newMessage.trim() || !chatOrderId) return;
    try {
      await sendMessage(chatOrderId, newMessage, currentUser?.displayName || 'Client', 'client');
      setNewMessage('');
      const msgs = await getMessages(chatOrderId);
      setMessages(msgs);
    } catch (error) {
      console.error('Unable to send order chat message:', error);
      triggerToast('Unable to send your message. Please try again.', 'danger');
    }
  };

  // ── Mark Delivered ────────────────────────────────
  const handleMarkDelivered = async (orderId) => {
    setActionLoading(true);
    try {
      if (isDemo) {
        const all = JSON.parse(localStorage.getItem('demo_orders') || '[]');
        localStorage.setItem('demo_orders', JSON.stringify(all.map(o => o.id === orderId ? { ...o, status: 'Completed' } : o)));
      } else {
        const token = await currentUser.getIdToken();
        const response = await fetch(`/api/orders/${orderId}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'Completed' }),
        });
        if (!response.ok) throw new Error('Failed to confirm delivery');
      }
      triggerToast('Delivery confirmed. Thank you!', 'success');
      fetchOrders();
    } catch (e) {
      triggerToast('Failed to confirm delivery. Try again.', 'danger');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Booking ───────────────────────────────────────
  const handleNextStep = () => {
    if (currentStep === 1 && !category) { triggerToast('Please select a service.', 'warning'); return; }
    if (currentStep === 2) {
      const error = validateServiceRequest(category, serviceDetails, pickup, dropoff);
      if (error) { triggerToast(error, 'warning'); return; }
    }
    if (currentStep === 3 && !description.trim()) { triggerToast('Please describe the support you need.', 'warning'); return; }
    if (currentStep < 4) setCurrentStep(s => s + 1);
  };
  const handlePrevStep = () => { if (currentStep > 1) setCurrentStep(s => s - 1); };

  const handleBookErrand = async (e) => {
    e.preventDefault();
    setBookingLoading(true);
    const data = {
      category,
      pickupLocation: requiresDeliveryRoute(category, serviceDetails) ? pickup.trim() : '',
      dropoffLocation: requiresDeliveryRoute(category, serviceDetails) ? dropoff.trim() : '',
      serviceDetails,
      description, urgency,
      clientName:  currentUser.displayName || 'Customer',
      clientEmail: currentUser.email,
      userId:      currentUser.uid,
      status:      'Pending Assignment',
      createdAt:   new Date().toISOString(),
    };
    try {
      let newOrderId;
      if (isDemo) {
        const all = JSON.parse(localStorage.getItem('demo_orders') || '[]');
        newOrderId = `ORD-${Date.now()}`;
        all.push({ id: newOrderId, ...data });
        localStorage.setItem('demo_orders', JSON.stringify(all));
      } else {
        const token = await currentUser.getIdToken();
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error('Failed to create order');
        const saved = await res.json();
        newOrderId  = saved.id;
      }
      triggerToast(`Order ${newOrderId} booked! 🎉`, 'success');
      addAlert(`Request ${newOrderId} submitted. Status updates will appear here.`);
      setCategory(''); setPickup(''); setDropoff(''); setServiceDetails({}); setDescription(''); setUrgency('Standard'); setCurrentStep(1);
      setActiveTab('tracking');
      fetchOrders();
    } catch (err) {
      console.error(err);
      triggerToast('Booking failed. Please try again.', 'danger');
    } finally {
      setBookingLoading(false);
    }
  };

  // ── Stats ─────────────────────────────────────────
  const activeOrders   = orders.filter(o => o.status !== 'Completed' && o.status !== 'Rejected');
  const activeDeliveryOrders = activeOrders.filter(hasDeliveryRoute);
  const activeCount    = activeOrders.length;
  const completedCount = orders.filter(o => o.status === 'Completed').length;

  // ─────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────
  return (
    <div className="dash-root">
      {/* ── Toast ── */}
      {toast && (
        <div className={`dash-toast ${toast.type}`}>
          <span>{toast.message}</span>
        </div>
      )}

      <div className={`dash-grid ${sidebarCollapsed ? 'is-sidebar-collapsed' : ''}`}>
        <MobileSidebarControls
          open={mobileMenuOpen}
          onToggle={() => setMobileMenuOpen(open => !open)}
          onClose={closeMobileMenu}
          sidebarId="client-dashboard-sidebar"
        />
        {/* ════ SIDEBAR ════ */}
        <aside id="client-dashboard-sidebar" className={`dash-sidebar mobile-portal-sidebar ${mobileMenuOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'portal-sidebar-collapsed' : ''}`}>
          <SidebarCollapseButton
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(value => !value)}
            sidebarId="client-dashboard-sidebar"
          />
          <div className="dash-sidebar-brand">
            <PortalLogo />
          </div>

          {/* User card */}
          <div className="dash-user-card">
            <div className="dash-user-profile">
              <div className="dash-user-avatar">
                {profilePictureUrl
                  ? <img src={profilePictureUrl} alt="Your profile" />
                  : <UserRound size={22} aria-hidden="true" />}
              </div>
              <input
                ref={profilePictureInputRef}
                className="dash-profile-picture-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleProfilePictureChange}
                disabled={savingProfilePicture}
                aria-label="Choose profile photo"
                hidden
              />
              <button
                type="button"
                className="dash-profile-edit"
                onClick={() => profilePictureInputRef.current?.click()}
                disabled={savingProfilePicture}
              >
                <Camera size={13} aria-hidden="true" />
                {savingProfilePicture ? 'Saving…' : 'Edit'}
              </button>
              {profilePictureError && <span className="dash-profile-picture-error" role="alert">{profilePictureError}</span>}
            </div>
            <div className="dash-user-details">
              <div className="dash-user-name">{userData?.name || currentUser?.displayName || 'Client'}</div>
            </div>
          </div>

          <div className="dash-sidebar-label">Navigation</div>

          <button type="button" className={`dash-nav-item ${activeTab === 'book' ? 'active' : ''}`} aria-label="Request a service" title="Request a service" aria-current={activeTab === 'book' ? 'page' : undefined} onClick={() => { setActiveTab('book'); closeMobileMenu(); }}>
            <RoleNavIcon name="Plus" size={18} />
            <span>Request a Service</span>
          </button>

          <button type="button" className={`dash-nav-item ${activeTab === 'tracking' ? 'active' : ''}`} aria-label="Active requests" title="Active requests" aria-current={activeTab === 'tracking' ? 'page' : undefined} onClick={() => { setActiveTab('tracking'); closeMobileMenu(); }}>
            <RoleNavIcon name="Map" size={18} />
            <span>Active Requests</span>
            {activeCount > 0 && <span className="nav-badge">{activeCount}</span>}
          </button>

          <button type="button" className={`dash-nav-item ${activeTab === 'map' ? 'active' : ''}`} aria-label="Delivery map" title="Delivery map" aria-current={activeTab === 'map' ? 'page' : undefined} onClick={() => { setActiveTab('map'); closeMobileMenu(); }}>
            <RoleNavIcon name="MapPin" size={18} />
            <span>Delivery Map</span>
            {activeDeliveryOrders.length > 0 && <span className="nav-badge">{activeDeliveryOrders.length}</span>}
          </button>

          <button type="button" className={`dash-nav-item ${activeTab === 'history' ? 'active' : ''}`} aria-label="Order history" title="Order history" aria-current={activeTab === 'history' ? 'page' : undefined} onClick={() => { setActiveTab('history'); closeMobileMenu(); }}>
            <RoleNavIcon name="Clock3" size={18} />
            <span>Order History</span>
            {completedCount > 0 && <span className="nav-badge" style={{ background: '#10b981' }}>{completedCount}</span>}
          </button>

          <button type="button" className="dash-nav-item" aria-label="Share your experience" title="Share your experience" onClick={() => { openExperienceModal(); closeMobileMenu(); }}>
            <RoleNavIcon name="Star" size={18} />
            <span>Share Your Experience</span>
          </button>

          <button type="button" className={`dash-nav-item ${activeTab === 'settings' ? 'active' : ''}`} aria-label="Settings" title="Settings" aria-current={activeTab === 'settings' ? 'page' : undefined} onClick={() => { setActiveTab('settings'); closeMobileMenu(); }}>
            <RoleNavIcon name="Settings" size={18} />
            <span>Settings</span>
          </button>

          <div className="dash-sidebar-label" style={{ marginTop: '0.5rem' }}>Alerts</div>

          {/* Bell */}
          <div className="dash-bell-wrap">
            <button
              type="button"
              className={`dash-nav-item ${bellOpen ? 'active' : ''}`}
              aria-label="Notifications"
              title="Notifications"
              aria-expanded={bellOpen}
              onClick={() => { setBellOpen(o => !o); closeMobileMenu(); }}
            >
              <div style={{ position: 'relative' }}>
                <RoleNavIcon name="Bell" size={18} />
                {alertHistory.length > 0 && (
                  <div style={{ position:'absolute', top:'-3px', right:'-3px', width:'9px', height:'9px', background:'#f59e0b', borderRadius:'50%', border:'2px solid var(--bg-card)' }} />
                )}
              </div>
              <span>Notifications</span>
              {alertHistory.length > 0 && <span className="nav-badge" style={{ background: '#f59e0b' }}>{alertHistory.length}</span>}
            </button>

            {bellOpen && (
              <div className="dash-bell-dropdown">
                <div style={{ padding:'0.875rem 1rem', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontWeight:700, fontSize:'0.85rem' }}>Notifications</span>
                  <button
                    onClick={() => { setAlertHistory([]); setBellOpen(false); }}
                    style={{ background:'none', border:'none', color:'var(--primary)', fontSize:'0.75rem', fontWeight:700, cursor:'pointer' }}
                  >Clear all</button>
                </div>
                <div style={{ maxHeight:'280px', overflowY:'auto' }}>
                  {alertHistory.length === 0 ? (
                    <div style={{ padding:'2rem', textAlign:'center', color:'var(--text-muted)', fontSize:'0.8rem' }}>No alerts yet</div>
                  ) : alertHistory.map(a => (
                    <div key={a.id} style={{ padding:'0.75rem 1rem', borderBottom:'1px solid var(--border)', display:'flex', gap:'0.6rem' }}>
                      <div style={{ width:'7px', height:'7px', background:'#f59e0b', borderRadius:'50%', marginTop:'0.45rem', flexShrink:0 }} />
                      <div>
                        <div style={{ fontSize:'0.8rem', fontWeight:500, color:'var(--text-main)' }}>{a.text}</div>
                        <div style={{ fontSize:'0.68rem', color:'var(--text-muted)', marginTop:'0.15rem' }}>{a.time}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="dash-nav-item dash-logout-item"
            aria-label="Log out"
            title="Log out"
            onClick={() => navigate('/logout')}
          >
            <RoleNavIcon name="LogOut" size={18} />
            <span>Log out</span>
          </button>
        </aside>

        {/* ════ MAIN ════ */}
        <main className="dash-main">

          {/* Page header */}
          <div className="dash-page-header">
            <h1 className="dash-page-title">
              {activeTab === 'tracking' && 'Active requests'}
              {activeTab === 'map' && 'Delivery Map'}
              {activeTab === 'book'     && 'Request a Service'}
              {activeTab === 'history'  && 'Request history'}
              {activeTab === 'settings' && 'Account settings'}
            </h1>
            <p className="dash-page-sub">
              {activeTab === 'tracking' && 'Follow requests as they are reviewed, coordinated and completed.'}
              {activeTab === 'map' && 'Track active transport requests and courier location updates.'}
              {activeTab === 'book'     && 'Tell us what you need; pickup and drop-off are only requested when transport is involved.'}
              {activeTab === 'history'  && 'Review your previously completed service requests.'}
              {activeTab === 'settings' && 'Manage your profile information, photo, and account security.'}
            </p>
          </div>

          {activeTab === 'settings' && <AccountSettings variant="client" />}

          {activeTab !== 'settings' && <div className="dash-stats-row">
            <div className="dash-stat-card">
              <div className="dash-stat-icon" style={{ background:'rgba(0,82,255,0.1)' }}>
                <Icon name="map" size={20} style={{ color:'var(--primary)' }} />
              </div>
              <div>
                <div className="dash-stat-num">{activeCount}</div>
                <div className="dash-stat-lbl">Active</div>
              </div>
            </div>
            <div className="dash-stat-card">
              <div className="dash-stat-icon" style={{ background:'rgba(16,185,129,0.1)' }}>
                <Icon name="check" size={20} style={{ color:'#10b981' }} />
              </div>
              <div>
                <div className="dash-stat-num">{completedCount}</div>
                <div className="dash-stat-lbl">Completed</div>
              </div>
            </div>
            <div className="dash-stat-card">
              <div className="dash-stat-icon" style={{ background:'rgba(245,158,11,0.1)' }}>
                <Icon name="file" size={20} />
              </div>
              <div>
                <div className="dash-stat-num">{orders.length}</div>
                <div className="dash-stat-lbl">Total requests</div>
              </div>
            </div>
          </div>}

          {activeTab === 'map' && (
            <div className="dash-tracking-map-list">
              {ordersLoading ? (
                <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--text-muted)' }}>
                  <p>Loading active delivery routes…</p>
                </div>
              ) : activeDeliveryOrders.length === 0 ? (
                <div className="empty-state">
                  <Icon name="map" size={32} />
                  <h3>No active delivery routes</h3>
                  <p>Map tracking is used for requests that include collection or transport.</p>
                  <button className="order-btn primary" style={{ margin: '0 auto' }} onClick={() => setActiveTab('tracking')}>
                    View Active Requests
                  </button>
                </div>
              ) : (
                activeDeliveryOrders.map(order => (
                  <article key={order.id} className="order-card status-delivering dash-tracking-map-card">
                    <div className="order-card-top">
                      <div>
                        <span className="order-id-badge">#{String(order.id).slice(-8).toUpperCase()}</span>
                        <div className="dash-tracking-map-category">{order.category}</div>
                        <p>{order.pickupLocation} <span aria-hidden="true">→</span> {order.dropoffLocation}</p>
                      </div>
                      <span className={`status-pill ${getStatusKey(order.status)}`}>
                        <span className="status-pill-dot" />
                        {order.status}
                      </span>
                    </div>
                    <DeliveryMap order={order} />
                  </article>
                ))
              )}
            </div>
          )}

          {/* ─────────── TAB: TRACKING ─────────── */}
          {activeTab === 'tracking' && (
            <div>
              {/* Filter bar */}
              <div className="dash-filter-bar">
                <div className="dash-search-wrap">
                  <Icon name="search" size={16} />
                  <input
                    id="errand-search"
                    className="dash-search-input"
                    type="text"
                    placeholder="Search by ID, category, or location…"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="dash-filter-chips">
                  {[['all','All'],['pending','Pending'],['ready','Ready'],['delivering','En Route']].map(([v, l]) => (
                    <button key={v} className={`filter-chip ${filterStatus === v ? 'active' : ''}`} onClick={() => setFilterStatus(v)}>{l}</button>
                  ))}
                </div>
              </div>

              {/* Orders list */}
              {ordersLoading ? (
                <div style={{ textAlign:'center', padding:'4rem 2rem', color:'var(--text-muted)' }}>
                  <div style={{ width:36, height:36, border:'3px solid var(--border)', borderTopColor:'var(--primary)', borderRadius:'50%', animation:'spin 1s linear infinite', margin:'0 auto 1rem' }} />
                  <p>Loading requests…</p>
                </div>
              ) : filterOrders('tracking').length === 0 ? (
                <div className="empty-state">
                  <Icon name="file" size={32} />
                  <h3>No Active Requests</h3>
                  <p>{searchTerm || filterStatus !== 'all' ? 'No results match your filters.' : 'Request your first service to get started.'}</p>
                  <button
                    className="order-btn primary"
                    style={{ margin:'0 auto' }}
                    onClick={() => setActiveTab('book')}
                  >
                    <Icon name="plus" size={15} /> Request a Service
                  </button>
                </div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:'1.25rem' }}>
                  {filterOrders('tracking').map(order => {
                    const statusKey = getStatusKey(order.status);
                    const hasRoute  = hasDeliveryRoute(order);
                    const stepIdx   = !hasRoute && order.status === 'Assigned' ? 2 : getStepIdx(order.status);
                    const eta       = getETA(order.status, hasRoute);
                    const isExp     = expandedId === order.id;
                    const urgOpt    = URGENCY_OPTIONS.find(u => u.value === order.urgency);
                    const serviceWorkflow = getServiceWorkflow(order.category);
                    const progressLabels = hasRoute ? STEP_LABELS : ['Submitted', 'Reviewed', 'Coordinating', 'Completed'];

                    return (
                      <div key={order.id} className={`order-card status-${statusKey}`} id={`card-${order.id}`}>
                        {/* Top row */}
                        <div className="order-card-top">
                          <div>
                            <div className="order-id-row" style={{ marginBottom:'0.5rem' }}>
                              <span className="order-id-badge">#{String(order.id).slice(-8).toUpperCase()}</span>
                              <span className={`status-pill ${statusKey}`}>
                                <span className="status-pill-dot" />
                                {order.status}
                              </span>
                              <span className={`urgency-pill ${urgOpt?.value?.toLowerCase() || 'standard'}`}>
                                {order.urgency}
                              </span>
                            </div>
                            <div style={{ fontSize:'0.9rem', fontWeight:700, color:'var(--text-main)' }}>{order.category}</div>
                            {order.description && (
                              <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginTop:'0.25rem', maxWidth:'480px' }}>
                                {order.description.slice(0, 90)}{order.description.length > 90 ? '…' : ''}
                              </div>
                            )}
                          </div>
                          <div className={`eta-badge ${eta.cls}`} title="Current request stage">
                            {eta.label}
                          </div>
                        </div>

                        {!hasRoute && order.serviceDetails && (
                          <div style={{ margin:'0.875rem 0', padding:'0.875rem 1rem', background:'var(--bg-light)', borderRadius:'10px' }}>
                            <strong style={{ display:'block', marginBottom:'0.4rem', fontSize:'0.8rem' }}>{serviceWorkflow.title}</strong>
                            {serviceWorkflow.fields.filter(field => order.serviceDetails[field.name]).map(field => (
                              <div key={field.name} style={{ fontSize:'0.8rem', color:'var(--text-muted)' }}>
                                <strong>{field.label}:</strong> {order.serviceDetails[field.name]}
                              </div>
                            ))}
                            {order.serviceDetails.serviceLocation && (
                              <div style={{ fontSize:'0.8rem', color:'var(--text-muted)' }}>
                                <strong>{serviceWorkflow.locationLabel || 'Service location'}:</strong> {order.serviceDetails.serviceLocation}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Delivery route */}
                        {hasRoute && <div style={{ display:'flex', gap:'1rem', flexWrap:'wrap', margin:'0.875rem 0', padding:'0.875rem 1rem', background:'var(--bg-light)', borderRadius:'10px' }}>
                          <div style={{ display:'flex', alignItems:'center', gap:'0.4rem', fontSize:'0.82rem', flex:1, minWidth:'160px' }}>
                            <Icon name="pin" size={16} />
                            <div>
                              <div style={{ fontSize:'0.65rem', color:'var(--text-muted)', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em' }}>Pickup</div>
                              <div style={{ fontWeight:600, color:'var(--text-main)' }}>{order.pickupLocation}</div>
                            </div>
                          </div>
                          <div style={{ display:'flex', alignItems:'center', color:'var(--text-muted)', fontSize:'0.85rem' }}>→</div>
                          <div style={{ display:'flex', alignItems:'center', gap:'0.4rem', fontSize:'0.82rem', flex:1, minWidth:'160px' }}>
                            <Icon name="target" size={16} />
                            <div>
                              <div style={{ fontSize:'0.65rem', color:'var(--text-muted)', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em' }}>Dropoff</div>
                              <div style={{ fontWeight:600, color:'var(--text-main)' }}>{order.dropoffLocation}</div>
                            </div>
                          </div>
                        </div>}

                        {/* Progress timeline */}
                        {order.status !== 'Rejected' && <div className="track-timeline">
                          {STATUS_STEPS.map((step, i) => {
                            const isDone   = stepIdx > i;
                            const isActive = stepIdx === i;
                            const isLast   = i === STATUS_STEPS.length - 1;
                            return (
                              <React.Fragment key={step}>
                                <div className={`track-step ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}>
                                  <div className="track-step-dot">
                                    {isDone ? <Icon name="check" size={13} /> : <span style={{ fontSize:'0.7rem' }}>{i + 1}</span>}
                                  </div>
                                  <div className="track-step-lbl">{progressLabels[i]}</div>
                                </div>
                                {!isLast && (
                                  <div className={`track-connector ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`} />
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>}

                        {/* Rider panel */}
                        {isExp && hasRoute && (
                          <div className="rider-panel">
                            <div className="rider-panel-head">
                              <Icon name="user" size={15} /> Assigned Courier
                            </div>
                            {order.riderName ? (
                              <div className="rider-info-row">
                                <div className="rider-avatar">{order.riderName.charAt(0).toUpperCase()}</div>
                                <div style={{ flex: 1 }}>
                                  <div className="rider-name">{order.riderName}</div>
                                  {order.riderVehicleType && (
                                    <div className="rider-vehicle-chip">
                                      {[order.riderColor, order.riderVehicleType, order.riderPlate].filter(Boolean).join(' · ')}
                                    </div>
                                  )}
                                  {order.createdAt && (
                                    <div className="rider-meta">
                                      Request placed {new Date(order.createdAt).toLocaleDateString(undefined, { day:'numeric', month:'short', year:'numeric' })}
                                    </div>
                                  )}
                                </div>
                                {order.riderPhone && (
                                  <a href={`tel:${order.riderPhone}`} className="rider-phone-btn">
                                    <Icon name="phone" size={13} /> Call
                                  </a>
                                )}
                              </div>
                            ) : (
                              <div className="no-rider-msg">
                                <div className="no-rider-spinner" />
                                Allocating a rider to your errand…
                              </div>
                            )}
                          </div>
                        )}
                        {isExp && !hasRoute && (
                          <div className="rider-panel">
                            <div className="rider-panel-head"><Icon name="file" size={15} /> Service handling</div>
                            <p style={{ margin: 0, color:'var(--text-muted)', fontSize:'0.85rem' }}>
                              {serviceWorkflow.description} RME will confirm the scope, quotation and next steps with you.
                            </p>
                          </div>
                        )}

                        {/* Chat */}
                        {chatOrderId === order.id && (
                          <div className="chat-panel">
                            <div className="chat-head">
                              <Icon name="chat" size={14} /> Support Chat — #{String(order.id).slice(-6).toUpperCase()}
                            </div>
                            <div className="chat-body" ref={chatBodyRef}>
                              {messages.length === 0 && (
                                <p style={{ color:'var(--text-muted)', fontSize:'0.78rem', textAlign:'center', margin:'auto' }}>Send a message to your rider or support team…</p>
                              )}
                              {messages.map(m => (
                                <div key={m.id} className={`chat-msg ${m.senderType === 'client' ? 'client' : 'rider'}`}>
                                  <div className="chat-msg-name">{m.senderName}</div>
                                  {m.text}
                                </div>
                              ))}
                            </div>
                            <div className="chat-footer">
                              <input
                                className="chat-input"
                                placeholder="Type a message…"
                                value={newMessage}
                                onChange={e => setNewMessage(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSend()}
                              />
                              <button className="chat-send-btn" onClick={handleSend}>
                                <Icon name="send" size={14} /> Send
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Actions */}
                        <div className="order-actions">
                          <button className="order-btn" onClick={() => setExpandedId(isExp ? null : order.id)}>
                            <Icon name={isExp ? 'up' : 'down'} size={14} />
                            {isExp ? 'Hide Details' : hasRoute ? 'Rider Details' : 'Service Details'}
                          </button>
                          <button className="order-btn" onClick={() => openChat(order.id)}>
                            <Icon name="chat" size={14} />
                            {chatOrderId === order.id ? 'Close Chat' : 'Chat'}
                          </button>
                          {order.status === 'Out for Delivery' && (
                            <button className="order-btn success" onClick={() => handleMarkDelivered(order.id)} disabled={actionLoading}>
                              <Icon name="check" size={14} />
                              Confirm Delivery
                            </button>
                          )}
                        </div>
                        {hasRoute && <DeliveryMap order={order} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ─────────── TAB: BOOK ─────────── */}
          {activeTab === 'book' && (
            <div className="wizard-grid">
              {/* Wizard form card */}
              <div className="wizard-card">
                <div className="wizard-progress-row">
                  <div className="stepper-container">
                    {[1,2,3,4].map((s, i) => (
                      <React.Fragment key={s}>
                        <div
                          className={`step-node ${currentStep === s ? 'active' : ''} ${currentStep > s ? 'completed' : ''}`}
                          onClick={() => currentStep > s && setCurrentStep(s)}
                          style={{ cursor: currentStep > s ? 'pointer' : 'default' }}
                        >
                          <div className="step-num">
                            {currentStep > s ? <Icon name="check" size={14} /> : s}
                          </div>
                          <span className="step-label">{['Category','Route','Details','Confirm'][i]}</span>
                        </div>
                        {i < 3 && <div className={`step-connector ${currentStep > s ? 'done' : ''}`} />}
                      </React.Fragment>
                    ))}
                  </div>

                  <p className="service-request-quote-note">
                    Each assignment is scoped and quoted individually. We confirm availability, service fees and any third-party costs before proceeding.
                  </p>
                </div>

                <form onSubmit={handleBookErrand} id="errand-wizard-form">

                  {/* Step 1: Category */}
                  <div className={`wizard-panel ${currentStep === 1 ? 'active' : ''}`}>
                    <h2 style={{ fontSize:'1.15rem', fontWeight:800, marginBottom:'0.35rem' }}>What service do you need?</h2>
                    <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', marginBottom:'1.25rem' }}>Choose the type of assistance or coordination you need.</p>
                    <div className="cat-grid">
                      {categoriesList.map(cat => (
                        <div
                          key={cat.value}
                          className={`cat-card ${category === cat.value ? 'selected' : ''}`}
                          onClick={() => {
                            if (category !== cat.value) {
                              setCategory(cat.value);
                              setServiceDetails({});
                              setPickup('');
                              setDropoff('');
                            }
                          }}
                          id={`cat-${cat.value.replace(/\W/g,'-')}`}
                        >
                          <div className="cat-icon">{cat.icon}</div>
                          <div className="cat-name">{cat.value}</div>
                          <div className="cat-desc">{cat.desc}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Step 2: Service-specific request details */}
                  <div className={`wizard-panel ${currentStep === 2 ? 'active' : ''}`}>
                    <h2 style={{ fontSize:'1.15rem', fontWeight:800, marginBottom:'1rem' }}>Request details</h2>
                    <ServiceRequestFields
                      category={category}
                      details={serviceDetails}
                      onDetailsChange={setServiceDetails}
                      pickup={pickup}
                      onPickupChange={setPickup}
                      dropoff={dropoff}
                      onDropoffChange={setDropoff}
                    />
                  </div>

                  {/* Step 3: Timing & Details */}
                  <div className={`wizard-panel ${currentStep === 3 ? 'active' : ''}`}>
                    <h2 style={{ fontSize:'1.15rem', fontWeight:800, marginBottom:'0.35rem' }}>Timing & Instructions</h2>
                    <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', marginBottom:'1.25rem' }}>Tell us your preferred timing and any additional instructions.</p>

                    <div className="urgency-grid" style={{ marginBottom:'1.5rem' }}>
                      {URGENCY_OPTIONS.map(opt => (
                        <div
                          key={opt.value}
                          className={`urgency-option ${urgency === opt.value ? 'selected' : ''}`}
                          onClick={() => setUrgency(opt.value)}
                          id={`urgency-${opt.value}`}
                        >
                          <div>
                            <div className="urgency-option-name">{opt.label}</div>
                            <div className="urgency-option-desc">{opt.sub}</div>
                          </div>
                          <span className="urgency-option-price" style={{ color: opt.colour }}>
                            Timing preference
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="errand-desc">Additional instructions *</label>
                      <textarea
                        id="errand-desc"
                        className="route-input"
                        rows={4}
                        style={{ resize:'vertical', paddingLeft:'1rem' }}
                        placeholder="Share useful context, access arrangements, approvals or other instructions."
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        maxLength={500}
                      />
                      <div style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:'0.35rem', textAlign:'right' }}>{description.length}/500</div>
                    </div>
                    <p className="service-request-quote-note">Requested timing is subject to review and availability. RME will confirm the scope, quotation and any third-party costs before proceeding.</p>
                  </div>

                  {/* Step 4: Confirm */}
                  <div className={`wizard-panel ${currentStep === 4 ? 'active' : ''}`}>
                    <h2 style={{ fontSize:'1.15rem', fontWeight:800, marginBottom:'0.35rem' }}>Review & Confirm</h2>
                    <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', marginBottom:'1.25rem' }}>Check the request details before submitting.</p>

                    {/* Review summary */}
                    <div style={{ background:'var(--bg-light)', borderRadius:'12px', padding:'1.1rem 1.25rem', border:'1px solid var(--border)' }}>
                      <div style={{ fontWeight:700, fontSize:'0.85rem', marginBottom:'0.875rem', color:'var(--text-main)' }}>📋 Service Request Summary</div>
                      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.75rem', fontSize:'0.82rem' }}>
                        {[
                          ['Service', category],
                          ['Timing preference', urgency],
                          ...(requiresDeliveryRoute(category, serviceDetails) ? [['Pickup', pickup], ['Destination', dropoff]] : []),
                          ...(serviceDetails.serviceLocation ? [[getServiceWorkflow(category).locationLabel || 'Service location', serviceDetails.serviceLocation]] : []),
                        ].map(([k,v]) => (
                          <div key={k}>
                            <div style={{ color:'var(--text-muted)', fontSize:'0.68rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:'0.15rem' }}>{k}</div>
                            <div style={{ fontWeight:600, color:'var(--text-main)' }}>{v || '—'}</div>
                          </div>
                        ))}
                      </div>
                      {Object.entries(serviceDetails).filter(([key, value]) => value && key !== 'requiresTransport' && key !== 'serviceLocation').map(([key, value]) => (
                        <div key={key} style={{ marginTop:'0.55rem', fontSize:'0.82rem' }}>
                          <span style={{ color:'var(--text-muted)', fontWeight:700 }}>
                            {getServiceWorkflow(category).fields.find(field => field.name === key)?.label || key}:
                          </span>{' '}
                          <span style={{ color:'var(--text-main)' }}>{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Wizard nav buttons */}
                  <div className="wizard-actions">
                    {currentStep > 1 && (
                      <button type="button" className="order-btn" onClick={handlePrevStep}>
                        ← Back
                      </button>
                    )}
                    <div style={{ marginLeft:'auto' }}>
                      {currentStep < 4 ? (
                        <button type="button" className="order-btn primary" onClick={handleNextStep}>
                          Continue →
                        </button>
                      ) : (
                        <button type="submit" className="order-btn primary" disabled={bookingLoading} id="confirm-book-btn"
                          style={{ opacity: bookingLoading ? 0.7 : 1 }}>
                          {bookingLoading ? '⏳ Submitting…' : '✓ Submit Request'}
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>

            </div>
          )}

          {/* ─────────── TAB: HISTORY ─────────── */}
          {activeTab === 'history' && (
            <div>
              <div className="dash-filter-bar">
                <div className="dash-search-wrap">
                  <Icon name="search" size={16} />
                  <input
                    id="history-search"
                    className="dash-search-input"
                    type="text"
                    placeholder="Search request history…"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>

              {filterOrders('history').length === 0 ? (
                <div className="empty-state">
                  <Icon name="file" size={30} />
                  <h3>No request history</h3>
                  <p>{searchTerm ? 'No results for that search.' : 'Completed and closed requests will appear here.'}</p>
                </div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:'1.25rem' }}>
                  {filterOrders('history').map(order => {
                    return (
                      <div key={order.id} className="history-card">
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'0.875rem', flexWrap:'wrap', gap:'0.5rem' }}>
                          <div style={{ display:'flex', alignItems:'center', gap:'0.6rem' }}>
                            <span className="order-id-badge">#{String(order.id).slice(-8).toUpperCase()}</span>
                            <span className={`status-pill ${getStatusKey(order.status)}`}>
                              <span className="status-pill-dot" />{order.status}
                            </span>
                          </div>
                          <span style={{ fontSize:'0.78rem', color:'var(--text-muted)' }}>
                            {new Date(order.createdAt).toLocaleDateString(undefined, { day:'numeric', month:'short', year:'numeric' })}
                            {' · '}
                            {new Date(order.createdAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                          </span>
                        </div>

                        <div style={{ fontWeight:700, color:'var(--text-main)', marginBottom:'0.1rem' }}>{order.category}</div>
                        <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginBottom:'0.875rem' }}>
                          {order.description?.slice(0,90)}{order.description?.length > 90 ? '…' : ''}
                        </div>

                        <div className="history-meta-grid">
                          {hasDeliveryRoute(order) ? (
                            <>
                              <div className="history-meta-item">
                                <span className="history-meta-label">Pickup</span>
                                <span className="history-meta-value">{order.pickupLocation}</span>
                              </div>
                              <div className="history-meta-item">
                                <span className="history-meta-label">Destination</span>
                                <span className="history-meta-value">{order.dropoffLocation}</span>
                              </div>
                            </>
                          ) : (
                            <div className="history-meta-item">
                              <span className="history-meta-label">{getServiceWorkflow(order.category).locationLabel || 'Service location'}</span>
                              <span className="history-meta-value">{order.serviceDetails?.serviceLocation || 'Coordinated service'}</span>
                            </div>
                          )}
                          <div className="history-meta-item">
                            <span className="history-meta-label">Courier</span>
                            <span className="history-meta-value">{order.riderName || '—'}</span>
                          </div>
                          <div className="history-meta-item">
                            <span className="history-meta-label">Priority</span>
                            <span className="history-meta-value">{order.urgency || 'Standard'}</span>
                          </div>
                        </div>

                        <div className="order-actions">
                          {order.status === 'Completed' && (
                            <button
                              className="order-btn primary"
                              onClick={() => {
                                setCategory(order.category);
                                setPickup(order.pickupLocation || '');
                                setDropoff(order.dropoffLocation || '');
                                setServiceDetails(order.serviceDetails || {});
                                setDescription('');
                                setCurrentStep(2);
                                setActiveTab('book');
                              }}
                            >
                              <Icon name="plus" size={14} /> Request this service again
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </main>
      </div>

      {experienceOpen && (
        <div
          className="dash-experience-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeExperienceModal();
          }}
        >
          <section
            className="dash-experience-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="experience-modal-title"
          >
            {experienceSubmitted ? (
              <div className="dash-experience-success">
                <div className="dash-experience-success-icon" aria-hidden="true">✓</div>
                <h2 id="experience-modal-title">Experience submitted</h2>
                <p>Thank you for sharing your experience with Run My Errand.</p>
                <button type="button" className="btn btn-primary" onClick={closeExperienceModal} autoFocus>
                  Done
                </button>
              </div>
            ) : (
              <>
                <header className="dash-experience-header">
                  <div>
                    <span>Client feedback</span>
                    <h2 id="experience-modal-title">Share your experience</h2>
                  </div>
                  <button type="button" className="dash-experience-close" onClick={closeExperienceModal} aria-label="Close">×</button>
                </header>

                <form className="dash-experience-form" onSubmit={handleExperienceSubmit}>
                  <div className="dash-experience-fields">
                    <label>
                      <span>Name</span>
                      <input name="name" value={experienceForm.name} onChange={handleExperienceChange} required maxLength={255} />
                    </label>
                    <label>
                      <span>Location</span>
                      <input name="location" value={experienceForm.location} onChange={handleExperienceChange} required maxLength={255} />
                    </label>
                    <label>
                      <span>Email address</span>
                      <input name="email" type="email" value={experienceForm.email} onChange={handleExperienceChange} required maxLength={255} />
                    </label>
                    <label>
                      <span>Telephone or WhatsApp</span>
                      <input name="phone" type="tel" value={experienceForm.phone} onChange={handleExperienceChange} required maxLength={100} />
                    </label>
                  </div>

                  <fieldset className="dash-experience-rating">
                    <legend>Your rating</legend>
                    <div onMouseLeave={() => setExperienceHoverRating(0)}>
                      {[1, 2, 3, 4, 5].map(rating => (
                        <label key={rating} title={`${rating} ${rating === 1 ? 'star' : 'stars'}`}>
                          <input
                            type="radio"
                            name="rating"
                            value={rating}
                            checked={Number(experienceForm.rating) === rating}
                            onChange={handleExperienceChange}
                            onMouseEnter={() => setExperienceHoverRating(rating)}
                            required
                          />
                          <span className={Math.max(experienceHoverRating, Number(experienceForm.rating)) >= rating ? 'filled' : ''}>★</span>
                        </label>
                      ))}
                      <small>{experienceForm.rating ? `${experienceForm.rating} out of 5` : 'Select a rating'}</small>
                    </div>
                  </fieldset>

                  <label className="dash-experience-message">
                    <span>Your experience</span>
                    <textarea name="experience" value={experienceForm.experience} onChange={handleExperienceChange} rows={5} required maxLength={5000} />
                  </label>

                  <label className="dash-experience-permission">
                    <input name="permission" type="checkbox" checked={experienceForm.permission} onChange={handleExperienceChange} required />
                    <span>I give permission for Run My Errand to review this feedback for possible publication.</span>
                  </label>

                  {experienceStatus && <p className="dash-experience-error" role="alert">{experienceStatus}</p>}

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
