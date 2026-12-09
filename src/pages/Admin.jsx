import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { auth } from '../firebaseConfig';
import PortalLogo from '../components/PortalLogo';
import MobileSidebarControls from '../components/MobileSidebarControls';
import RoleNavIcon from '../components/RoleNavIcon';
import SidebarCollapseButton from '../components/SidebarCollapseButton';
import AccountSettings from '../components/AccountSettings';
import ChatForum from '../components/ChatForum';
import useChatUnreadCount from '../hooks/useChatUnreadCount';
import { useAuth } from '../context/AuthContext';
import { isDemoMode as isDemo } from '../lib/runtimeMode';
import { Icon, Toast } from '../components/admin/AdminShared';
import OverviewTab from '../components/admin/OverviewTab';
import OrdersTab from '../components/admin/OrdersTab';
import DispatchTab from '../components/admin/DispatchTab';
import TrackingTab from '../components/admin/TrackingTab';
import ServicesTab from '../components/admin/ServicesTab';
import EmployeesTab from '../components/admin/EmployeesTab';
import AuditLogTab from '../components/admin/AuditLogTab';
import UsersTab from '../components/admin/UsersTab';
import ContactTab from '../components/admin/ContactTab';
import '../components/service-request-fields.css';
import './admin.css';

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

