import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, MessageCircle, Package, Search, Send } from 'lucide-react';
import { getMessages, getOrders, sendMessage } from '../lib/dbHelper';
import { chatChannels } from '../lib/chatAuthorization';
import StaffDirectChat from './StaffDirectChat';
import './chat-forum.css';

const senderTypes = {
  user: 'client',
  rider: 'courier',
  employee: 'frontdesk',
  admin: 'admin',
};

const senderLabels = {
  client: 'Client',
  courier: 'Rider',
  frontdesk: 'Front Desk',
  admin: 'Admin',
};

const channelsByRole = {
  user: [
    { channel: chatChannels.FRONT_DESK, label: 'Front Desk' },
    { channel: chatChannels.RIDER, label: 'Assigned Rider' },
  ],
  employee: [
    { channel: chatChannels.FRONT_DESK, label: 'Client' },
    { channel: chatChannels.ADMIN_FRONT_DESK, label: 'Admin' },
  ],
  rider: [
    { channel: chatChannels.RIDER, label: 'Client' },
    { channel: chatChannels.ADMIN_RIDER, label: 'Admin' },
  ],
  admin: [
    { channel: chatChannels.ADMIN_FRONT_DESK, label: 'Front Desk' },
    { channel: chatChannels.ADMIN_RIDER, label: 'Assigned Rider' },
  ],
};

const defaultChannelByRole = {
  user: chatChannels.FRONT_DESK,
  employee: chatChannels.FRONT_DESK,
  rider: chatChannels.RIDER,
  admin: chatChannels.ADMIN_FRONT_DESK,
};

const riderChannels = [chatChannels.RIDER, chatChannels.ADMIN_RIDER];

const getConversationTitle = (role, channel, order) => {
  if (role === 'user') {
    return channel === chatChannels.RIDER ? order.riderName || 'Assigned Rider' : 'Front Desk Team';
  }
  if (role === 'employee') {
    return channel === chatChannels.ADMIN_FRONT_DESK ? 'Admin' : order.clientName || 'Client';
  }
  if (role === 'rider') {
    return channel === chatChannels.ADMIN_RIDER ? 'Admin' : order.clientName || 'Client';
  }
  return channel === chatChannels.ADMIN_RIDER ? order.riderName || 'Assigned Rider' : 'Front Desk Team';
};

const getConversationNotice = (role, channel, order) => {
  if (channel === chatChannels.FRONT_DESK) {
    return role === 'user'
      ? 'Only you and the front desk team can see this conversation.'
      : 'This client conversation is visible to the client and front desk team.';
  }
  if (channel === chatChannels.RIDER) {
    return role === 'user'
      ? `Only you and ${order.riderName || 'your assigned rider'} can see this conversation.`
      : 'This client conversation is visible only to you and the client.';
  }
  if (channel === chatChannels.ADMIN_FRONT_DESK) {
    return role === 'admin'
      ? 'This internal chat is visible only to you and the front desk team.'
      : 'This internal chat is visible only to admins and the front desk team.';
  }
  if (role === 'admin') {
    return `This internal chat is visible only to you and ${order.riderName || 'the assigned rider'}.`;
  }
  return 'This internal chat is visible only to admins and the assigned rider.';
};

const getComposePlaceholder = (role, channel, order) => {
  if (channel === chatChannels.FRONT_DESK) {
    return role === 'employee' ? 'Reply to the client…' : 'Message the front desk about this request…';
  }
  if (channel === chatChannels.RIDER) return `Message ${order.riderName || 'your assigned rider'}…`;
  if (channel === chatChannels.ADMIN_FRONT_DESK) {
    return role === 'admin' ? 'Message the front desk…' : 'Message Admin…';
  }
  return role === 'admin'
    ? `Message ${order.riderName || 'the assigned rider'}…`
    : 'Message Admin…';
};

const shortOrderId = id => String(id || '').replace(/^order-/i, '').slice(-8).toUpperCase();

