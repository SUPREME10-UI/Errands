import { useState, useEffect, useCallback } from 'react';
import {
  getContactMessages,
  updateContactStatus,
  deleteContactMessage
} from '../../lib/api/contactsApi';
import { Icon, ConfirmDialog } from './AdminShared';

export default function ContactTab({ triggerToast, setBadgeCount }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [filterStatus, setFilterStatus] = useState('All');

  const loadMessages = useCallback(async () => {
    try {
      const list = await getContactMessages();
      setMessages(list);
      setBadgeCount(list.filter(m => m.status === 'unread' || !m.status).length);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [setBadgeCount]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  const markStatus = async (id, status) => {
    try {
      await updateContactStatus(id, status);
      setMessages(prev => prev.map(m => m.id === id ? { ...m, status } : m));
      if (selected?.id === id) setSelected(m => ({ ...m, status }));
      triggerToast(`Marked as ${status}.`, 'success');
      loadMessages();
    } catch {
      triggerToast('Failed to update ticket.', 'danger');
    }
  };

  const handleDelete = async id => {
    try {
      await deleteContactMessage(id);
      triggerToast('Ticket deleted.', 'info');
      if (selected?.id === id) setSelected(null);
      setConfirmDelete(null);
      loadMessages();
    } catch {
      triggerToast('Failed to delete ticket.', 'danger');
    }
  };

  const openTicket = async msg => {
    setSelected(msg);
    if (!msg.status || msg.status === 'unread') {
      await markStatus(msg.id, 'read');
    }
  };

  const filtered = messages.filter(m => {
    if (filterStatus === 'All') return true;
    if (filterStatus === 'Unread') return !m.status || m.status === 'unread';
    return m.status === filterStatus.toLowerCase();
  });

  const unreadCount = messages.filter(m => !m.status || m.status === 'unread').length;

  const statusBadge = status => {
    if (!status || status === 'unread') return <span className="badge badge-unread">Unread</span>;
    if (status === 'read') return <span className="badge badge-read">Read</span>;
    if (status === 'published') return <span className="badge badge-read">Published</span>;
    if (status === 'archived') return <span className="badge badge-archived">Archived</span>;
    return null;
  };

  const isSelectedTestimonial = selected?.subject?.startsWith('Client testimonial');
  const legacyRating = selected?.subject?.match(/^Client testimonial - ([1-5])\/5 stars$/);
  const selectedRating = Number(selected?.rating) || (legacyRating ? Number(legacyRating[1]) : 0);

  const initials = name => (name || '?').split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);

  const formatDate = dt => {
    if (!dt) return '—';
    return new Date(dt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      <div className="admin-stats-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        <div className="admin-stat-card">
          <span className="stat-label">Total Tickets</span>
          <span className="stat-value">{messages.length}</span>
        </div>
        <div className="admin-stat-card danger">
          <span className="stat-label">Unread</span>
          <span className="stat-value">{unreadCount}</span>
        </div>
        <div className="admin-stat-card success">
          <span className="stat-label">Read</span>
          <span className="stat-value">{messages.filter(m => m.status === 'read').length}</span>
        </div>
        <div className="admin-stat-card success">
          <span className="stat-label">Published Reviews</span>
          <span className="stat-value">{messages.filter(m => m.status === 'published').length}</span>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">Archived</span>
          <span className="stat-value" style={{ color: 'var(--text-muted)' }}>{messages.filter(m => m.status === 'archived').length}</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 380px' : '1fr', gap: '1.25rem', alignItems: 'start' }}>
        <div className="admin-card">
          <div className="admin-card-header">
            <h2>Inbox {unreadCount > 0 && <span className="badge badge-unread" style={{ marginLeft: '0.5rem' }}>{unreadCount} new</span>}</h2>
            <div className="admin-filter-row">
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="admin-filter-select" style={{ minWidth: '150px' }}>
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All</SelectItem>
                  <SelectItem value="Unread">Unread</SelectItem>
                  <SelectItem value="Read">Read</SelectItem>
                  <SelectItem value="Published">Published</SelectItem>
                  <SelectItem value="Archived">Archived</SelectItem>
                </SelectContent>
              </Select>
              <button className="btn btn-secondary btn-sm" onClick={loadMessages}><Icon name="Refresh" size={14} /></button>
            </div>
          </div>

          {loading ? (
            <div className="admin-empty"><p>Loading tickets…</p></div>
          ) : filtered.length === 0 ? (
            <div className="admin-empty">
              <div className="admin-empty-icon"><Icon name="Mail" size={24} /></div>
              <h3>No messages yet</h3>
              <p>Contact form submissions will appear here.</p>
            </div>
          ) : (
            <div className="ticket-list">
              {filtered.map(msg => (
                <div
                  key={msg.id}
                  className={`ticket-item ${(!msg.status || msg.status === 'unread') ? 'unread' : ''} ${selected?.id === msg.id ? 'active' : ''}`}
                  style={selected?.id === msg.id ? { background: 'rgba(0,82,255,0.06)' } : {}}
                  onClick={() => openTicket(msg)}
                >
                  <div className="ticket-avatar">{initials(msg.name)}</div>
                  <div className="ticket-body">
                    <div className="ticket-sender">{msg.name || 'Anonymous'}</div>
                    <div className="ticket-preview">{msg.subject ? `${msg.subject} — ` : ''}{msg.message}</div>
                  </div>
                  <div className="ticket-meta">
                    <div className="ticket-date">{formatDate(msg.createdAt)}</div>
                    {statusBadge(msg.status)}
                  </div>
                  <div className="action-group" onClick={e => e.stopPropagation()}>
                    {(!msg.status || msg.status === 'unread') && (
                      <button className="btn-icon" title="Mark as read" onClick={() => markStatus(msg.id, 'read')}><Icon name="Check" size={13} /></button>
                    )}
                    <button className="btn-icon" title="Archive" onClick={() => markStatus(msg.id, 'archived')}><Icon name="Archive" size={13} /></button>
                    <button className="btn-icon danger" title="Delete" onClick={() => setConfirmDelete(msg.id)}><Icon name="Trash" size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selected && (
          <div className="admin-card" style={{ position: 'sticky', top: 'calc(var(--header-height) + 1rem)' }}>
            <div className="admin-card-header" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: '0.95rem' }}>Message Detail</h2>
              <button className="btn-icon" onClick={() => setSelected(null)}><Icon name="X" size={14} /></button>
            </div>
            <div style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div className="ticket-avatar" style={{ width: 48, height: 48, fontSize: '1.1rem' }}>{initials(selected.name)}</div>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{selected.name}</div>
                  <a href={`mailto:${selected.email}`} style={{ fontSize: '0.82rem', color: 'var(--secondary)', textDecoration: 'none' }}>{selected.email}</a>
                  {selected.phone && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{selected.phone}</div>}
                </div>
              </div>

              {selected.subject && (
                <div style={{ marginBottom: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Subject</div>
                  <div style={{ fontWeight: 600, color: 'var(--primary)' }}>{selected.subject}</div>
                </div>
              )}

              {isSelectedTestimonial && selectedRating > 0 && (
                <div role="img" style={{ marginBottom: '0.75rem', color: '#f4b740', fontSize: '1.1rem' }} aria-label={`${selectedRating} out of 5 stars`}>
                  {'★'.repeat(selectedRating)}{'☆'.repeat(5 - selectedRating)}
                  <span style={{ marginLeft: '0.5rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>{selectedRating}/5</span>
                </div>
              )}

              {(selected.country || selected.serviceCategory || selected.preferredDate || selected.location || selected.preferredContact) && (
                <div style={{ marginBottom: '1rem', fontSize: '0.85rem', color: 'var(--text-main)' }}>
                  {selected.country && <p><strong>Country of residence:</strong> {selected.country}</p>}
                  {selected.serviceCategory && <p><strong>Service category:</strong> {selected.serviceCategory}</p>}
                  {selected.preferredDate && <p><strong>Preferred date:</strong> {selected.preferredDate}</p>}
                  {selected.location && <p><strong>Assignment location:</strong> {selected.location}</p>}
                  {selected.preferredContact && <p><strong>Preferred contact:</strong> {selected.preferredContact}</p>}
                  <p><strong>Privacy consent:</strong> {selected.privacyConsent ? 'Yes' : 'No'}</p>
                </div>
              )}

              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Message</div>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-main)', lineHeight: 1.7, margin: 0, padding: '1rem', background: 'var(--bg-light)', borderRadius: 'var(--radius-sm)', whiteSpace: 'pre-wrap' }}>
                  {selected.message}
                </p>
              </div>

              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '1.25rem' }}>
                Received: {formatDate(selected.createdAt)}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {isSelectedTestimonial && selected.status !== 'published' && selected.privacyConsent && (
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => markStatus(selected.id, 'published')}>
                    Publish testimonial
                  </button>
                )}
                {isSelectedTestimonial && selected.status !== 'published' && !selected.privacyConsent && (
                  <p style={{ color: 'var(--danger)', fontSize: '0.78rem', margin: 0 }}>
                    This testimonial cannot be published without permission.
                  </p>
                )}
                {isSelectedTestimonial && selected.status === 'published' && (
                  <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => markStatus(selected.id, 'read')}>
                    Remove from public testimonials
                  </button>
                )}
                <a href={`mailto:${selected.email}?subject=Re: ${selected.subject || 'Your Enquiry'}`} className="btn btn-primary" style={{ width: '100%' }}>
                  Reply via Email
                </a>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {selected.status !== 'published' && (
                    <button className="btn btn-success" style={{ flex: 1 }} onClick={() => markStatus(selected.id, 'read')}>
                      <Icon name="Check" size={14} /> Mark Read
                    </button>
                  )}
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => markStatus(selected.id, 'archived')}>
                    <Icon name="Archive" size={14} /> Archive
                  </button>
                  <button className="btn btn-danger" onClick={() => setConfirmDelete(selected.id)}>
                    <Icon name="Trash" size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        message="This contact message will be permanently deleted."
        onConfirm={() => handleDelete(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
}
