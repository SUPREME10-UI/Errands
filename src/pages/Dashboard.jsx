import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Camera, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getServices, getOrders, getUserProfilePicture, saveUserProfilePicture } from '../lib/dbHelper';
import AccountSettings from '../components/AccountSettings';
import ChatForum from '../components/ChatForum';
import useChatUnreadCount from '../hooks/useChatUnreadCount';
import PortalLogo from '../components/PortalLogo';
import MobileSidebarControls from '../components/MobileSidebarControls';
import RoleNavIcon from '../components/RoleNavIcon';
import SidebarCollapseButton from '../components/SidebarCollapseButton';
import {
  uniqueCategories,
  CATEGORIES,
  STEP_LABELS,
  getStepIdx,
  getStatusKey,
  hasDeliveryRoute,
  getETA,
  Icon
} from '../components/dashboard/DashboardShared';
import DeliveryMapTab from '../components/dashboard/DeliveryMapTab';
import BookingWizardTab from '../components/dashboard/BookingWizardTab';
import HistoryTab from '../components/dashboard/HistoryTab';
import ExperienceModal from '../components/dashboard/ExperienceModal';
import { isDemoUser } from '../lib/runtimeMode';
import { createProfilePictureDataUrl } from '../lib/profilePicture';
import { coreServiceCategories, getServiceWorkflow, requiresDeliveryRoute, validateServiceRequest } from '../lib/serviceWorkflows';
import './dashboard.css';

// ═══════════════════════════════════════════════════
export default function Dashboard() {
  const { currentUser, userData } = useAuth();
  const { unreadCount: chatUnreadCount, markConversationRead } = useChatUnreadCount(
    'user',
    currentUser?.uid || userData?.uid
  );
  const location = useLocation();
  const navigate = useNavigate();

  // ── Tab / navigation ──────────────────────────────
  const [activeTab, setActiveTab] = useState(() => {
    const tab = new URLSearchParams(location.search).get('tab');
    return ['tracking', 'chat'].includes(tab) ? tab : 'book';
  });

  useEffect(() => {
    const tab = new URLSearchParams(location.search).get('tab');
    setActiveTab(['tracking', 'chat'].includes(tab) ? tab : 'book');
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
            base: Number(s.basePrice) || 0,
            pricingMode: s.workflowConfig?.pricingMode || 'fixed',
            workflowConfig: s.workflowConfig,
            icon: iconMap[s.iconName] || '💼',
            desc: s.workflowConfig?.description || getServiceWorkflow(s.title).description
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
  const selectedService = categoriesList.find(service => service.value === category);
  const selectedWorkflowConfig = selectedService?.workflowConfig;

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
      const error = validateServiceRequest(category, serviceDetails, pickup, dropoff, selectedWorkflowConfig);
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
      pickupLocation: requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig) ? pickup.trim() : '',
      dropoffLocation: requiresDeliveryRoute(category, serviceDetails, selectedWorkflowConfig) ? dropoff.trim() : '',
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

          <button type="button" className={`dash-nav-item ${activeTab === 'chat' ? 'active' : ''}`} aria-label={chatUnreadCount > 0 ? `Chat Forum, ${chatUnreadCount} unread conversations` : 'Chat Forum'} title="Chat Forum" aria-current={activeTab === 'chat' ? 'page' : undefined} onClick={() => { setActiveTab('chat'); closeMobileMenu(); }}>
            <RoleNavIcon name="MessageCircle" size={18} />
            <span>Chat Forum</span>
            {chatUnreadCount > 0 && <span className="nav-badge">{chatUnreadCount}</span>}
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
              {activeTab === 'chat' && 'Chat Forum'}
              {activeTab === 'settings' && 'Account settings'}
            </h1>
            <p className="dash-page-sub">
              {activeTab === 'tracking' && 'Follow requests as they are reviewed, coordinated and completed.'}
              {activeTab === 'map' && 'Track active transport requests and courier location updates.'}
              {activeTab === 'book'     && 'Tell us what you need; pickup and drop-off are only requested when transport is involved.'}
              {activeTab === 'history'  && 'Review your previously completed service requests.'}
              {activeTab === 'chat' && 'Chat privately with the front desk, then use a separate rider chat after your request is assigned.'}
              {activeTab === 'settings' && 'Manage your profile information, photo, and account security.'}
            </p>
          </div>

          {activeTab === 'settings' && <AccountSettings variant="client" />}
          {activeTab === 'chat' && (
            <ChatForum
              role="user"
              displayName={userData?.name || currentUser?.displayName || 'Client'}
              onConversationRead={markConversationRead}
            />
          )}

          {!['settings', 'chat'].includes(activeTab) && <div className="dash-stats-row">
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
            <DeliveryMapTab
              ordersLoading={ordersLoading}
              activeDeliveryOrders={activeDeliveryOrders}
              onViewActiveRequests={() => setActiveTab('tracking')}
            />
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
                    const serviceWorkflow = getServiceWorkflow(
                      order.category,
                      categoriesList.find(service => service.value === order.category)?.workflowConfig
                    );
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

                        {/* Actions */}
                        <div className="order-actions">
                          <button className="order-btn" onClick={() => setExpandedId(isExp ? null : order.id)}>
                            <Icon name={isExp ? 'up' : 'down'} size={14} />
                            {isExp ? 'Hide Details' : hasRoute ? 'Rider Details' : 'Service Details'}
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
            <BookingWizardTab
              currentStep={currentStep}
              setCurrentStep={setCurrentStep}
              categoriesList={categoriesList}
              category={category}
              setCategory={setCategory}
              selectedWorkflowConfig={selectedWorkflowConfig}
              serviceDetails={serviceDetails}
              setServiceDetails={setServiceDetails}
              pickup={pickup}
              setPickup={setPickup}
              dropoff={dropoff}
              setDropoff={setDropoff}
              urgency={urgency}
              setUrgency={setUrgency}
              description={description}
              setDescription={setDescription}
              bookingLoading={bookingLoading}
              handlePrevStep={handlePrevStep}
              handleNextStep={handleNextStep}
              handleBookErrand={handleBookErrand}
            />
          )}

          {/* ─────────── TAB: HISTORY ─────────── */}
          {activeTab === 'history' && (
            <HistoryTab
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              orders={filterOrders('history')}
              onReorder={order => {
                setCategory(order.category);
                setPickup(order.pickupLocation || '');
                setDropoff(order.dropoffLocation || '');
                setServiceDetails(order.serviceDetails || {});
                setDescription('');
                setCurrentStep(2);
                setActiveTab('book');
              }}
            />
          )}

        </main>
      </div>

      <ExperienceModal
        open={experienceOpen}
        submitted={experienceSubmitted}
        form={experienceForm}
        hoverRating={experienceHoverRating}
        setHoverRating={setExperienceHoverRating}
        status={experienceStatus}
        loading={experienceLoading}
        onClose={closeExperienceModal}
        onChange={handleExperienceChange}
        onSubmit={handleExperienceSubmit}
      />
    </div>
  );
}
