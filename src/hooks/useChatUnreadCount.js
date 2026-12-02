import { useCallback, useEffect, useRef, useState } from 'react';
import { getLatestChatMessages } from '../lib/dbHelper';

const senderTypes = {
  user: 'client',
  rider: 'courier',
  employee: 'frontdesk',
  admin: 'admin',
};

const readMarkers = key => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      initialized: Boolean(stored.initialized),
      byOrder: stored.byOrder && typeof stored.byOrder === 'object' ? stored.byOrder : {},
    };
  } catch (error) {
    console.error('Unable to read Chat Forum notification state:', error);
    return { initialized: false, byOrder: {} };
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
  const storageKey = accountId ? `chat-forum-read-v1:${role}:${accountId}` : '';

  const refreshUnreadCount = useCallback(async () => {
    if (!storageKey) return;

    try {
      const latestMessages = await getLatestChatMessages();
      latestMessagesRef.current = latestMessages;
      const markers = readMarkers(storageKey);

      latestMessages.forEach(message => {
        const orderId = String(message.orderId);
        if (!Object.prototype.hasOwnProperty.call(markers.byOrder, orderId)) {
          markers.byOrder[orderId] = markers.initialized ? null : message.id || null;
        } else if (message.id && markers.byOrder[orderId] !== message.id && message.senderType === ownSenderType) {
          markers.byOrder[orderId] = message.id;
        }
      });

      markers.initialized = true;
      saveMarkers(storageKey, markers);

      const count = latestMessages.reduce((total, message) => {
        const lastSeenId = markers.byOrder[String(message.orderId)];
        return total + (message.id && message.id !== lastSeenId && message.senderType !== ownSenderType ? 1 : 0);
      }, 0);
      setUnreadCount(count);
    } catch (error) {
      console.error('Unable to check unread Chat Forum messages:', error);
    }
  }, [ownSenderType, storageKey]);

  const markConversationRead = useCallback((orderId, messageId) => {
    if (!storageKey || !orderId || !messageId) return;
    const markers = readMarkers(storageKey);
    if (markers.byOrder[String(orderId)] === messageId) return;
    markers.byOrder[String(orderId)] = messageId;
    latestMessagesRef.current = latestMessagesRef.current.map(message => (
      String(message.orderId) === String(orderId) ? { ...message, id: messageId } : message
    ));
    saveMarkers(storageKey, markers, true);

    const count = latestMessagesRef.current.reduce((total, message) => {
      const lastSeenId = markers.byOrder[String(message.orderId)];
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
