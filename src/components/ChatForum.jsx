import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, MessageCircle, Package, Search, Send } from 'lucide-react';
import { getMessages, getOrders, sendMessage } from '../lib/dbHelper';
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
  const messagesRef = useRef(null);
  const selectedOrderIdRef = useRef(selectedOrderId);
  selectedOrderIdRef.current = selectedOrderId;
  const ownSenderType = senderTypes[role];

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
    if (!selectedOrderId && orders.length > 0) {
      setSelectedOrderId(orders[0].id);
    } else if (selectedOrderId && !orders.some(order => order.id === selectedOrderId)) {
      setSelectedOrderId(orders[0]?.id || '');
    }
  }, [orders, selectedOrderId]);

  const refreshMessages = useCallback(async () => {
    if (!selectedOrderId) return;
    try {
      const messageList = await getMessages(selectedOrderId);
      if (selectedOrderIdRef.current !== selectedOrderId) return;
      setMessages(messageList);
      setMessagesError('');
      if (messageList.length > 0) onConversationRead?.(selectedOrderId, messageList[messageList.length - 1].id);
    } catch (error) {
      if (selectedOrderIdRef.current !== selectedOrderId) return;
      console.error('Unable to load Chat Forum messages:', error);
      setMessagesError('Messages could not be loaded. Please retry.');
    } finally {
      if (selectedOrderIdRef.current === selectedOrderId) setMessagesLoading(false);
    }
  }, [onConversationRead, selectedOrderId]);

  useEffect(() => {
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
  }, [refreshMessages, selectedOrderId]);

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

  const selectedOrder = orders.find(order => order.id === selectedOrderId);

  const handleSend = async event => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selectedOrderId || sending) return;

    setSending(true);
    try {
      await sendMessage(selectedOrderId, text, displayName, ownSenderType);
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
                onClick={() => setSelectedOrderId(order.id)}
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
        {selectedOrder ? (
          <>
            <header className="chat-forum-thread-header">
              <span className="chat-forum-thread-avatar"><MessageCircle size={20} aria-hidden="true" /></span>
              <div>
                <h2>
                  {role === 'user'
                    ? selectedOrder.riderName || 'Front Desk Team'
                    : selectedOrder.clientName || 'Client'}
                </h2>
                <p>{selectedOrder.category} · Order #{shortOrderId(selectedOrder.id)}</p>
              </div>
              <span className="chat-forum-shared-label">Shared order chat</span>
            </header>

            <div className="chat-forum-notice">
              {role === 'user'
                ? selectedOrder.riderName
                  ? `This shared conversation includes ${selectedOrder.riderName}, the front desk, and admin.`
                  : 'Your messages go to the front desk and admin. The assigned rider can join this same conversation once assigned.'
                : 'Messages in this conversation are shared with the client, assigned rider, front desk, and admin.'}
            </div>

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
                  <strong>Start the conversation</strong>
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
                placeholder={role === 'user'
                  ? selectedOrder.riderName
                    ? `Message ${selectedOrder.riderName} and the RME team…`
                    : 'Message the front desk about this request…'
                  : 'Write a message…'}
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
