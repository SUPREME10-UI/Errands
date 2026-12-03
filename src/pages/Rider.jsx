import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  LayoutDashboard,
  LogOut,
  MapPin,
  MapPinned,
  MessageCircle,
  Package,
  PackageCheck,
  Phone,
  RefreshCw,
  Route,
  Settings,
  ShieldCheck,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AccountSettings from '../components/AccountSettings';
import ChatForum from '../components/ChatForum';
import useChatUnreadCount from '../hooks/useChatUnreadCount';
import { chatChannels } from '../lib/chatAuthorization';
import { isRiderAssignedToOrder } from '../lib/riderAuthorization';
import MobileSidebarControls from '../components/MobileSidebarControls';
import SidebarCollapseButton from '../components/SidebarCollapseButton';
import {
  getMessages,
  getOrders,
  getRiders,
  getRiderProfilePicture,
  sendMessage,
  updateOrder,
  updateRiderAvailability,
} from '../lib/dbHelper';
import DeliveryMap from '../components/DeliveryMap';
import PortalLogo from '../components/PortalLogo';
import './rider.css';

const normalizeName = name => String(name || '')
  .replace(/\s*\([^)]*\)\s*/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

const shortOrderId = id => String(id || '').replace(/^order-/i, '').slice(0, 8);

const statusClass = status => ({
  'Pending Assignment': 'pending',
  Assigned: 'assigned',
  Accepted: 'assigned',
  'Order Ready': 'ready',
  'Out for Delivery': 'transit',
  Completed: 'complete',
  Rejected: 'rejected',
}[status] || 'pending');

