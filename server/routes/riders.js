import express from 'express';
import { randomUUID } from 'node:crypto';
import Joi from 'joi';
import admin from '../config/firebase.js';
import { COLLECTIONS, getDb, isDuplicateKeyError, normalizeEmail, toMillis } from '../config/db.js';
import { strictLimiter } from '../middleware/rateLimits.js';
import {
  verifyFirebaseToken,
  requireAdmin,
  requireAdminOrEmployee,
  requireAuthenticatedAccount,
  requireRoles,
  getStaffAuditIdentity,
  insertStaffActivity
} from '../middleware/auth.js';
import { handleError, decodeProfilePicture } from '../middleware/validation.js';
import { sendStaffPasswordSetupEmail } from '../services/email.js';
import { normalizeGhanaCardNumber } from '../../src/lib/ghanaCard.js';
import { canProvisionStaffAccount } from '../../src/lib/staffAccountAuthorization.js';

const router = express.Router();

const formatRider = (id, d, includeGhanaCard = false) => {
  const base = {
    id,
    name: d.name || '',
    email: d.email || '',
    phone: d.phone || '',
    vehicleType: d.vehicleType || '',
    plate: d.plate || '',
    color: d.color || '',
    status: d.status || 'active',
    staffType: d.staffType || 'rider',
    hasProfilePicture: Boolean(d.profilePicture),
  };
  if (includeGhanaCard) {
    base.ghanaCardNumber = d.ghanaCardNumber || null;
  }
  return base;
};

router.get('/api/riders', verifyFirebaseToken, requireAdminOrEmployee, async (req, res) => {
  try {
    if (req.account.role === 'rider' && !req.account.email) {
      return res.status(403).json({ error: 'Courier profile is not linked to this rider account.' });
    }

    const firestore = getDb();
    let docs;
    if (req.account.role === 'rider') {
      const snap = await firestore
        .collection(COLLECTIONS.RIDERS)
        .where('emailLower', '==', normalizeEmail(req.account.email))
        .get();
      if (snap.size !== 1) {
        return res.status(403).json({ error: 'A single courier profile must be linked to this rider account.' });
      }
      docs = snap.docs;
    } else {
      const snap = await firestore.collection(COLLECTIONS.RIDERS).get();
      docs = snap.docs;
    }

    const rows = docs
      .sort((a, b) => toMillis(b.data().createdAt) - toMillis(a.data().createdAt))
      .map(doc => formatRider(doc.id, doc.data(), req.account.role === 'admin'));

    res.json(rows);
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/riders/:id/profile-picture', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.RIDERS).doc(req.params.id).get();
    const profile = snap.exists ? snap.data() : null;
    if (!profile?.profilePicture) {
      return res.status(204).end();
    }

    if (req.account.role !== 'admin') {
      if (!['employee', 'rider'].includes(req.account.role)
        || normalizeEmail(profile.email) !== normalizeEmail(req.account.email)) {
        return res.status(403).json({ error: 'You do not have access to this profile picture.' });
      }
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

router.put('/api/riders/:id/availability', verifyFirebaseToken, requireRoles('rider'), async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ error: 'Availability must be active or inactive.' });
    }
    if (!req.account.email) {
      return res.status(403).json({ error: 'Courier profile is not linked to this rider account.' });
    }

    const firestore = getDb();
    const riderRef = firestore.collection(COLLECTIONS.RIDERS).doc(req.params.id);
    const identity = await getStaffAuditIdentity(req);
    const accountEmail = normalizeEmail(req.account.email);

    const updated = await firestore.runTransaction(async tx => {
      const snap = await tx.get(riderRef);
      if (!snap.exists || normalizeEmail(snap.data().email) !== accountEmail) {
        const err = new Error('You can only update your own courier availability.');
        err.statusCode = 403;
        throw err;
      }
      const prev = snap.data();
      tx.update(riderRef, { status });
      if (prev.status !== status) {
        await insertStaffActivity(identity, {
          eventType: status === 'active' ? 'duty_started' : 'duty_ended',
          summary: status === 'active' ? 'Went on duty' : 'Went off duty'
        }, tx);
      }
      return { ...prev, status };
    });

    res.json(formatRider(req.params.id, updated, false));
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    handleError(error, res);
  }
});