export default function ChatForum({ role, displayName, onConversationRead }) {
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState('');
  const [directChatOpen, setDirectChatOpen] = useState(false);
  const defaultChannel = defaultChannelByRole[role] || chatChannels.FRONT_DESK;
  const availableChannels = channelsByRole[role] || [];
  const [selectedChannel, setSelectedChannel] = useState(defaultChannel);
  const selectedOrder = orders.find(order => order.id === selectedOrderId);
  const ownSenderType = senderTypes[role];
  const activeChannel = availableChannels.some(item => item.channel === selectedChannel)
    && (!riderChannels.includes(selectedChannel) || selectedOrder?.riderId)
    ? selectedChannel
    : defaultChannel;
  const messagesRef = useRef(null);
  const selectedOrderIdRef = useRef(selectedOrderId);
  const activeChannelRef = useRef(activeChannel);
  selectedOrderIdRef.current = selectedOrderId;
  activeChannelRef.current = activeChannel;

  const refreshOrders = useCallback(async () => {
    try {
      const orderList = await getOrders();
      setOrders(orderList);
      setOrdersError('');
    } catch (error) {
      console.error('Unable to load Chat Forum orders:', error);
      setOrdersError('Conversations could not be loaded. Please try again.');
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let timeoutId;

    const load = async () => {
      await refreshOrders();
      if (active) timeoutId = window.setTimeout(load, 8000);
    };

    load();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [refreshOrders]);

  useEffect(() => {
    if (directChatOpen) return;
    if (!selectedOrderId && orders.length > 0) {
      setSelectedOrderId(orders[0].id);
    } else if (selectedOrderId && !orders.some(order => order.id === selectedOrderId)) {
      setSelectedOrderId(orders[0]?.id || '');
    }
  }, [directChatOpen, orders, selectedOrderId]);

  const refreshMessages = useCallback(async () => {
    if (!selectedOrderId) return;
    try {
      const messageList = await getMessages(selectedOrderId, activeChannel);
      if (selectedOrderIdRef.current !== selectedOrderId || activeChannelRef.current !== activeChannel) return;
      setMessages(messageList);
      setMessagesError('');
      if (messageList.length > 0) {
        onConversationRead?.(selectedOrderId, activeChannel, messageList[messageList.length - 1].id);
      }
    } catch (error) {
      if (selectedOrderIdRef.current !== selectedOrderId || activeChannelRef.current !== activeChannel) return;
      console.error('Unable to load Chat Forum messages:', error);
      setMessagesError('Messages could not be loaded. Please retry.');
    } finally {
      if (selectedOrderIdRef.current === selectedOrderId && activeChannelRef.current === activeChannel) {
        setMessagesLoading(false);
      }
    }
  }, [activeChannel, onConversationRead, selectedOrderId]);

  useEffect(() => {
    if (directChatOpen) return undefined;
    if (!selectedOrderId) {
      setMessages([]);
      setMessagesLoading(false);
      return undefined;
    }

    let active = true;
    let timeoutId;
    setMessages([]);
    setMessagesError('');
    setMessagesLoading(true);

    const load = async () => {
      await refreshMessages();
      if (active) timeoutId = window.setTimeout(load, 4000);
    };

    load();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [activeChannel, directChatOpen, refreshMessages, selectedOrderId]);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  const visibleOrders = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    if (!normalizedSearch) return orders;
    return orders.filter(order => [
      order.clientName,
      order.category,
      order.riderName,
      order.id,
      order.status,
    ].some(value => String(value || '').toLowerCase().includes(normalizedSearch)));
  }, [orders, search]);

  const selectOrder = orderId => {
    setDirectChatOpen(false);
    setMessages([]);
    setMessagesError('');
    setMessagesLoading(true);
    setDraft('');
    setSelectedOrderId(orderId);
  };

  const selectChannel = channel => {
    setMessages([]);
    setMessagesError('');
    setMessagesLoading(true);
    setDraft('');
    setSelectedChannel(channel);
  };

  useEffect(() => {
    if (riderChannels.includes(selectedChannel) && !selectedOrder?.riderId) {
      setSelectedChannel(defaultChannel);
    }
  }, [defaultChannel, selectedChannel, selectedOrder?.riderId]);

  const handleSend = async event => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selectedOrderId || sending) return;

    setSending(true);
    try {
      await sendMessage(selectedOrderId, text, displayName, ownSenderType, activeChannel);
      setDraft('');
      await refreshMessages();
    } catch (error) {
      console.error('Unable to send Chat Forum message:', error);
      setMessagesError('Your message could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="chat-forum" aria-label="Chat Forum">
      <aside className="chat-forum-list">
        <div className="chat-forum-list-header">
          <div>
            <h2>Conversations</h2>
            <span>{orders.length} service {orders.length === 1 ? 'request' : 'requests'}</span>
          </div>
          <MessageCircle size={21} aria-hidden="true" />
        </div>
        <label className="chat-forum-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Find a conversation"
            aria-label="Find a conversation"
          />
        </label>

        {ordersError && <p className="chat-forum-list-error" role="alert">{ordersError}</p>}
        {['employee', 'rider'].includes(role) && (
          <div className="chat-forum-order-list">
            <button
              type="button"
              className={`chat-forum-order${directChatOpen ? ' is-selected' : ''}`}
              onClick={() => {
                setMessages([]);
                setMessagesError('');
                setMessagesLoading(true);
                setDraft('');
                setDirectChatOpen(true);
              }}
              aria-current={directChatOpen ? 'true' : undefined}
            >
              <span className="chat-forum-order-icon"><MessageCircle size={18} aria-hidden="true" /></span>
              <span className="chat-forum-order-copy">
                <strong>Direct chat with Admin</strong>
                <span>Private staff conversation</span>
                <small>Not tied to a task</small>
              </span>
            </button>
          </div>
        )}
        {ordersLoading ? (
          <p className="chat-forum-list-state">Loading conversations…</p>
        ) : visibleOrders.length === 0 ? (
          <p className="chat-forum-list-state">
            {orders.length ? 'No conversations match your search.' : 'Conversations for your service requests will appear here.'}
          </p>
        ) : (
          <div className="chat-forum-order-list">
            {visibleOrders.map(order => (
              <button
                type="button"
                key={order.id}
                className={`chat-forum-order${selectedOrderId === order.id ? ' is-selected' : ''}`}
                onClick={() => selectOrder(order.id)}
                aria-current={selectedOrderId === order.id ? 'true' : undefined}
              >
                <span className="chat-forum-order-icon"><Package size={18} aria-hidden="true" /></span>
                <span className="chat-forum-order-copy">
                  <strong>{order.category || 'Service request'}</strong>
                  <span>
                    {role === 'user'
                      ? order.riderName || 'Front Desk Team'
                      : order.clientName || 'Client'} · #{shortOrderId(order.id)}
                  </span>
                  <small>{order.status || 'Pending Assignment'}{order.riderName ? ` · ${order.riderName}` : ''}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </aside>

      <div className="chat-forum-thread">
        {directChatOpen ? (
          <StaffDirectChat
            role={role}
            displayName={displayName}
            onConversationRead={onConversationRead}
            compact
          />
        ) : selectedOrder ? (
          <>
            <header className="chat-forum-thread-header">
              <span className="chat-forum-thread-avatar"><MessageCircle size={20} aria-hidden="true" /></span>
              <div>
                <h2>{getConversationTitle(role, activeChannel, selectedOrder)}</h2>
                <p>{selectedOrder.category} · Order #{shortOrderId(selectedOrder.id)}</p>
              </div>
              <span className="chat-forum-shared-label">Private chat</span>
            </header>

            <div className="chat-forum-notice">
              {getConversationNotice(role, activeChannel, selectedOrder)}
            </div>

            {availableChannels.length > 1 && (
              <div className="chat-forum-channel-tabs" role="group" aria-label="Choose who to chat with">
                {availableChannels.map(({ channel, label }) => {
                  const requiresRiderAssignment = riderChannels.includes(channel);
                  return (
                    <button
                      type="button"
                      key={channel}
                      className={activeChannel === channel ? 'is-selected' : ''}
                      aria-pressed={activeChannel === channel}
                      disabled={requiresRiderAssignment && !selectedOrder.riderId}
                      aria-label={requiresRiderAssignment && !selectedOrder.riderId
                        ? `${label} chat available after rider assignment`
                        : `Open ${label} chat`}
                      onClick={() => selectChannel(channel)}
                    >
                      {label}
                      {requiresRiderAssignment && !selectedOrder.riderId && (
                        <small>Available after assignment</small>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="chat-forum-messages" ref={messagesRef} aria-live="polite">
              {messagesLoading ? (
                <p className="chat-forum-thread-state">Loading messages…</p>
              ) : messagesError ? (
                <div className="chat-forum-thread-error" role="alert">
                  <span>{messagesError}</span>
                  <button type="button" onClick={refreshMessages}>Retry</button>
                </div>
              ) : messages.length === 0 ? (
                <div className="chat-forum-empty-thread">
                  <MessageCircle size={28} aria-hidden="true" />
                  <strong>Start a private conversation</strong>
                  <span>Send a message about this service request.</span>
                </div>
              ) : messages.map(message => (
                <article
                  key={message.id}
                  className={`chat-forum-message${message.senderType === ownSenderType ? ' is-mine' : ''}`}
                >
                  <span>{message.senderName || senderLabels[message.senderType] || 'RME Team'}</span>
                  <p>{message.text}</p>
                  <time>
                    <Clock3 size={12} aria-hidden="true" />
                    {message.createdAt && !Number.isNaN(new Date(message.createdAt).getTime())
                      ? new Date(message.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
                      : ''}
                  </time>
                </article>
              ))}
            </div>

            <form className="chat-forum-compose" onSubmit={handleSend}>
              <textarea
                value={draft}
                onChange={event => setDraft(event.target.value)}
                placeholder={getComposePlaceholder(role, activeChannel, selectedOrder)}
                aria-label="Write a message"
                maxLength={2000}
                rows={1}
              />
              <button type="submit" disabled={!draft.trim() || sending}>
                <span>{sending ? 'Sending…' : 'Send'}</span>
                <Send size={16} aria-hidden="true" />
              </button>
            </form>
          </>
        ) : (
          <div className="chat-forum-empty-thread">
            <MessageCircle size={30} aria-hidden="true" />
            <strong>{ordersLoading ? 'Loading Chat Forum…' : 'Select a conversation'}</strong>
            <span>Choose a service request to view its shared messages.</span>
          </div>
        )}
      </div>
    </section>
  );
}