const orderDate = value => {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Date unavailable';
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const routeLink = address => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || 'Accra, Ghana')}`;

function EmptyState({ icon: Icon, title, detail }) {
  return (
    <div className="rider-empty">
      <span className="rider-empty-icon"><Icon size={22} /></span>
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}

function RouteStops({ order }) {
  return (
    <div className="rider-route-stops">
      <div className="rider-route-stop">
        <span className="rider-route-marker pickup"><MapPin size={16} /></span>
        <div className="rider-route-copy">
          <span>Pickup</span>
          <strong>{order.pickupLocation || 'Pickup address not provided'}</strong>
        </div>
        <a href={routeLink(order.pickupLocation)} target="_blank" rel="noreferrer" aria-label="Navigate to pickup">
          <ArrowUpRight size={17} />
        </a>
      </div>
      <div className="rider-route-connector" />
      <div className="rider-route-stop">
        <span className="rider-route-marker dropoff"><MapPin size={16} /></span>
        <div className="rider-route-copy">
          <span>Drop-off</span>
          <strong>{order.dropoffLocation || 'Drop-off address not provided'}</strong>
        </div>
        <a href={routeLink(order.dropoffLocation)} target="_blank" rel="noreferrer" aria-label="Navigate to drop-off">
          <ArrowUpRight size={17} />
        </a>
      </div>
    </div>
  );
}

function ChatDialog({ order, riderName, onClose, notify, onConversationRead }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadMessages = useCallback(async () => {
    try {
      const messageList = await getMessages(order.id, chatChannels.RIDER);
      setMessages(messageList);
      if (messageList.length > 0) {
        onConversationRead?.(order.id, chatChannels.RIDER, messageList[messageList.length - 1].id);
      }
      setError('');
    } catch (loadError) {
      console.error('Unable to load rider chat:', loadError);
      setError('This conversation could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [onConversationRead, order.id]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleSend = async event => {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await sendMessage(order.id, draft.trim(), riderName, 'courier', chatChannels.RIDER);
      setDraft('');
      await loadMessages();
    } catch (sendError) {
      console.error('Unable to send rider chat:', sendError);
      notify('Message could not be sent. Please try again.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rider-dialog-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <section className="rider-chat-dialog" role="dialog" aria-modal="true" aria-labelledby="rider-chat-title">
        <header className="rider-chat-header">
          <div className="rider-chat-avatar"><MessageCircle size={19} /></div>
          <div>
            <h2 id="rider-chat-title">Client conversation</h2>
            <p>{order.clientName || 'Client'} · Order #{shortOrderId(order.id)}</p>
          </div>
          <button type="button" className="rider-icon-button" onClick={onClose} aria-label="Close conversation"><X size={19} /></button>
        </header>
        <div className="rider-chat-messages" aria-live="polite">
          {loading ? <p className="rider-chat-state">Loading conversation…</p> : error ? (
            <div className="rider-chat-error">{error}<button type="button" onClick={loadMessages}>Retry</button></div>
          ) : messages.length === 0 ? (
            <p className="rider-chat-state">No messages yet. Send the client an update or a question.</p>
          ) : messages.map(message => (
            <div className={`rider-chat-message ${message.senderType === 'courier' ? 'mine' : ''}`} key={message.id}>
              <span>{message.senderName || (message.senderType === 'courier' ? riderName : 'Client')}</span>
              <p>{message.text}</p>
              <time>{message.createdAt && !Number.isNaN(new Date(message.createdAt).getTime())
                ? new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : ''}</time>
            </div>
          ))}
        </div>
        <form className="rider-chat-form" onSubmit={handleSend}>
          <input
            value={draft}
            onChange={event => setDraft(event.target.value)}
            placeholder="Write an update…"
            aria-label="Write a message to the client"
            maxLength={2000}
          />
          <button className="rider-primary-button" type="submit" disabled={!draft.trim() || sending}>
            {sending ? 'Sending…' : 'Send'} <ArrowRight size={16} />
          </button>
        </form>
      </section>
    </div>
  );
}

export default function Rider() {
  const { currentUser, userData } = useAuth();
  const { unreadCount: chatUnreadCount, markConversationRead } = useChatUnreadCount(
    'rider',
    currentUser?.uid || userData?.uid
  );
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState(null);
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [ordersError, setOrdersError] = useState('');
  const [activeTab, setActiveTab] = useState('home');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [statusSavingId, setStatusSavingId] = useState('');
  const [chatOrder, setChatOrder] = useState(null);
  const [toast, setToast] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);

  const riderName = profile?.name || userData?.name || currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Rider';
  const riderPhone = profile?.phone || userData?.phone || '';
  const isOnDuty = profile?.status === 'active';

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(current => current?.message === message ? null : current), 3500);
  }, []);

  const loadPortal = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const riderList = await getRiders();
      const linkedProfile = riderList.find(rider =>
        rider.email?.toLowerCase() === currentUser?.email?.toLowerCase()
      ) || riderList.find(rider => normalizeName(rider.name) === normalizeName(userData?.name || currentUser?.displayName));
      setProfile(linkedProfile || null);
      setProfileError(linkedProfile ? '' : 'Your rider profile is not linked to this account. Contact an administrator.');
      const orderList = await getOrders();
      setOrders(orderList);
      setOrdersError('');
    } catch (error) {
      console.error('Unable to load rider portal:', error);
      setOrdersError('Your delivery information could not be loaded. Check your connection and retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.email, currentUser?.displayName, userData?.name]);

  useEffect(() => {
    loadPortal();
    const intervalId = window.setInterval(() => loadPortal(), 20000);
    return () => window.clearInterval(intervalId);
  }, [loadPortal]);

  useEffect(() => {
    let active = true;
    let imageUrl = '';
    if (!profile?.hasProfilePicture) {
      setProfilePictureUrl('');
      return undefined;
    }

    getRiderProfilePicture(profile.id).then(url => {
      imageUrl = url || '';
      if (active) {
        setProfilePictureUrl(imageUrl);
      } else if (imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }
    }).catch(error => {
      console.error('Unable to load rider profile picture:', error);
    });

    return () => {
      active = false;
      if (imageUrl.startsWith('blob:')) URL.revokeObjectURL(imageUrl);
    };
  }, [profile?.id, profile?.hasProfilePicture]);

  const myOrders = useMemo(() => profile
    ? orders.filter(order => isRiderAssignedToOrder(profile, order))
    : [], [orders, profile]);
  const openOrders = myOrders.filter(order => !['Completed', 'Rejected'].includes(order.status));
  const completedOrders = myOrders.filter(order => order.status === 'Completed');
  const inTransitOrders = openOrders.filter(order => order.status === 'Out for Delivery');
  const readyOrders = openOrders.filter(order => ['Accepted', 'Assigned', 'Order Ready', 'Pending Assignment'].includes(order.status));
  const nextOrder = inTransitOrders[0] || readyOrders[0] || null;
  const selectedOrder = myOrders.find(order => order.id === selectedOrderId) || nextOrder || myOrders[0] || null;

  const updateAvailability = async () => {
    if (!profile?.id || availabilitySaving) return;
    if (isOnDuty && inTransitOrders.length) {
      notify('Complete your active delivery before going off duty.', 'error');
      return;
    }
    setAvailabilitySaving(true);
    try {
      const status = isOnDuty ? 'inactive' : 'active';
      await updateRiderAvailability(profile.id, status);
      setProfile(current => ({ ...current, status }));
      notify(status === 'active' ? 'You are now available for dispatch.' : 'You are now off duty.');
    } catch (error) {
      console.error('Unable to update rider availability:', error);
      notify('Availability could not be changed. Please try again.', 'error');
    } finally {
      setAvailabilitySaving(false);
    }
  };

  const progressOrder = async order => {
    const nextStatus = order.status === 'Out for Delivery' ? 'Completed' : 'Out for Delivery';
    setStatusSavingId(order.id);
    try {
      await updateOrder(order.id, {
        status: nextStatus,
        riderName,
        riderPhone: riderPhone || null,
        riderVehicleType: profile?.vehicleType || null,
        riderPlate: profile?.plate || null,
        riderColor: profile?.color || null,
      });
      notify(nextStatus === 'Completed' ? 'Delivery marked complete. Great work!' : 'Delivery started. Share your live location from the map.');
      await loadPortal();
    } catch (error) {
      console.error('Unable to progress rider delivery:', error);
      notify(error.message || 'The delivery status could not be updated.', 'error');
    } finally {
      setStatusSavingId('');
    }
  };

  const acceptOrder = async order => {
    setStatusSavingId(order.id);
    try {
      await updateOrder(order.id, {
        status: 'Accepted',
        riderName,
        riderPhone: riderPhone || null,
        riderVehicleType: profile?.vehicleType || null,
        riderPlate: profile?.plate || null,
        riderColor: profile?.color || null,
      });
      notify('Delivery accepted. Start it when you are ready to head to pickup.');
      await loadPortal();
    } catch (error) {
      console.error('Unable to accept rider delivery:', error);
      notify(error.message || 'The delivery could not be accepted.', 'error');
    } finally {
      setStatusSavingId('');
    }
  };

  const navItems = [
    { id: 'home', label: 'My day', icon: LayoutDashboard },
    { id: 'deliveries', label: 'My deliveries', icon: Package, count: openOrders.length },
    { id: 'chat', label: 'Chat Forum', icon: MessageCircle, count: chatUnreadCount },
    { id: 'navigation', label: 'Route & live map', icon: MapPinned, count: inTransitOrders.length || undefined },
    { id: 'history', label: 'Completed', icon: CheckCircle2, count: completedOrders.length },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const pageTitle = {
    home: 'Your rider dashboard',
    deliveries: 'My deliveries',
    chat: 'Chat Forum',
    navigation: 'Route & live map',
    history: 'Delivery history',
    settings: 'Account settings',
  }[activeTab];

  return (
    <div className="rider-portal">
      {toast && <div className={`rider-toast ${toast.type}`} role="status">{toast.message}</div>}
      <MobileSidebarControls
        open={mobileMenuOpen}
        onToggle={() => setMobileMenuOpen(open => !open)}
        onClose={closeMobileMenu}
        sidebarId="rider-dashboard-sidebar"
      />

      <aside id="rider-dashboard-sidebar" className={`rider-sidebar mobile-portal-sidebar ${mobileMenuOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'portal-sidebar-collapsed' : ''}`}>
        <SidebarCollapseButton
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(value => !value)}
          sidebarId="rider-dashboard-sidebar"
        />
        <div className="rider-brand">
          <PortalLogo />
          <span>RIDER WORKSPACE</span>
        </div>

        <div className="rider-profile-card">
          <div className="rider-profile-row">
            <span className="rider-avatar">
              {profilePictureUrl
                ? <img src={profilePictureUrl} alt={`${riderName} profile`} />
                : <UserRound size={20} />}
            </span>
            <div className="rider-profile-copy">
              <strong>{riderName}</strong>
              <span>{profile?.vehicleType || 'Rider account'}</span>
            </div>
          </div>
          <div className="rider-vehicle-meta">
            <span>{profile?.color || 'Vehicle'}{profile?.plate ? ` · ${profile.plate}` : ''}</span>
            {riderPhone && <a href={`tel:${riderPhone}`}><Phone size={13} /> {riderPhone}</a>}
          </div>
          <button
            type="button"
            className={`rider-duty-toggle ${isOnDuty ? 'on' : 'off'}`}
            aria-label={availabilitySaving ? 'Updating availability' : isOnDuty ? 'On duty, available' : 'Off duty'}
            title={availabilitySaving ? 'Updating availability' : isOnDuty ? 'On duty, available' : 'Off duty'}
            onClick={updateAvailability}
            disabled={!profile?.id || availabilitySaving}
          >
            <i />
            <span>{availabilitySaving ? 'Updating availability…' : isOnDuty ? 'On duty · Available' : 'Off duty'}</span>
          </button>
        </div>

        <span className="rider-nav-label">WORKSPACE</span>
        <nav className="rider-nav" aria-label="Rider workspace">
          {navItems.map(({ id, label, icon: Icon, count }) => (
            <button
              type="button"
              className={`rider-nav-button ${activeTab === id ? 'active' : ''}`}
              title={sidebarCollapsed ? label : undefined}
              aria-label={id === 'chat' && count > 0 ? `${label}, ${count} unread conversations` : label}
              key={id}
              onClick={() => { setActiveTab(id); closeMobileMenu(); }}
            >
              <Icon size={18} />
              <span>{label}</span>
              {count > 0 && <b>{count}</b>}
            </button>
          ))}
        </nav>

        <div className="rider-sidebar-footer">
          <div className="rider-safety-note"><ShieldCheck size={17} /><span>Drive safely. Keep clients updated.</span></div>
          <button className="rider-logout-button" type="button" aria-label="Sign out" title="Sign out" onClick={() => navigate('/logout')}>
            <LogOut size={17} /><span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="rider-main">
        <header className="rider-topbar">
          <div className="rider-breadcrumb"><Truck size={16} /><span>Rider portal</span><ChevronRight size={15} /><strong>{pageTitle}</strong></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {activeTab !== 'settings' && openOrders.length > 0 && (
              <button type="button" className="rider-refresh-button" onClick={() => setActiveTab('deliveries')}>
                <Package size={16} />
                <span>{openOrders.length} assigned</span>
              </button>
            )}
            {activeTab !== 'settings' && <button type="button" className="rider-refresh-button" onClick={() => loadPortal(true)} disabled={refreshing}>
              <RefreshCw size={16} className={refreshing ? 'spinning' : ''} />
              <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
            </button>}
          </div>
        </header>

        <div className="rider-page">
          {activeTab !== 'settings' && profileError && (
            <div className="rider-alert error" role="alert">
              <CircleHelp size={18} /><span>{profileError}</span>
            </div>
          )}
          {activeTab !== 'settings' && ordersError && (
            <div className="rider-alert error" role="alert">
              <CircleHelp size={18} /><span>{ordersError}</span>
              <button type="button" onClick={() => loadPortal(true)}>Try again</button>
            </div>
          )}

          {activeTab === 'settings' && <AccountSettings variant="rider" />}
          {activeTab === 'chat' && (
            <ChatForum role="rider" displayName={riderName} onConversationRead={markConversationRead} />
          )}

          {activeTab === 'home' && (
            <>
              <section className="rider-welcome">
                <div>
                  <span className="rider-eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span>
                  <h1>Good day, {riderName.split(' ')[0]} <span>👋</span></h1>
                  <p>Here’s your delivery run at a glance. Ride safe and keep every client in the loop.</p>
                </div>
                <div className={`rider-duty-summary ${isOnDuty ? 'on' : 'off'}`}>
                  <span className="rider-duty-pulse" />
                  <div><strong>{isOnDuty ? 'You’re on duty' : 'You’re off duty'}</strong><span>{isOnDuty ? 'Ready for assigned deliveries' : 'Turn on duty when you’re ready'}</span></div>
                  <button type="button" onClick={updateAvailability} disabled={!profile?.id || availabilitySaving}>
                    {availabilitySaving ? 'Updating…' : isOnDuty ? 'Go off duty' : 'Go on duty'}
                  </button>
                </div>
              </section>

              <section className="rider-stat-grid" aria-label="Delivery totals">
                <article className="rider-stat-card">
                  <span className="rider-stat-icon blue"><Package size={18} /></span>
                  <span className="rider-stat-label">Assigned to you</span>
                  <strong>{openOrders.length}</strong>
                  <small>Open deliveries</small>
                </article>
                <article className="rider-stat-card">
                  <span className="rider-stat-icon green"><Route size={18} /></span>
                  <span className="rider-stat-label">On the road</span>
                  <strong>{inTransitOrders.length}</strong>
                  <small>In progress</small>
                </article>
                <article className="rider-stat-card">
                  <span className="rider-stat-icon amber"><Clock3 size={18} /></span>
                  <span className="rider-stat-label">Ready to start</span>
                  <strong>{readyOrders.length}</strong>
                  <small>Assigned and waiting</small>
                </article>
                <article className="rider-stat-card">
                  <span className="rider-stat-icon violet"><CheckCircle2 size={18} /></span>
                  <span className="rider-stat-label">Completed</span>
                  <strong>{completedOrders.length}</strong>
                  <small>All-time deliveries</small>
                </article>
              </section>

              <section className="rider-home-grid">
                <div className="rider-panel rider-next-panel">
                  <div className="rider-panel-heading">
                    <div><span className="rider-section-kicker">UP NEXT</span><h2>{inTransitOrders.length ? 'Current delivery' : 'Your next delivery'}</h2></div>
                    <span className="rider-heading-icon"><Truck size={19} /></span>
                  </div>
                  {loading ? <div className="rider-loading">Loading your delivery run…</div> : nextOrder ? (
                    <>
                      <div className="rider-order-heading">
                        <div><strong>{nextOrder.category || 'Errand delivery'}</strong><span>Order #{shortOrderId(nextOrder.id)}</span></div>
                        <span className={`rider-status-pill ${statusClass(nextOrder.status)}`}>{nextOrder.status}</span>
                      </div>
                      <RouteStops order={nextOrder} />
                      <div className="rider-order-footer">
                        <span><Clock3 size={14} /> {orderDate(nextOrder.createdAt)}</span>
                        <button type="button" className="rider-text-button" onClick={() => { setSelectedOrderId(nextOrder.id); setActiveTab('navigation'); }}>
                          Open route <ArrowRight size={15} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <EmptyState icon={PackageCheck} title="No deliveries assigned yet" detail="Your assigned jobs will show here as soon as the front desk dispatches them." />
                  )}
                </div>

                <div className="rider-panel rider-run-panel">
                  <div className="rider-panel-heading">
                    <div><span className="rider-section-kicker">YOUR RUN</span><h2>Delivery progress</h2></div>
                    <span className="rider-heading-icon green"><ShieldCheck size={18} /></span>
                  </div>
                  <div className="rider-progress-list">
                    <div className={`rider-progress-step ${readyOrders.length || inTransitOrders.length || completedOrders.length ? 'done' : ''}`}>
                      <span>{readyOrders.length || inTransitOrders.length || completedOrders.length ? <Check size={14} /> : '1'}</span><div><strong>Dispatch assigned</strong><small>Front desk sends your delivery details</small></div>
                    </div>
                    <div className={`rider-progress-step ${inTransitOrders.length || completedOrders.length ? 'done' : ''}`}>
                      <span>{inTransitOrders.length || completedOrders.length ? <Check size={14} /> : '2'}</span><div><strong>Start the delivery</strong><small>Open the route and share GPS location</small></div>
                    </div>
                    <div className={`rider-progress-step ${completedOrders.length ? 'done' : ''}`}>
                      <span>{completedOrders.length ? <Check size={14} /> : '3'}</span><div><strong>Confirm drop-off</strong><small>Mark the order complete at the destination</small></div>
                    </div>
                  </div>
                  <button type="button" className="rider-secondary-button rider-full-button" onClick={() => setActiveTab('deliveries')}>
                    View my deliveries <ArrowRight size={16} />
                  </button>
                </div>
              </section>

              <section className="rider-panel rider-recent-panel">
                <div className="rider-panel-heading">
                  <div><span className="rider-section-kicker">LATEST ASSIGNMENTS</span><h2>Delivery queue</h2></div>
                  <button type="button" className="rider-text-button" onClick={() => setActiveTab('deliveries')}>See all <ArrowRight size={15} /></button>
                </div>
                {loading ? <div className="rider-loading">Loading assigned deliveries…</div> : openOrders.length ? (
                  <div className="rider-queue-list">
                    {openOrders.slice(0, 4).map(order => (
                      <button type="button" className="rider-queue-item" key={order.id} onClick={() => { setSelectedOrderId(order.id); setActiveTab('navigation'); }}>
                        <span className={`rider-queue-icon ${statusClass(order.status)}`}><Package size={17} /></span>
                        <span className="rider-queue-description"><strong>{order.category || 'Errand delivery'}</strong><small>{order.pickupLocation || 'Pickup'} <ArrowRight size={12} /> {order.dropoffLocation || 'Drop-off'}</small></span>
                        <span className={`rider-status-pill ${statusClass(order.status)}`}>{order.status || 'Assigned'}</span>
                        <ChevronRight className="rider-queue-chevron" size={17} />
                      </button>
                    ))}
                  </div>
                ) : <p className="rider-muted">There are no open deliveries in your queue.</p>}
              </section>
            </>
          )}

          {activeTab === 'deliveries' && (
            <section className="rider-section">
              <div className="rider-section-header">
                <div><span className="rider-eyebrow">YOUR ASSIGNED WORK</span><h1>My deliveries</h1><p>Only orders dispatched to your rider profile appear here.</p></div>
                <span className="rider-count-chip">{openOrders.length} open</span>
              </div>
              {loading ? <div className="rider-loading rider-panel">Loading your deliveries…</div> : openOrders.length ? (
                <div className="rider-delivery-list">
                  {openOrders.map(order => (
                    <article className="rider-delivery-card" key={order.id}>
                      <div className="rider-delivery-card-head">
                        <div className="rider-delivery-category"><span className={`rider-queue-icon ${statusClass(order.status)}`}><Package size={17} /></span>                        <div><strong>{order.category || 'Errand delivery'}</strong><small>Order #{shortOrderId(order.id)} · {orderDate(order.createdAt)}</small></div></div>
                        <span className={`rider-status-pill ${statusClass(order.status)}`}>{order.status || 'Assigned'}</span>
                      </div>
                      <RouteStops order={order} />
                      {order.description && <div className="rider-instructions"><strong>Client instructions</strong><p>{order.description}</p></div>}
                      <div className="rider-client-bar">
                        <span className="rider-client-avatar">{(order.clientName || 'C').charAt(0).toUpperCase()}</span>
                        <div className="rider-client-name"><strong>{order.clientName || 'Client'}</strong><small>Customer</small></div>
                        <div className="rider-client-actions">
                          {order.clientPhone && <>
                            <a className="rider-action-button" href={`tel:${order.clientPhone}`}><Phone size={15} /> Call</a>
                            <a className="rider-action-button whatsapp" href={`https://wa.me/${order.clientPhone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
                          </>}
                          <button className="rider-action-button" type="button" onClick={() => setChatOrder(order)}><MessageCircle size={15} /> Message</button>
                        </div>
                      </div>
                      <div className="rider-delivery-actions">
                        <button type="button" className="rider-secondary-button" onClick={() => { setSelectedOrderId(order.id); setActiveTab('navigation'); }}>
                          <MapPinned size={16} /> View route
                        </button>
                        <button
                          type="button"
                          className="rider-primary-button"
                          onClick={() => ['Pending Assignment', 'Assigned', 'Order Ready'].includes(order.status) ? acceptOrder(order) : progressOrder(order)}
                          disabled={statusSavingId === order.id}
                        >
                          {statusSavingId === order.id ? 'Updating…' : ['Pending Assignment', 'Assigned', 'Order Ready'].includes(order.status)
                            ? <><Check size={16} /> Accept delivery</>
                            : order.status === 'Out for Delivery' ? <><CheckCircle2 size={16} /> Mark delivered</> : <><Truck size={16} /> Start delivery</>}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <div className="rider-panel"><EmptyState icon={PackageCheck} title="Your queue is clear" detail="New deliveries assigned by the front desk will appear here." /></div>}
            </section>
          )}

          {activeTab === 'navigation' && (
            <section className="rider-section">
              <div className="rider-section-header">
                <div><span className="rider-eyebrow">ROUTE PLANNER</span><h1>Route & live map</h1><p>Preview your route and share live GPS when a delivery is in progress.</p></div>
                {myOrders.length > 1 && (
                  <select className="rider-order-select" aria-label="Choose a delivery route" value={selectedOrder?.id || ''} onChange={event => setSelectedOrderId(event.target.value)}>
                    {myOrders.map(order => <option key={order.id} value={order.id}>{order.category || 'Errand'} · #{String(order.id).slice(-8)}</option>)}
                  </select>
                )}
              </div>
              {selectedOrder ? (
                <div className="rider-navigation-layout">
                  <div className="rider-map-column">
                    <DeliveryMap order={selectedOrder} canShareLocation={isRiderAssignedToOrder(profile, selectedOrder)} />
                  </div>
                  <aside className="rider-route-card">
                    <div className="rider-route-card-heading">
                      <span className="rider-heading-icon"><Route size={19} /></span>
                      <div><span className="rider-section-kicker">DELIVERY ROUTE</span><h2>{selectedOrder.category || 'Errand delivery'}</h2></div>
                    </div>
                    <span className={`rider-status-pill ${statusClass(selectedOrder.status)}`}>{selectedOrder.status || 'Assigned'}</span>
                    <RouteStops order={selectedOrder} />
                    {selectedOrder.description && <div className="rider-instructions"><strong>Instructions</strong><p>{selectedOrder.description}</p></div>}
                    <div className="rider-navigation-links">
                      <a href={routeLink(selectedOrder.pickupLocation)} target="_blank" rel="noreferrer"><MapPinned size={16} /> Navigate to pickup <ArrowUpRight size={15} /></a>
                      <a href={routeLink(selectedOrder.dropoffLocation)} target="_blank" rel="noreferrer"><MapPin size={16} /> Navigate to drop-off <ArrowUpRight size={15} /></a>
                    </div>
                    <div className="rider-route-client">
                      <span className="rider-client-avatar">{(selectedOrder.clientName || 'C').charAt(0).toUpperCase()}</span>
                      <div><strong>{selectedOrder.clientName || 'Client'}</strong><small>Order #{shortOrderId(selectedOrder.id)}</small></div>
                      <button type="button" className="rider-icon-button" onClick={() => setChatOrder(selectedOrder)} aria-label="Message client"><MessageCircle size={18} /></button>
                    </div>
                    {!['Completed', 'Rejected'].includes(selectedOrder.status) && (
                      <button
                        type="button"
                        className="rider-primary-button rider-full-button"
                        onClick={() => ['Pending Assignment', 'Assigned', 'Order Ready'].includes(selectedOrder.status) ? acceptOrder(selectedOrder) : progressOrder(selectedOrder)}
                        disabled={statusSavingId === selectedOrder.id}
                      >
                        {statusSavingId === selectedOrder.id ? 'Updating…' : ['Pending Assignment', 'Assigned', 'Order Ready'].includes(selectedOrder.status)
                          ? <><Check size={16} /> Accept delivery</>
                          : selectedOrder.status === 'Out for Delivery' ? <><CheckCircle2 size={16} /> Confirm drop-off</> : <><Truck size={16} /> Start delivery</>}
                      </button>
                    )}
                  </aside>
                </div>
              ) : <div className="rider-panel"><EmptyState icon={MapPinned} title="No route to show" detail="Once a delivery is assigned to you, its pickup and drop-off route will be available here." /></div>}
            </section>
          )}

          {activeTab === 'history' && (
            <section className="rider-section">
              <div className="rider-section-header">
                <div><span className="rider-eyebrow">YOUR COMPLETED WORK</span><h1>Delivery history</h1><p>A record of the deliveries you have completed.</p></div>
                <span className="rider-count-chip">{completedOrders.length} completed</span>
              </div>
              {loading ? <div className="rider-loading rider-panel">Loading delivery history…</div> : completedOrders.length ? (
                <div className="rider-history-list">
                  {completedOrders.map(order => (
                    <article className="rider-history-card" key={order.id}>
                      <span className="rider-history-check"><CheckCircle2 size={19} /></span>
                      <div className="rider-history-main">
                        <div className="rider-history-title"><strong>{order.category || 'Errand delivery'}</strong><span className="rider-status-pill complete">Completed</span></div>
                        <p>{order.pickupLocation || 'Pickup'} <ArrowRight size={13} /> {order.dropoffLocation || 'Drop-off'}</p>
                        <small>{order.clientName || 'Client'} · Order #{shortOrderId(order.id)}</small>
                      </div>
                      <time>{orderDate(order.createdAt)}</time>
                    </article>
                  ))}
                </div>
              ) : <div className="rider-panel"><EmptyState icon={CheckCircle2} title="No completed deliveries yet" detail="Completed jobs will be saved here so you can review your work." /></div>}
            </section>
          )}
        </div>
      </main>

      {chatOrder && (
        <ChatDialog
          order={chatOrder}
          riderName={riderName}
          onClose={() => setChatOrder(null)}
          notify={notify}
          onConversationRead={markConversationRead}
        />
      )}
    </div>
  );
}
