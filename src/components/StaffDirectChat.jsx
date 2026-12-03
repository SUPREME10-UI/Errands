import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock3, MessageCircle, Send, UserRound } from 'lucide-react';
import { getStaffDirectMessages, sendStaffDirectMessage } from '../lib/dbHelper';
import { chatChannels } from '../lib/chatAuthorization';
import './chat-forum.css';

const senderTypes = {
  admin: 'admin',
  employee: 'frontdesk',
  rider: 'courier',
};

const senderLabels = {
  admin: 'Admin',
  frontdesk: 'Front Desk',
  courier: 'Rider',
};

export default function StaffDirectChat({
  role,
  staff,
  displayName,
  onConversationRead,
  compact = false,
}) {
  const [messages, setMessages] = useState([]);
  const [staffId, setStaffId] = useState(staff?.id || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesRef = useRef(null);
  const ownSenderType = senderTypes[role];
  const requestStaffId = role === 'admin' ? staff?.id : 'me';

  const refreshMessages = useCallback(async () => {
    if (!requestStaffId) return;
    try {
      const result = await getStaffDirectMessages(requestStaffId);
      setStaffId(result.staffId);
      setMessages(result.messages);
      setError('');
      const latest = result.messages[result.messages.length - 1];
      if (latest) onConversationRead?.(result.staffId, chatChannels.STAFF_DIRECT, latest.id);
    } catch (loadError) {
      console.error('Unable to load direct staff chat:', loadError);
      setError('Messages could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [onConversationRead, requestStaffId]);

  useEffect(() => {
    refreshMessages();
    const intervalId = window.setInterval(refreshMessages, 4000);
    return () => window.clearInterval(intervalId);
  }, [refreshMessages]);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async event => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !requestStaffId || sending) return;

    setSending(true);
    try {
      await sendStaffDirectMessage(requestStaffId, text, displayName, ownSenderType);
      setDraft('');
      await refreshMessages();
    } catch (sendError) {
      console.error('Unable to send direct staff message:', sendError);
      setError('Your message could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const otherPerson = role === 'admin'
    ? staff?.name || 'Staff member'
    : 'Admin';

  return (
    <section
      className={`chat-forum staff-direct-chat${compact ? ' is-compact' : ''}`}
      aria-label={`Private chat with ${otherPerson}`}
    >
      <aside className="chat-forum-list">
        <div className="chat-forum-list-header">
          <div>
            <h2>Direct staff chat</h2>
            <span>Private conversation</span>
          </div>
          <MessageCircle size={21} aria-hidden="true" />
        </div>
        <div className="staff-direct-chat-person">
          <span className="chat-forum-order-icon"><UserRound size={18} aria-hidden="true" /></span>
          <span>
            <strong>{otherPerson}</strong>
            <small>{role === 'admin' ? (staff?.staffType === 'employee' ? 'Front Desk' : 'Rider') : 'Administrator'}</small>
          </span>
        </div>
      </aside>

      <div className="chat-forum-thread">
        <header className="chat-forum-thread-header">
          <span className="chat-forum-thread-avatar"><MessageCircle size={20} aria-hidden="true" /></span>
          <div>
            <h2>{otherPerson}</h2>
            <p>{role === 'admin' ? 'Direct staff conversation' : 'Direct conversation with Admin'}</p>
          </div>
          <span className="chat-forum-shared-label">Private chat</span>
        </header>

        <div className="chat-forum-notice">
          Only Admin and this staff member can see this conversation.
        </div>

        <div className="chat-forum-messages" ref={messagesRef} aria-live="polite">
          {loading ? (
            <p className="chat-forum-thread-state">Loading messages…</p>
          ) : error ? (
            <div className="chat-forum-thread-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={refreshMessages}>Retry</button>
            </div>
          ) : messages.length === 0 ? (
            <div className="chat-forum-empty-thread">
              <MessageCircle size={28} aria-hidden="true" />
              <strong>Start a private conversation</strong>
              <span>Messages here are not attached to a task.</span>
            </div>
          ) : messages.map(message => (
            <article
              key={message.id}
              className={`chat-forum-message${message.senderType === ownSenderType ? ' is-mine' : ''}`}
            >
              <span>{message.senderName || senderLabels[message.senderType] || 'Staff'}</span>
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
            placeholder={`Message ${otherPerson}…`}
            aria-label={`Message ${otherPerson}`}
            maxLength={2000}
            rows={1}
          />
          <button type="submit" disabled={!draft.trim() || sending || !staffId && role === 'admin'}>
            <span>{sending ? 'Sending…' : 'Send'}</span>
            <Send size={16} aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}
