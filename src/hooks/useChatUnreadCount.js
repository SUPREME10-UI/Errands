import { useCallback, useEffect, useRef, useState } from 'react';
import { getLatestChatMessages } from '../lib/dbHelper';
import { chatChannels } from '../lib/chatAuthorization';

const senderTypes = {
  user: 'client',
  rider: 'courier',
  employee: 'frontdesk',
  admin: 'admin',
};

const channelsByRole = {
  user: [chatChannels.FRONT_DESK, chatChannels.RIDER],
  rider: [chatChannels.RIDER, chatChannels.ADMIN_RIDER, chatChannels.STAFF_DIRECT],
  employee: [chatChannels.FRONT_DESK, chatChannels.ADMIN_FRONT_DESK, chatChannels.STAFF_DIRECT],
  admin: [chatChannels.ADMIN_FRONT_DESK, chatChannels.ADMIN_RIDER, chatChannels.STAFF_DIRECT],
};

const readMarkers = key => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      initialized: Boolean(stored.initialized),
      byConversation: stored.byConversation && typeof stored.byConversation === 'object'
        ? stored.byConversation
        : {},
    };
  } catch (error) {
    console.error('Unable to read Chat Forum notification state:', error);
    return { initialized: false, byConversation: {} };
  }
};

const saveMarkers = (key, markers, notify = false) => {
  try {
    const serialized = JSON.stringify(markers);
    if (localStorage.getItem(key) === serialized) return;
    localStorage.setItem(key, serialized);
    if (notify) window.dispatchEvent(new Event('chat-forum-read-state'));
  } catch (error) {
    console.error('Unable to save Chat Forum notification state:', error);
  }
};

export default function useChatUnreadCount(role, accountId) {
  const [unreadCount, setUnreadCount] = useState(0);
  const latestMessagesRef = useRef([]);
  const ownSenderType = senderTypes[role];
  const storageKey = accountId ? `chat-forum-read-v2:${role}:${accountId}` : '';

  const refreshUnreadCount = useCallback(async () => {
    if (!storageKey) return;

    try {
      const allowedChannels = channelsByRole[role] || [];
      const latestMessages = (await getLatestChatMessages()).filter(message => (
        allowedChannels.includes(message.channel || chatChannels.FRONT_DESK)
      ));
      latestMessagesRef.current = latestMessages;
      const markers = readMarkers(storageKey);

      latestMessages.forEach(message => {
        const key = `${message.orderId}:${message.channel || chatChannels.FRONT_DESK}`;
        if (!Object.prototype.hasOwnProperty.call(markers.byConversation, key)) {
          markers.byConversation[key] = markers.initialized ? null : message.id || null;
        } else if (
          message.id
          && markers.byConversation[key] !== message.id
          && message.senderType === ownSenderType
        ) {
          markers.byConversation[key] = message.id;
        }
      });

      markers.initialized = true;
      saveMarkers(storageKey, markers);

      const count = latestMessages.reduce((total, message) => {
        const key = `${message.orderId}:${message.channel || chatChannels.FRONT_DESK}`;
        const lastSeenId = markers.byConversation[key];
        return total + (message.id && message.id !== lastSeenId && message.senderType !== ownSenderType ? 1 : 0);
      }, 0);
      setUnreadCount(count);
    } catch (error) {
      console.error('Unable to check unread Chat Forum messages:', error);
    }
  }, [ownSenderType, storageKey]);

  const markConversationRead = useCallback((orderId, channel, messageId) => {
    if (!storageKey || !orderId || !messageId) return;
    const markers = readMarkers(storageKey);
    const key = `${orderId}:${channel || chatChannels.FRONT_DESK}`;
    if (markers.byConversation[key] === messageId) return;
    markers.byConversation[key] = messageId;
    latestMessagesRef.current = latestMessagesRef.current.map(message => (
      String(message.orderId) === String(orderId)
        && (message.channel || chatChannels.FRONT_DESK) === (channel || chatChannels.FRONT_DESK)
        ? { ...message, id: messageId }
        : message
    ));
    saveMarkers(storageKey, markers, true);

    const count = latestMessagesRef.current.reduce((total, message) => {
      const key = `${message.orderId}:${message.channel || chatChannels.FRONT_DESK}`;
      const lastSeenId = markers.byConversation[key];
      return total + (message.id && message.id !== lastSeenId && message.senderType !== ownSenderType ? 1 : 0);
    }, 0);
    setUnreadCount(count);
  }, [ownSenderType, storageKey]);

  useEffect(() => {
    if (!storageKey) return undefined;
    refreshUnreadCount();
    const intervalId = window.setInterval(refreshUnreadCount, 10000);
    const refreshFromOtherTab = event => {
      if (event.key === storageKey || event.type === 'chat-forum-read-state') refreshUnreadCount();
    };
    window.addEventListener('storage', refreshFromOtherTab);
    window.addEventListener('chat-forum-read-state', refreshFromOtherTab);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('storage', refreshFromOtherTab);
      window.removeEventListener('chat-forum-read-state', refreshFromOtherTab);
    };
  }, [refreshUnreadCount, storageKey]);

  return { unreadCount, markConversationRead };
}
