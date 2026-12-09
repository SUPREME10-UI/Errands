import { isDemo, getAuthHeaders, readApiJson } from './client';

export const getUsers = async () => {
  if (isDemo) {
    const demoUsers = [
      { uid: 'demo-admin-uid', name: 'Demo Administrator', email: 'admin@demo.com', role: 'admin', phone: '+233 24 000 0000', createdAt: '2025-01-15T10:00:00Z' },
      { uid: 'demo-employee-uid', name: 'Front Desk Team', email: 'employee@demo.com', role: 'employee', phone: '+233 24 000 0001', createdAt: '2025-02-01T12:00:00Z' },
      { uid: 'demo-rider-uid', name: 'Kofi Mensah', email: 'rider@demo.com', role: 'rider', phone: '+233 24 123 4567', createdAt: '2025-02-02T12:00:00Z' },
      { uid: 'demo-user-1', name: 'Abena Osei', email: 'abena@example.com', role: 'user', phone: '+233 24 555 1234', createdAt: '2025-02-10T14:30:00Z' },
      { uid: 'demo-user-2', name: 'David Mensah', email: 'david@example.com', role: 'user', phone: '+233 20 777 9876', createdAt: '2025-02-12T09:15:00Z' },
      { uid: 'demo-user-3', name: 'Sarah Addo', email: 'sarah@example.com', role: 'user', phone: '+233 50 333 4444', createdAt: '2025-02-14T11:45:00Z' }
    ];
    const saved = localStorage.getItem('demo_users_list');
    if (!saved) {
      localStorage.setItem('demo_users_list', JSON.stringify(demoUsers));
      return demoUsers;
    }
    return JSON.parse(saved);
  }
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/users', { headers });
    if (!res.ok) throw new Error('Failed to fetch users');
    return await res.json();
  } catch (err) {
    console.error("Error fetching users:", err);
    throw err;
  }
};

export const updateUserRole = async (uid, role) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_users_list') || '[]');
    const updated = list.map(u => u.uid === uid ? { ...u, role } : u);
    localStorage.setItem('demo_users_list', JSON.stringify(updated));
    return;
  }
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/users/${uid}/role`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ role })
  });
  if (!res.ok) throw new Error('Failed to update user role');
};

export const getUserProfilePicture = async uid => {
  if (isDemo) {
    return localStorage.getItem(`demo_profile_picture_${uid}`);
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/users/${encodeURIComponent(uid)}/profile-picture`, { headers });
  if (response.status === 404 || response.status === 204) return null;
  if (!response.ok) {
    const result = await readApiJson(response, 'Unable to load your profile picture.');
    throw new Error(result.error || 'Unable to load your profile picture.');
  }

  return URL.createObjectURL(await response.blob());
};

export const updateUserProfile = async (uid, profile) => {
  if (isDemo) {
    const current = JSON.parse(localStorage.getItem('demo_user_data') || '{}');
    const updated = { ...current, ...profile };
    localStorage.setItem('demo_user_data', JSON.stringify(updated));
    return updated;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/users/${encodeURIComponent(uid)}/profile`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(profile)
  });
  const result = await readApiJson(response, 'Unable to update your account details.');
  if (!response.ok) throw new Error(result.error || 'Unable to update your account details.');
  return result;
};

export const saveUserProfilePicture = async (uid, profilePicture) => {
  if (isDemo) {
    localStorage.setItem(`demo_profile_picture_${uid}`, profilePicture);
    return;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/users/${encodeURIComponent(uid)}/profile-picture`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ profilePicture })
  });
  const result = await readApiJson(response, 'Unable to save your profile picture.');
  if (!response.ok) throw new Error(result.error || 'Unable to save your profile picture.');
};