router.post('/api/riders', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  let createdAuthUid = null;
  let invitationEmailSent = false;
  try {
    const { id, name, phone, vehicleType, plate, color, status, staffType } = req.body || {};
    const profilePicture = decodeProfilePicture(req.body?.profilePicture);
    const email = normalizeEmail(req.body?.email);
    const rawGhanaCardNumber = typeof req.body?.ghanaCardNumber === 'string' ? req.body.ghanaCardNumber : '';
    const requestedGhanaCardNumber = normalizeGhanaCardNumber(rawGhanaCardNumber);

    if (!name || Joi.string().email().validate(email).error) {
      return res.status(400).json({ error: 'A valid courier name and email are required.' });
    }
    if (rawGhanaCardNumber.trim() && !requestedGhanaCardNumber) {
      return res.status(400).json({ error: 'Enter a Ghana Card number like GHA-123456789-0 (9 digits, then 1 digit).' });
    }

    const firestore = getDb();
    const riderId = id || `rider-${randomUUID()}`;
    const riderRef = firestore.collection(COLLECTIONS.RIDERS).doc(riderId);
    const existingSnap = id ? await riderRef.get() : null;
    if (id && !existingSnap.exists) {
      return res.status(404).json({ error: 'Staff profile not found.' });
    }
    const existingStaff = existingSnap?.exists ? existingSnap.data() : null;

    if (!requestedGhanaCardNumber && !existingStaff) {
      return res.status(400).json({ error: 'A Ghana Card number is required for new staff.' });
    }
    const ghanaCardNumber = requestedGhanaCardNumber || existingStaff?.ghanaCardNumber || null;

    const dupSnap = await firestore.collection(COLLECTIONS.RIDERS).where('emailLower', '==', email).get();
    if (dupSnap.docs.some(doc => doc.id !== riderId)) {
      return res.status(409).json({ error: 'A courier profile already uses this email address.' });
    }

    const isNewStaff = !id;
    const staffRole = staffType === 'employee' ? 'employee' : 'rider';
    if (id && (email !== normalizeEmail(existingStaff.email) || staffRole !== (existingStaff.staffType || 'rider'))) {
      return res.status(409).json({
        error: 'Staff login email and type cannot be changed while editing a profile.'
      });
    }

    let authUser;
    let passwordSetupLink;

    if (isNewStaff) {
      if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
        return res.status(503).json({ error: 'Staff login invitations are unavailable until SMTP is configured.' });
      }

      const existingUsersSnap = await firestore.collection(COLLECTIONS.USERS).where('emailLower', '==', email).get();
      const existingUserProfiles = existingUsersSnap.docs.map(doc => ({ uid: doc.id, ...doc.data() }));
      if (existingUserProfiles.some(profile => profile.role === 'admin')) {
        return res.status(409).json({ error: 'An administrator email cannot be assigned to a staff profile.' });
      }

      try {
        authUser = await admin.auth().getUserByEmail(email);
      } catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
        authUser = await admin.auth().createUser({
          email,
          displayName: name,
          emailVerified: false
        });
        createdAuthUid = authUser.uid;
      }

      if (authUser.disabled) {
        const error = new Error('This email belongs to a disabled login account.');
        error.statusCode = 409;
        throw error;
      }
      if (!canProvisionStaffAccount({
        emailVerified: authUser.emailVerified,
        createdDuringInvitation: Boolean(createdAuthUid)
      })) {
        const error = new Error('Verify this email address before assigning it to a staff profile.');
        error.statusCode = 409;
        throw error;
      }
      if (existingUserProfiles.length > 0 && !existingUserProfiles.some(profile => profile.uid === authUser.uid)) {
        const error = new Error('This email is already linked to a different account profile.');
        error.statusCode = 409;
        throw error;
      }

      const continueUrl = new URL('/login', process.env.APP_URL || 'https://runmyerrandgh.com').toString();
      passwordSetupLink = await admin.auth().generatePasswordResetLink(email, { url: continueUrl });
    }

    const now = new Date().toISOString();
    const riderPayload = {
      id: riderId,
      name,
      email,
      emailLower: email,
      phone: phone || '',
      vehicleType: vehicleType || '',
      plate: plate || '',
      color: color || '',
      status: status || 'active',
      staffType: staffRole,
      ghanaCardNumber,
      profilePicture: profilePicture?.image || existingStaff?.profilePicture || null,
      profilePictureMime: profilePicture?.mimeType || existingStaff?.profilePictureMime || null,
      createdAt: existingStaff?.createdAt || now
    };

    if (isNewStaff) {
      await sendStaffPasswordSetupEmail({
        to: email,
        name,
        role: staffRole,
        resetLink: passwordSetupLink
      });
      invitationEmailSent = true;
    }

    const batch = firestore.batch();
    if (isNewStaff) {
      const userRef = firestore.collection(COLLECTIONS.USERS).doc(authUser.uid);
      batch.set(userRef, {
        uid: authUser.uid,
        email,
        emailLower: email,
        role: staffRole,
        name,
        phone: phone || '',
        address: '',
        createdAt: now
      }, { merge: true });
    }
    batch.set(riderRef, riderPayload, { merge: true });
    await batch.commit();

    res.json({ ...formatRider(riderId, riderPayload, true), loginInvitationSent: invitationEmailSent });
  } catch (error) {
    if (createdAuthUid && !invitationEmailSent) {
      await admin.auth().deleteUser(createdAuthUid).catch(cleanupError => {
        console.error('Unable to remove an uninvited staff login:', cleanupError.message);
      });
    }
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    if (isDuplicateKeyError(error) || error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'This email is already associated with an account or staff profile.' });
    }
    if (String(error.code || '').startsWith('auth/') || ['app/no-app', 'app/invalid-credential'].includes(error.code)) {
      return res.status(503).json({
        error: 'Unable to create the staff login. Check Firebase Admin credentials and enable email/password sign-in.'
      });
    }
    handleError(error, res);
  }
});

