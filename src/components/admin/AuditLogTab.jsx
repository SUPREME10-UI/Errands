import { useState, useEffect, useCallback } from 'react';
import { getStaffActivityLogs } from '../../lib/api/staffAuditApi';
import { Icon } from './AdminShared';

function formatAuditDuration(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return '—';
  const totalMinutes = Math.floor(Number(seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m`;
  return `${Math.max(0, Number(seconds))}s`;
}

export default function AuditLogTab() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [staffType, setStaffType] = useState('all');

  const loadLogs = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      setLogs(await getStaffActivityLogs());
      setLoadError('');
    } catch (error) {
      console.error('Unable to load staff activity log:', error);
      setLoadError(error.message || 'Staff activity could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs(true);
    const intervalId = window.setInterval(() => loadLogs(), 30000);
    return () => window.clearInterval(intervalId);
  }, [loadLogs]);

  const filteredLogs = logs.filter(log => {
    const matchesType = staffType === 'all' || log.staffType === staffType;
    const query = search.trim().toLowerCase();
    const searchableText = [
      log.staffName,
      log.staffEmail,
      log.staffType,
      log.summary,
      log.orderId,
      log.orderCategory
    ].join(' ').toLowerCase();
    return matchesType && (!query || searchableText.includes(query));
  });
  const activeSessions = logs.filter(log => log.eventType === 'session' && log.isActive).length;
  const completedDeliveries = logs.filter(log => log.eventType === 'delivery_completed').length;
  const staffCount = new Set(logs.map(log => log.staffUid)).size;

  return (
    <>
      <div className="admin-stats-row staff-audit-stats">
        <div className="admin-stat-card"><div className="stat-label">Staff recorded</div><div className="stat-value">{staffCount}</div></div>
        <div className="admin-stat-card"><div className="stat-label">Active sessions</div><div className="stat-value">{activeSessions}</div></div>
        <div className="admin-stat-card"><div className="stat-label">Deliveries completed</div><div className="stat-value">{completedDeliveries}</div></div>
        <div className="admin-stat-card"><div className="stat-label">Recorded activities</div><div className="stat-value">{logs.length}</div></div>
      </div>

      <section className="admin-card staff-audit-card">
        <div className="admin-card-header staff-audit-toolbar">
          <div>
            <h2>Employee & rider activity</h2>
            <p>Sign-in sessions, duty changes, dispatch assignments and delivery progress.</p>
          </div>
          <div className="staff-audit-filters">
            <input
              className="admin-search"
              type="search"
              placeholder="Search staff or activity…"
              aria-label="Search staff activity"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
            <select
              className="form-select"
              aria-label="Filter by staff type"
              value={staffType}
              onChange={event => setStaffType(event.target.value)}
            >
              <option value="all">All staff</option>
              <option value="employee">Front desk</option>
              <option value="rider">Riders</option>
            </select>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadLogs(true)} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        {loadError && <p className="staff-audit-error" role="alert">{loadError}</p>}
        <div className="admin-table-wrap">
          <table className="admin-table staff-audit-table">
            <thead>
              <tr><th>Staff member</th><th>Type</th><th>Activity</th><th>Work item</th><th>Time</th><th>Duration</th></tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 ? (
                <tr><td colSpan="6" className="staff-audit-empty">Loading staff activity…</td></tr>
              ) : filteredLogs.map(log => (
                <tr key={log.id || `${log.staffUid}-${log.eventType}-${log.occurredAt}`}>
                  <td><strong>{log.staffName || 'Staff member'}</strong><br /><small>{log.staffEmail || ''}</small></td>
                  <td><span className={`staff-audit-type ${log.staffType}`}>{log.staffType === 'employee' ? 'Front desk' : 'Rider'}</span></td>
                  <td>
                    <strong>{log.summary}</strong>
                    {log.eventType === 'session' && (
                      <small className="staff-audit-session-state">
                        {log.isActive ? 'Session active' : log.isStale ? 'Inactive · no recent activity' : 'Signed out'}
                      </small>
                    )}
                  </td>
                  <td>{log.orderId ? <><strong>#{String(log.orderId).replace(/^order-/i, '').slice(0, 8)}</strong><br /><small>{log.orderCategory || 'Delivery'}</small></> : '—'}</td>
                  <td>
                    {log.occurredAt ? new Date(log.occurredAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                    {log.endedAt && (
                      <small className="staff-audit-session-state">
                        {log.isStale ? 'Last active ' : 'Signed out '}
                        {new Date(log.endedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                      </small>
                    )}
                  </td>
                  <td>{formatAuditDuration(log.durationSeconds)}</td>
                </tr>
              ))}
              {!loading && !loadError && filteredLogs.length === 0 && (
                <tr><td colSpan="6" className="staff-audit-empty">
                  {logs.length ? 'No activity matches those filters.' : 'No staff activity has been recorded yet. Staff sign-ins and work actions will appear here.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="staff-audit-note">Delivery duration is measured from “Start delivery” to “Mark delivered”. Sign-out is recorded when staff sign out; sessions with no activity for 5 minutes are shown as inactive and timed to their last heartbeat.</p>
      </section>
    </>
  );
}
