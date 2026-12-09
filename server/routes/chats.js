import express from 'express';
import { randomUUID } from 'node:crypto';
import { COLLECTIONS, getDb, toMillis } from '../config/db.js';
import { limiter } from '../middleware/rateLimits.js';
import {
  verifyFirebaseToken,
  requireAuthenticatedAccount,
  getLinkedRiderProfile,
  getStaffDirectChatProfile
} from '../middleware/auth.js';
import { handleError } from '../middleware/validation.js';
import { canAccessChatChannel, chatChannels } from '../../src/lib/chatAuthorization.js';

const router = express.Router();

const isNewerMessage = (candidate, current) => {
  if (!current) return true;
  const cMs = toMillis(candidate.createdAt);
  const curMs = toMillis(current.createdAt);
  if (cMs !== curMs) return cMs > curMs;
  return String(candidate.id) > String(current.id);
};

router.get('/api/staff-chats/latest', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    if (req.account.role === 'user') return res.json([]);
    const firestore = getDb();

    let staffIds = [];
    if (['employee', 'rider'].includes(req.account.role)) {
      const profile = await getStaffDirectChatProfile(req, 'me');
      if (!profile) {
        return res.status(403).json({ error: 'A linked staff profile is required to access direct staff chats.' });
      }
      staffIds = [profile.id];
    } else {
      const ridersSnap = await firestore.collection(COLLECTIONS.RIDERS).get();
      staffIds = ridersSnap.docs
        .filter(doc => ['employee', 'rider'].includes(doc.data().staffType || 'rider'))
        .map(doc => doc.id);
    }

    const latestByStaff = new Map();
    if (staffIds.length === 1) {
      const msgSnap = await firestore
        .collection(COLLECTIONS.STAFF_CHAT_MESSAGES)
        .where('staffId', '==', staffIds[0])
        .get();
      msgSnap.docs.forEach(doc => {
        const msg = { id: doc.id, ...doc.data() };
        if (isNewerMessage(msg, latestByStaff.get(msg.staffId))) {
          latestByStaff.set(msg.staffId, msg);
        }
      });
    } else if (staffIds.length > 1) {
      const msgSnap = await firestore.collection(COLLECTIONS.STAFF_CHAT_MESSAGES).get();
      const allowedSet = new Set(staffIds);
      msgSnap.docs.forEach(doc => {
        const msg = { id: doc.id, ...doc.data() };
        if (allowedSet.has(msg.staffId) && isNewerMessage(msg, latestByStaff.get(msg.staffId))) {
          latestByStaff.set(msg.staffId, msg);
        }
      });
    }

    const rows = staffIds
      .map(staffId => {
        const latest = latestByStaff.get(staffId);
        return {
          orderId: staffId,
          staffId,
          channel: chatChannels.STAFF_DIRECT,
          id: latest?.id || null,
          senderType: latest?.senderType || null,
          createdAt: latest?.createdAt || null
        };
      })
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));

    res.json(rows);
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/staff-chats/:staffId/messages', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const staffProfile = await getStaffDirectChatProfile(req, req.params.staffId);
    if (!staffProfile) return res.status(403).json({ error: 'You do not have access to this staff conversation.' });

    const firestore = getDb();
    const snap = await firestore
      .collection(COLLECTIONS.STAFF_CHAT_MESSAGES)
      .where('staffId', '==', staffProfile.id)
      .get();
    const messages = snap.docs
      .map(doc => {
        const d = doc.data();
        return {
          id: doc.id,
          staffId: d.staffId,
          text: d.text,
          senderName: d.senderName,
          senderType: d.senderType,
          createdAt: d.createdAt
        };
      })
      .sort((a, b) => (toMillis(a.createdAt) - toMillis(b.createdAt)) || String(a.id).localeCompare(String(b.id)));

    res.json({ staffId: staffProfile.id, messages });
  } catch (error) {
    handleError(error, res);
  }
});

