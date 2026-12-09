import { isDemo, getAuthHeaders, readApiJson } from './client';
import { chatChannels } from '../chatAuthorization';
import { defaultOrders } from './ordersApi';
import { defaultRiders } from './ridersApi';

const getDemoChatStorageKey = (orderId, channel) => `demo_chat_${orderId}_${channel}`;

const getDemoChatMessages = (orderId, channel) => {
  const storageKey = getDemoChatStorageKey(orderId, channel);
  const channelMessages = localStorage.getItem(storageKey);
  if (channelMessages !== null) return JSON.parse(channelMessages);

  const legacyMessages = localStorage.getItem(`demo_chat_${orderId}`);
  if (legacyMessages === null) return [];

  const migratedMessages = JSON.parse(legacyMessages).filter(message => {
    const messageChannel = message.channel
      || (message.senderType === 'courier' ? chatChannels.RIDER : chatChannels.FRONT_DESK);
    return messageChannel === channel;
  });
  localStorage.setItem(storageKey, JSON.stringify(migratedMessages));
  return migratedMessages;
};

const getDemoStaffChatProfiles = () => {
  const saved = localStorage.getItem('demo_riders');
  const profiles = saved ? JSON.parse(saved) : defaultRiders;
  const demoEmployee = defaultRiders.find(profile => profile.staffType === 'employee');
  if (saved && demoEmployee && !profiles.some(profile => profile.email?.toLowerCase() === demoEmployee.email)) {
    profiles.push(demoEmployee);
    localStorage.setItem('demo_riders', JSON.stringify(profiles));
  }
  return profiles;
};

const getDemoStaffChatProfile = staffId => {
  const profiles = getDemoStaffChatProfiles();
  if (staffId !== 'me') return profiles.find(profile => String(profile.id) === String(staffId));

  const currentUser = JSON.parse(localStorage.getItem('demo_user') || 'null');
  const userData = JSON.parse(localStorage.getItem('demo_user_data') || 'null');
  return profiles.find(profile => (
    profile.email?.toLowerCase() === currentUser?.email?.toLowerCase()
    && profile.staffType === userData?.role
  ));
};

const getDemoStaffChatStorageKey = staffId => `demo_staff_chat_${staffId}`;

export const getStaffDirectMessages = async staffId => {
  if (isDemo) {
    const profile = getDemoStaffChatProfile(staffId);
    if (!profile) throw new Error('Staff profile is not linked to this account.');
    return {
      staffId: profile.id,
      messages: JSON.parse(localStorage.getItem(getDemoStaffChatStorageKey(profile.id)) || '[]'),
    };
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/staff-chats/${encodeURIComponent(staffId)}/messages`, { headers });
  if (!response.ok) {
    const result = await readApiJson(response, 'Failed to fetch staff messages');
    throw new Error(result.error || 'Failed to fetch staff messages');
  }
  return response.json();
};

export const sendStaffDirectMessage = async (staffId, text, senderName, senderType) => {
  if (isDemo) {
    const profile = getDemoStaffChatProfile(staffId);
    if (!profile) throw new Error('Staff profile is not linked to this account.');
    const storageKey = getDemoStaffChatStorageKey(profile.id);
    const messages = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const message = {
      id: `staffmsg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      staffId: profile.id,
      text,
      senderName,
      senderType,
      createdAt: new Date().toISOString(),
    };
    messages.push(message);
    localStorage.setItem(storageKey, JSON.stringify(messages));
    return message;
  }

  const headers = await getAuthHeaders();
  const response = await fetch(`/api/staff-chats/${encodeURIComponent(staffId)}/messages`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) {
    const result = await readApiJson(response, 'Failed to send staff message');
    throw new Error(result.error || 'Failed to send staff message');
  }
  return response.json();
};

export const sendMessage = async (orderId, text, senderName, senderType, channel = chatChannels.FRONT_DESK) => {
  const payload = {
    text,
    senderName,
    senderType, // Demo-only; production derives the sender type from the authenticated account.
    channel,
    createdAt: new Date().toISOString()
  };

  if (isDemo) {
    const messages = getDemoChatMessages(orderId, channel);
    messages.push({ id: `msg-${Date.now()}`, ...payload });
    localStorage.setItem(getDemoChatStorageKey(orderId, channel), JSON.stringify(messages));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/orders/${orderId}/messages`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, channel })
  });
  if (!res.ok) throw new Error('Failed to send message');
};

export const getMessages = async (orderId, channel = chatChannels.FRONT_DESK) => {
  if (isDemo) {
    return getDemoChatMessages(orderId, channel);
  }
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/orders/${orderId}/messages?channel=${encodeURIComponent(channel)}`, { headers });
    if (!res.ok) throw new Error('Failed to fetch messages');
    return await res.json();
  } catch (error) {
    console.error("Error fetching messages:", error);
    throw error;
  }
};

export const getLatestChatMessages = async () => {
  if (isDemo) {
    const orders = await getOrders();
    const orderMessages = orders.flatMap(order => {
      const channels = order.riderId
        ? [
            chatChannels.FRONT_DESK,
            chatChannels.RIDER,
            chatChannels.ADMIN_FRONT_DESK,
            chatChannels.ADMIN_RIDER,
          ]
        : [chatChannels.FRONT_DESK, chatChannels.ADMIN_FRONT_DESK];
      return channels.map(channel => {
        const messages = getDemoChatMessages(order.id, channel);
        const sortedMessages = messages.slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        const latest = sortedMessages[sortedMessages.length - 1];
        return {
          orderId: order.id,
          channel,
          id: latest?.id || null,
          senderType: latest?.senderType || null,
          createdAt: latest?.createdAt || null,
        };
      });
    });
    const currentUser = JSON.parse(localStorage.getItem('demo_user') || 'null');
    const userData = JSON.parse(localStorage.getItem('demo_user_data') || 'null');
    const staffProfiles = getDemoStaffChatProfiles();
    const visibleProfiles = userData?.role === 'admin'
      ? staffProfiles.filter(profile => ['employee', 'rider'].includes(profile.staffType))
      : ['employee', 'rider'].includes(userData?.role)
        ? staffProfiles.filter(profile => (
            profile.staffType === userData.role
            && profile.email?.toLowerCase() === currentUser?.email?.toLowerCase()
          ))
        : [];
    const staffMessages = visibleProfiles.map(profile => {
      const messages = JSON.parse(localStorage.getItem(getDemoStaffChatStorageKey(profile.id)) || '[]');
      const latest = messages[messages.length - 1];
      return {
        orderId: profile.id,
        staffId: profile.id,
        channel: chatChannels.STAFF_DIRECT,
        id: latest?.id || null,
        senderType: latest?.senderType || null,
        createdAt: latest?.createdAt || null,
      };
    });
    return [...orderMessages, ...staffMessages];
  }

  const headers = await getAuthHeaders();
  const response = await fetch('/api/chat/latest', { headers });
  if (!response.ok) throw new Error('Failed to fetch latest chat messages');
  const [orderMessages, staffMessagesResponse] = await Promise.all([
    response.json(),
    fetch('/api/staff-chats/latest', { headers }),
  ]);
  if (!staffMessagesResponse.ok) {
    const result = await readApiJson(staffMessagesResponse, 'Failed to fetch latest staff messages');
    throw new Error(result.error || 'Failed to fetch latest staff messages');
  }
  const staffMessages = await staffMessagesResponse.json();
  return [...orderMessages, ...staffMessages];
};