router.post('/api/riders/:id/password-setup', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  let createdAuthUid = null;
  let invitationEmailSent = false;
  try {
    const firestore = getDb();
    const staffSnap = await firestore.collection(COLLECTIONS.RIDERS).doc(req.params.id).get();
    if (!staffSnap.exists) {
      return res.status(404).json({ error: 'Staff profile not found.' });
    }

    const staff = staffSnap.data();
    const email = normalizeEmail(staff.email);
    const staffRole = staff.staffType === 'employee' ? 'employee' : 'rider';
    if (Joi.string().email().validate(email).error) {
      return res.status(409).json({ error: 'A valid email is required before setting up this staff login.' });
    }
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return res.status(503).json({ error: 'Staff login invitations are unavailable until SMTP is configured.' });
    }

    const existingUsersSnap = await firestore.collection(COLLECTIONS.USERS).where('emailLower', '==', email).get();
    const existingUserProfiles = existingUsersSnap.docs.map(doc => ({ uid: doc.id, ...doc.data() }));
    if (existingUserProfiles.some(profile => profile.role === 'admin')) {
      return res.status(409).json({ error: 'An administrator email cannot be assigned to a staff profile.' });
    }

    let authUser;
    try {
      authUser = await admin.auth().getUserByEmail(email);
    } catch (error) {
      if (error.code !== 'auth/user-not-found') throw error;
      authUser = await admin.auth().createUser({
        email,
        displayName: staff.name,
        emailVerified: false
      });
      createdAuthUid = authUser.uid;
    }

    if (authUser.disabled) {
      const error = new Error('This email belongs to a disabled login account.');
      error.statusCode = 409;
      throw error;
    }
    const alreadyProvisionedStaff = existingUserProfiles.some(
      profile => profile.uid === authUser.uid && profile.role === staffRole
    );
    if (!canProvisionStaffAccount({
      emailVerified: authUser.emailVerified,
      createdDuringInvitation: Boolean(createdAuthUid),
      alreadyProvisionedStaff
    })) {
      const error = new Error('Verify this email address before setting up a staff login.');
      error.statusCode = 409;
      throw error;
    }
    if (existingUserProfiles.length > 0 && !existingUserProfiles.some(profile => profile.uid === authUser.uid)) {
      const error = new Error('This email is already linked to a different account profile.');
      error.statusCode = 409;
      throw error;
    }

    const continueUrl = new URL('/login', process.env.APP_URL || 'https://runmyerrandgh.com').toString();
    const passwordSetupLink = await admin.auth().generatePasswordResetLink(email, { url: continueUrl });

    await sendStaffPasswordSetupEmail({
      to: email,
      name: staff.name,
      role: staffRole,
      resetLink: passwordSetupLink
    });
    invitationEmailSent = true;

    await firestore.collection(COLLECTIONS.USERS).doc(authUser.uid).set({
      uid: authUser.uid,
      email,
      emailLower: email,
      role: staffRole,
      name: staff.name,
      phone: staff.phone || '',
      address: '',
      createdAt: new Date().toISOString()
    }, { merge: true });

    res.json({ loginInvitationSent: true });
  } catch (error) {
    if (createdAuthUid && !invitationEmailSent) {
      await admin.auth().deleteUser(createdAuthUid).catch(cleanupError => {
        console.error('Unable to remove a staff login without a setup email:', cleanupError.message);
      });
    }
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    if (isDuplicateKeyError(error) || error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'This email is already associated with an account or staff profile.' });
    }
    if (String(error.code || '').startsWith('auth/') || ['app/no-app', 'app/invalid-credential'].includes(error.code)) {
      return res.status(503).json({
        error: 'Unable to send the staff password setup link. Check Firebase Admin credentials and email/password sign-in.'
      });
    }
    handleError(error, res);
  }
});

router.delete('/api/riders/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^rider-/.test(id)) {
      return res.status(400).json({ error: 'Invalid rider ID' });
    }

    const firestore = getDb();
    await firestore.collection(COLLECTIONS.RIDERS).doc(id).delete();

    // Cascade delete staff direct chat messages
    const msgSnap = await firestore.collection(COLLECTIONS.STAFF_CHAT_MESSAGES).where('staffId', '==', id).get();
    if (!msgSnap.empty) {
      const batch = firestore.batch();
      msgSnap.docs.forEach(doc => batch.delete(doc.ref));
      await batch.commit();
    }

    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

export default router;