router.post('/api/staff-chats/:staffId/messages', limiter, verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const { text } = req.body || {};
    if (typeof text !== 'string' || !text.trim() || text.length > 2000) {
      return res.status(400).json({ error: 'Message text must be between 1 and 2000 characters.' });
    }
    const staffProfile = await getStaffDirectChatProfile(req, req.params.staffId);
    if (!staffProfile) return res.status(403).json({ error: 'You do not have access to this staff conversation.' });

    const senderType = req.account.role === 'admin'
      ? 'admin'
      : req.account.role === 'employee'
        ? 'frontdesk'
        : 'courier';
    const id = `staffmsg-${randomUUID()}`;
    const payload = {
      id,
      staffId: staffProfile.id,
      senderUid: req.user.uid,
      senderName: req.account.name || req.account.email,
      senderType,
      text: text.trim(),
      createdAt: new Date().toISOString()
    };

    const firestore = getDb();
    await firestore.collection(COLLECTIONS.STAFF_CHAT_MESSAGES).doc(id).set(payload);
    res.json({
      id: payload.id,
      staffId: payload.staffId,
      text: payload.text,
      senderName: payload.senderName,
      senderType: payload.senderType,
      createdAt: payload.createdAt
    });
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/chat/latest', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const firestore = getDb();
    let orders = [];
    let allowedChannelsForOrder = () => [];

    if (req.account.role === 'user') {
      const snap = await firestore.collection(COLLECTIONS.ORDERS).where('userId', '==', req.user.uid).get();
      orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      allowedChannelsForOrder = o => [
        chatChannels.FRONT_DESK,
        ...(o.riderId ? [chatChannels.RIDER] : [])
      ];
    } else if (req.account.role === 'rider') {
      const rider = await getLinkedRiderProfile(req.user.email);
      if (!rider) {
        return res.status(403).json({ error: 'A single courier profile must be linked to this rider account.' });
      }
      const snap = await firestore.collection(COLLECTIONS.ORDERS).where('riderId', '==', rider.id).get();
      orders = snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(o => o.pickupLocation && o.dropoffLocation);
      allowedChannelsForOrder = () => [chatChannels.RIDER, chatChannels.ADMIN_RIDER];
    } else if (req.account.role === 'employee') {
      const snap = await firestore.collection(COLLECTIONS.ORDERS).get();
      orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      allowedChannelsForOrder = () => [chatChannels.FRONT_DESK, chatChannels.ADMIN_FRONT_DESK];
    } else if (req.account.role === 'admin') {
      const snap = await firestore.collection(COLLECTIONS.ORDERS).get();
      orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      allowedChannelsForOrder = o => [
        chatChannels.ADMIN_FRONT_DESK,
        ...(o.riderId ? [chatChannels.ADMIN_RIDER] : [])
      ];
    } else {
      return res.status(403).json({ error: 'This account cannot view private chat conversations.' });
    }

    const orderIds = new Set(orders.map(o => o.id));
    const latestByKey = new Map();
    if (orderIds.size > 0) {
      const msgSnap = await firestore.collection(COLLECTIONS.CHAT_MESSAGES).get();
      msgSnap.docs.forEach(doc => {
        const msg = { id: doc.id, ...doc.data() };
        if (!orderIds.has(msg.orderId)) return;
        const key = `${msg.orderId}::${msg.channel || chatChannels.FRONT_DESK}`;
        if (isNewerMessage(msg, latestByKey.get(key))) {
          latestByKey.set(key, msg);
        }
      });
    }

    const rows = [];
    for (const order of orders) {
      for (const ch of allowedChannelsForOrder(order)) {
        const latest = latestByKey.get(`${order.id}::${ch}`);
        rows.push({
          orderId: order.id,
          channel: ch,
          id: latest?.id || null,
          senderType: latest?.senderType || null,
          createdAt: latest?.createdAt || null
        });
      }
    }
    rows.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    res.json(rows);
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/orders/:orderId/messages', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const { orderId } = req.params;
    const channel = req.query.channel || chatChannels.FRONT_DESK;
    if (!Object.values(chatChannels).includes(channel)) {
      return res.status(400).json({ error: 'Invalid chat channel.' });
    }

    const firestore = getDb();
    const orderSnap = await firestore.collection(COLLECTIONS.ORDERS).doc(orderId).get();
    if (!orderSnap.exists) return res.status(404).json({ error: 'Order not found' });

    const orderData = orderSnap.data();
    const rider = req.account.role === 'rider' ? await getLinkedRiderProfile(req.user.email) : null;
    if (!canAccessChatChannel({
      role: req.account.role,
      uid: req.user.uid,
      riderId: rider?.id
    }, orderData, channel)) {
      return res.status(403).json({ error: 'You do not have access to this private conversation.' });
    }

    const msgSnap = await firestore
      .collection(COLLECTIONS.CHAT_MESSAGES)
      .where('orderId', '==', orderId)
      .get();
    const messages = msgSnap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(m => (m.channel || chatChannels.FRONT_DESK) === channel)
      .sort((a, b) => (toMillis(a.createdAt) - toMillis(b.createdAt)) || String(a.id).localeCompare(String(b.id)));

    res.json(messages);
  } catch (error) {
    handleError(error, res);
  }
});

router.post('/api/orders/:orderId/messages', limiter, verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { text, channel = chatChannels.FRONT_DESK } = req.body || {};

    if (typeof text !== 'string' || !text.trim() || text.length > 2000) {
      return res.status(400).json({ error: 'Message text must be between 1 and 2000 characters.' });
    }
    if (!Object.values(chatChannels).includes(channel)) {
      return res.status(400).json({ error: 'Invalid chat channel.' });
    }
    if (!/^order-/.test(orderId)) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const firestore = getDb();
    const orderSnap = await firestore.collection(COLLECTIONS.ORDERS).doc(orderId).get();
    if (!orderSnap.exists) return res.status(404).json({ error: 'Order not found' });

    const orderData = orderSnap.data();
    const rider = req.account.role === 'rider' ? await getLinkedRiderProfile(req.user.email) : null;
    if (!canAccessChatChannel({
      role: req.account.role,
      uid: req.user.uid,
      riderId: rider?.id
    }, orderData, channel)) {
      return res.status(403).json({ error: 'You do not have access to this private conversation.' });
    }

    const id = `chatmsg-${randomUUID()}`;
    const senderType = req.account.role === 'admin'
      ? 'admin'
      : req.account.role === 'rider'
        ? 'courier'
        : req.account.role === 'employee'
          ? 'frontdesk'
          : 'client';
    const payload = {
      id,
      orderId,
      channel,
      text: text.trim(),
      senderName: req.account.name || req.user.name || req.account.email,
      senderType,
      createdAt: new Date().toISOString()
    };

    await firestore.collection(COLLECTIONS.CHAT_MESSAGES).doc(id).set(payload);
    res.json(payload);
  } catch (error) {
    handleError(error, res);
  }
});

export default router;
