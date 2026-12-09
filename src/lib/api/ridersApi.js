import { isDemo, getAuthHeaders, readApiJson, recordDemoStaffActivity } from './client';

export const defaultRiders = [
  {
    id: 'employee-demo',
    name: 'Front Desk Team',
    email: 'employee@demo.com',
    phone: '+233 24 123 4567',
    status: 'active',
    staffType: 'employee'
  },
  {
    id: "rider-1",
    name: "Kofi Mensah",
    email: "rider@demo.com",
    phone: "+233 24 123 4567",
    vehicleType: "Motorcycle",
    plate: "GW-4521-23",
    color: "Black",
    status: "active",
    staffType: "rider"
  },
  {
    id: "rider-2",
    name: "Kwame Asante",
    email: "kwame@errands.com",
    phone: "+233 20 987 6543",
    vehicleType: "Van",
    plate: "GE-8902-22",
    color: "White",
    status: "active",
    staffType: "rider"
  },
  {
    id: "rider-3",
    name: "Ama Boateng",
    email: "ama@errands.com",
    phone: "+233 55 456 7890",
    vehicleType: "Car",
    plate: "GT-3312-24",
    color: "Blue",
    status: "active",
    staffType: "rider"
  }
];

export const getRiders = async () => {
  if (isDemo) {
    const existing = localStorage.getItem('demo_riders');
    if (!existing || JSON.parse(existing).length === 0) {
      localStorage.setItem('demo_riders', JSON.stringify(defaultRiders));
      return defaultRiders;
    }
    return getDemoStaffChatProfiles();
  }
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/riders', { headers });
    if (!res.ok) throw new Error('Failed to fetch riders');
    return await res.json();
  } catch (error) {
    console.error("Error fetching riders:", error);
    throw error;
  }
};

export const getRiderProfilePicture = async id => {
  if (isDemo) {
    const riders = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    return riders.find(rider => rider.id === id)?.profilePicture || null;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/riders/${encodeURIComponent(id)}/profile-picture`, { headers });
  if (response.status === 404 || response.status === 204) return null;
  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error || 'Unable to load the staff profile picture.');
  }

  return URL.createObjectURL(await response.blob());
};

export const saveRider = async (rider) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    if (rider.id) {
      const idx = list.findIndex(r => r.id === rider.id);
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          ...rider,
          profilePicture: rider.profilePicture || list[idx].profilePicture || ''
        };
      }
      else list.push(rider);
    } else {
      rider.id = `rider-${Date.now()}`;
      list.push(rider);
    }
    localStorage.setItem('demo_riders', JSON.stringify(list));
    return rider;
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/riders', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(rider)
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Failed to save staff profile.');
  return result;
};

export const sendStaffPasswordSetupLink = async (id) => {
  if (isDemo) return { loginInvitationSent: false };

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/riders/${encodeURIComponent(id)}/password-setup`, {
    method: 'POST',
    headers
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || 'Failed to send the password setup link.');
  return result;
};

export const updateRiderAvailability = async (id, status) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    const previous = list.find(rider => rider.id === id);
    const updated = list.map(rider => rider.id === id ? { ...rider, status } : rider);
    localStorage.setItem('demo_riders', JSON.stringify(updated));
    if (previous && previous.status !== status) {
      recordDemoStaffActivity({
        eventType: status === 'active' ? 'duty_started' : 'duty_ended',
        summary: status === 'active' ? 'Went on duty' : 'Went off duty'
      });
    }
    return updated.find(rider => rider.id === id);
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/riders/${encodeURIComponent(id)}/availability`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  if (!res.ok) throw new Error('Failed to update courier availability');
  return await res.json();
};

export const deleteRider = async (id) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_riders') || '[]');
    localStorage.setItem('demo_riders', JSON.stringify(list.filter(r => r.id !== id)));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/riders/${id}`, {
    method: 'DELETE',
    headers
  });
  if (!res.ok) throw new Error('Failed to delete rider');
};

