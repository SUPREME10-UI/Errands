import { auth } from '../../firebaseConfig';
import { isDemoMode as isDemo } from '../runtimeMode';

export { isDemo };

export const getAuthHeaders = async () => {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) {
    throw new Error('You must be signed in to access this resource.');
  }
  return { Authorization: `Bearer ${token}` };
};

export const readApiJson = async (response, fallbackMessage) => {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('json')) {
    const body = await response.text();
    if (body.trimStart().startsWith('<')) {
      throw new Error('The server returned a web page instead of an API response. Restart the backend and confirm the /api proxy points to localhost:3000.');
    }
    throw new Error(body || fallbackMessage);
  }
  return response.json();
};

export const recordDemoStaffActivity = activity => {
  const demoUser = JSON.parse(localStorage.getItem('demo_user') || 'null');
  const userData = JSON.parse(localStorage.getItem('demo_user_data') || 'null');
  if (!demoUser || !userData || !['employee', 'rider'].includes(userData.role)) return;
  const profile = JSON.parse(localStorage.getItem('demo_riders') || '[]')
    .find(rider => rider.email?.toLowerCase() === demoUser.email?.toLowerCase());
  const entries = JSON.parse(localStorage.getItem('demo_staff_activity_logs') || '[]');
  entries.push({
    id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    staffUid: demoUser.uid,
    staffId: profile?.id || null,
    staffName: profile?.name || userData.name || demoUser.displayName,
    staffEmail: demoUser.email,
    staffType: userData.role,
    occurredAt: new Date().toISOString(),
    endedAt: null,
    durationSeconds: null,
    ...activity
  });
  localStorage.setItem('demo_staff_activity_logs', JSON.stringify(entries));
};
