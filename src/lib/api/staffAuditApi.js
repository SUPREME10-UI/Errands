import { isDemo, getAuthHeaders, readApiJson } from './client';

export const startStaffAuditSession = async ({ sessionId, user, userData }) => {
  if (!['employee', 'rider'].includes(userData?.role)) return;
  if (isDemo) {
    const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
    if (entries.some(entry => entry.sessionId === sessionId)) return;
    const profile = JSON.parse(localStorage.getItem('demo_riders') || '[]')
      .find(rider => rider.email?.toLowerCase() === user?.email?.toLowerCase());
    entries.push({
      id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sessionId,
      staffUid: user.uid,
      staffId: profile?.id || null,
      staffName: profile?.name || userData.name || user.displayName,
      staffEmail: user.email,
      staffType: userData.role,
      eventType: 'session',
      summary: 'Signed in',
      orderId: null,
      orderCategory: null,
      occurredAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      endedAt: null,
      durationSeconds: null
    });
    localStorage.setItem('demo_staff_activity_logs', JSON.stringify(entries));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/staff-audit/sessions', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId })
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to record staff sign-in.');
  }
};

export const touchStaffAuditSession = async sessionId => {
  if (!sessionId) return;
  if (isDemo) {
    const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
    const updated = entries.map(entry => entry.sessionId === sessionId && !entry.endedAt
      ? { ...entry, lastSeenAt: new Date().toISOString() }
      : entry);
    localStorage.setItem('demo_staff_activity_logs', JSON.stringify(updated));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/staff-audit/sessions/${encodeURIComponent(sessionId)}/heartbeat`, {
    method: 'PUT',
    headers
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to update staff session activity.');
  }
};

export const endStaffAuditSession = async sessionId => {
  if (!sessionId) return;
  if (isDemo) {
    const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
    const endedAt = new Date();
    const updated = entries.map(entry => {
      if (entry.sessionId !== sessionId || entry.endedAt) return entry;
      return {
        ...entry,
        endedAt: endedAt.toISOString(),
        durationSeconds: Math.max(0, Math.floor((endedAt.getTime() - new Date(entry.occurredAt).getTime()) / 1000))
      };
    });
    localStorage.setItem('demo_staff_activity_logs', JSON.stringify(updated));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/staff-audit/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'PUT',
    headers
  });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to record staff sign-out.');
  }
};

export const getStaffActivityLogs = async () => {
  if (isDemo) {
    const now = Date.now();
    return JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]')
      .map(entry => {
        if (entry.eventType !== 'session') return entry;
        const lastSeenAt = entry.lastSeenAt || entry.occurredAt;
        const isActive = !entry.endedAt && now - new Date(lastSeenAt).getTime() < 5 * 60 * 1000;
        const endedAt = entry.endedAt || (isActive ? null : lastSeenAt);
        const endTime = endedAt ? new Date(endedAt).getTime() : now;
        return {
          ...entry,
          endedAt,
          isActive,
          isStale: !entry.endedAt && !isActive,
          durationSeconds: entry.durationSeconds ?? Math.max(0, Math.floor((endTime - new Date(entry.occurredAt).getTime()) / 1000))
        };
      })
      .sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt));
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/staff-activity-logs', { headers });
  if (!res.ok) {
    const result = await res.json();
    throw new Error(result.error || 'Unable to load staff activity logs.');
  }
  return await res.json();
};
