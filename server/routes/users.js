import express from 'express';
import { COLLECTIONS, getDb, normalizeEmail, toMillis } from '../config/db.js';
import { authLimiter } from '../middleware/rateLimits.js';
import {
  verifyFirebaseToken,
  requireAdmin,
  requireAuthenticatedAccount,
  requireSelfOrAdmin,
  getStaffAuditIdentity,
  insertStaffActivity
} from '../middleware/auth.js';
import { schemas, validate, handleError, decodeProfilePicture } from '../middleware/validation.js';
import { isAccountBoundToFirebaseIdentity } from '../../src/lib/accountAuthorization.js';

const router = express.Router();

const formatUser = (uid, data) => ({
  uid,
  email: data.email || '',
  role: data.role || 'user',
  name: data.name || '',
  phone: data.phone || '',
  address: data.address || '',
  createdAt: data.createdAt || null,
  hasProfilePicture: Boolean(data.profilePicture),
});

router.get('/api/users', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.USERS).get();
    const users = snap.docs
      .map(doc => formatUser(doc.id, doc.data()))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    res.json(users);
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/users/:uid/role', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    if (!/^[a-zA-Z0-9_-]+$/.test(uid)) {
      return res.status(400).json({ error: 'Invalid user ID format' });
    }
    const { role } = req.body || {};
    if (!['user', 'employee', 'rider', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid user role' });
    }

    const firestore = getDb();
    const userRef = firestore.collection(COLLECTIONS.USERS).doc(uid);
    const snap = await userRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });

    const existing = snap.data();
    if (existing.role === 'admin' && role !== 'admin') {
      const adminsSnap = await firestore.collection(COLLECTIONS.USERS).where('role', '==', 'admin').get();
      if (adminsSnap.size <= 1) {
        return res.status(409).json({ error: 'Cannot demote the last remaining administrator.' });
      }
    }

    await userRef.update({ role });
    if (existing.role !== role) {
      const identity = await getStaffAuditIdentity(req);
      await insertStaffActivity(identity, {
        eventType: 'role_changed',
        summary: `Changed role for ${existing.email} from ${existing.role} to ${role}`
      });
    }

    const updated = await userRef.get();
    res.json(formatUser(updated.id, updated.data()));
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/users/:uid/profile', verifyFirebaseToken, requireAuthenticatedAccount, validate(schemas.profileUpdate), async (req, res) => {
  if (req.params.uid !== req.user.uid) {
    return res.status(403).json({ error: 'You can only update your own account details.' });
  }

  try {
    const firestore = getDb();
    const userRef = firestore.collection(COLLECTIONS.USERS).doc(req.user.uid);
    const snap = await userRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'User profile not found.' });

    const account = snap.data();
    const { name, phone, address } = req.validatedBody;
    await userRef.update({ name, phone, address });

    if (['employee', 'rider'].includes(account.role) && account.email) {
      const ridersSnap = await firestore
        .collection(COLLECTIONS.RIDERS)
        .where('emailLower', '==', normalizeEmail(account.email))
        .get();
      if (!ridersSnap.empty) {
        const batch = firestore.batch();
        ridersSnap.docs.forEach(doc => batch.update(doc.ref, { name, phone }));
        await batch.commit();
      }
    }

    const updated = await userRef.get();
    res.json(formatUser(updated.id, updated.data()));
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/users/:uid', verifyFirebaseToken, requireSelfOrAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    if (!/^[a-zA-Z0-9_-]+$/.test(uid)) {
      return res.status(400).json({ error: 'Invalid user ID format' });
    }

    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.USERS).doc(uid).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    res.json(formatUser(snap.id, snap.data()));
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/users/:uid/profile-picture', verifyFirebaseToken, requireSelfOrAdmin, async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.USERS).doc(req.params.uid).get();
    const profile = snap.exists ? snap.data() : null;
    if (!profile?.profilePicture) {
      return res.status(204).end();
    }

    const buffer = Buffer.isBuffer(profile.profilePicture)
      ? profile.profilePicture
      : Buffer.from(profile.profilePicture, 'base64');

    res.set({
      'Content-Type': profile.profilePictureMime || 'image/jpeg',
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    });
    res.send(buffer);
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/users/:uid/profile-picture', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  if (req.params.uid !== req.user.uid) {
    return res.status(403).json({ error: 'You can only update your own profile picture.' });
  }

  try {
    const profilePicture = decodeProfilePicture(req.body.profilePicture);
    if (!profilePicture) {
      return res.status(400).json({ error: 'A profile picture is required.' });
    }

    const firestore = getDb();
    const userRef = firestore.collection(COLLECTIONS.USERS).doc(req.user.uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    await userRef.update({
      profilePicture: profilePicture.image,
      profilePictureMime: profilePicture.mimeType
    });
    res.json({ hasProfilePicture: true });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    handleError(error, res);
  }
});

router.post('/api/users', authLimiter, verifyFirebaseToken, validate(schemas.user), async (req, res) => {
  try {
    const { uid, email, name, phone, address } = req.validatedBody;
    if (uid !== req.user.uid) {
      return res.status(403).json({ error: 'You can only create your own account profile.' });
    }
    if (!isAccountBoundToFirebaseIdentity({ email }, req.user)) {
      return res.status(403).json({ error: 'Account email must match the authenticated Firebase identity.' });
    }

    const firestore = getDb();
    const userRef = firestore.collection(COLLECTIONS.USERS).doc(uid);
    const existing = await userRef.get();
    const existingData = existing.exists ? existing.data() : {};

    await userRef.set({
      uid,
      email,
      emailLower: normalizeEmail(email),
      role: existingData.role || 'user',
      name: name || '',
      phone: phone || '',
      address: address || '',
      createdAt: existingData.createdAt || new Date().toISOString()
    }, { merge: true });

    const saved = await userRef.get();
    res.json(formatUser(saved.id, saved.data()));
  } catch (error) {
    handleError(error, res);
  }
});

export default router;
