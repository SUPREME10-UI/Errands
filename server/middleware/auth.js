import { randomUUID } from 'node:crypto';
import admin from '../config/firebase.js';
import { COLLECTIONS, getDb, normalizeEmail, toMillis } from '../config/db.js';
import { isRiderAssignedToOrder } from '../../src/lib/riderAuthorization.js';
import { isAccountBoundToFirebaseIdentity } from '../../src/lib/accountAuthorization.js';
import { canAccessStaffDirectChat } from '../../src/lib/chatAuthorization.js';

export async function verifyFirebaseToken(req, res, next) {
  const token = req.headers.authorization?.split('Bearer ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Token verification error:', error.message);
    return res.status(401).json({ error: 'Invalid token' });
  }
}

export function requireRoles(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
      const firestore = getDb();
      const snap = await firestore.collection(COLLECTIONS.USERS).doc(req.user.uid).get();
      const account = snap.exists ? { uid: snap.id, ...snap.data() } : null;
      if (!account || !allowedRoles.includes(account.role)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      if (['admin', 'employee', 'rider'].includes(account.role)
        && !isAccountBoundToFirebaseIdentity(account, req.user)) {
        return res.status(403).json({ error: 'Account email does not match the authenticated identity.' });
      }

      req.account = account;
      next();
    } catch (error) {
      console.error('Role check error:', error.message);
      return res.status(500).json({ error: 'Unable to verify account permissions.' });
    }
  };
}

export const requireAdmin = requireRoles('admin');
export const requireAdminOrEmployee = requireRoles('admin', 'employee', 'rider');
export const requireAuthenticatedAccount = requireRoles('admin', 'employee', 'rider', 'user');

export async function requireSelfOrAdmin(req, res, next) {
  if (req.params.uid === req.user?.uid) return next();
  return requireAdmin(req, res, next);
}

export async function getLinkedRiderProfile(email) {
  const targetEmail = normalizeEmail(email);
  if (!targetEmail) return null;
  const firestore = getDb();
  const snap = await firestore
    .collection(COLLECTIONS.RIDERS)
    .where('emailLower', '==', targetEmail)
    .get();
  const matches = snap.docs
    .map(doc => ({ id: doc.id, ...doc.data() }))
    .filter(r => (r.staffType || 'rider') === 'rider');
  return matches.length === 1 ? matches[0] : null;
}

export async function getStaffDirectChatProfile(req, requestedStaffId) {
  const firestore = getDb();
  let profile = null;

  if (req.account.role === 'admin') {
    const snap = await firestore.collection(COLLECTIONS.RIDERS).doc(requestedStaffId).get();
    if (snap.exists) {
      const data = snap.data();
      if (['employee', 'rider'].includes(data.staffType || 'rider')) {
        profile = { id: snap.id, name: data.name, staffType: data.staffType || 'rider' };
      }
    }
  } else {
    if (!['employee', 'rider'].includes(req.account.role) || requestedStaffId !== 'me') return null;
    const targetEmail = normalizeEmail(req.account.email);
    const snap = await firestore
      .collection(COLLECTIONS.RIDERS)
      .where('emailLower', '==', targetEmail)
      .get();
    const matches = snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(r => (r.staffType || 'rider') === req.account.role);
    if (matches.length !== 1) return null;
    profile = { id: matches[0].id, name: matches[0].name, staffType: matches[0].staffType || 'rider' };
  }

  if (!canAccessStaffDirectChat({ role: req.account.role, staffId: profile?.id }, profile)) return null;
  return profile;
}

export async function getStaffAuditIdentity(req) {
  const firestore = getDb();
  let profile = null;
  const targetEmail = normalizeEmail(req.account.email);
  if (targetEmail) {
    const snap = await firestore
      .collection(COLLECTIONS.RIDERS)
      .where('emailLower', '==', targetEmail)
      .get();
    const matches = snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(r => (r.staffType || 'rider') === req.account.role)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    profile = matches[0] || null;
  }

  return {
    staffUid: req.user.uid,
    staffId: profile?.id || null,
    staffName: profile?.name || req.account.name || req.account.email,
    staffEmail: req.account.email,
    staffType: req.account.role
  };
}

export async function insertStaffActivity(identity, activity, transaction = null) {
  const firestore = getDb();
  const now = new Date().toISOString();
  const docId = activity.sessionId ? `session-${activity.sessionId}` : `act-${randomUUID()}`;
  const ref = firestore.collection(COLLECTIONS.STAFF_ACTIVITY_LOGS).doc(docId);

  const payload = {
    id: docId,
    staffUid: identity.staffUid,
    staffId: identity.staffId || null,
    staffName: identity.staffName,
    staffEmail: identity.staffEmail || null,
    staffType: identity.staffType,
    eventType: activity.eventType,
    summary: activity.summary,
    orderId: activity.orderId || null,
    orderCategory: activity.orderCategory || null,
    occurredAt: now,
    endedAt: null,
    durationSeconds: activity.durationSeconds ?? null,
    sessionId: activity.sessionId || null,
    lastSeenAt: activity.eventType === 'session' ? now : null,
  };

  if (transaction) {
    transaction.set(ref, payload);
  } else if (activity.sessionId) {
    await ref.create(payload);
  } else {
    await ref.set(payload);
  }
}

export async function getOrderLocationAccess(user, order) {
  const firestore = getDb();
  const snap = await firestore.collection(COLLECTIONS.USERS).doc(user.uid).get();
  const account = snap.exists ? snap.data() : null;
  if (!account) return { canView: false, isAssignedCourier: false, role: null };

  const linkedCourier = account.role === 'rider' ? await getLinkedRiderProfile(user.email) : null;
  const isAssignedCourier = account.role === 'rider' && isRiderAssignedToOrder(linkedCourier, order);

  return {
    canView: account.role === 'admin' || account.role === 'employee' || isAssignedCourier || order.userId === user.uid,
    isAssignedCourier,
    role: account.role
  };
}
