import express from 'express';
import { COLLECTIONS, getDb, isDuplicateKeyError, toMillis } from '../config/db.js';
import {
  verifyFirebaseToken,
  requireAdmin,
  requireRoles,
  getStaffAuditIdentity,
  insertStaffActivity
} from '../middleware/auth.js';
import { handleError } from '../middleware/validation.js';

const router = express.Router();
const FIVE_MINUTES_MS = 5 * 60 * 1000;

router.post('/api/staff-audit/sessions', verifyFirebaseToken, requireRoles('employee', 'rider'), async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || '');
    if (!/^[A-Za-z0-9._:-]{8,255}$/.test(sessionId)) {
      return res.status(400).json({ error: 'A valid session identifier is required.' });
    }

    const identity = await getStaffAuditIdentity(req);
    await insertStaffActivity(identity, {
      eventType: 'session',
      summary: 'Signed in',
      sessionId
    });
    res.status(201).json({ success: true });
  } catch (error) {
    if (isDuplicateKeyError(error)) return res.json({ success: true });
    handleError(error, res);
  }
});

router.put('/api/staff-audit/sessions/:sessionId', verifyFirebaseToken, requireRoles('employee', 'rider'), async (req, res) => {
  try {
    const { sessionId } = req.params;
    const firestore = getDb();
    const ref = firestore.collection(COLLECTIONS.STAFF_ACTIVITY_LOGS).doc(`session-${sessionId}`);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'The active staff session could not be found.' });
    }
    const data = snap.data();
    if (data.staffUid !== req.user.uid || data.eventType !== 'session') {
      return res.status(404).json({ error: 'The active staff session could not be found.' });
    }

    const nowMs = Date.now();
    const endedAt = data.endedAt || new Date(nowMs).toISOString();
    const durationSeconds = data.durationSeconds ?? Math.max(0, Math.floor((nowMs - toMillis(data.occurredAt)) / 1000));
    await ref.update({ endedAt, durationSeconds });
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/staff-audit/sessions/:sessionId/heartbeat', verifyFirebaseToken, requireRoles('employee', 'rider'), async (req, res) => {
  try {
    const firestore = getDb();
    const ref = firestore.collection(COLLECTIONS.STAFF_ACTIVITY_LOGS).doc(`session-${req.params.sessionId}`);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'The active staff session could not be found.' });
    }
    const data = snap.data();
    if (data.staffUid !== req.user.uid || data.eventType !== 'session' || data.endedAt) {
      return res.status(404).json({ error: 'The active staff session could not be found.' });
    }

    await ref.update({ lastSeenAt: new Date().toISOString() });
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/staff-activity-logs', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.STAFF_ACTIVITY_LOGS).get();
    const nowMs = Date.now();

    const logs = snap.docs
      .map(doc => {
        const d = doc.data();
        const isSession = d.eventType === 'session';
        const occurredMs = toMillis(d.occurredAt);
        const lastSeenMs = toMillis(d.lastSeenAt || d.occurredAt);
        const isStale = isSession && !d.endedAt && (nowMs - lastSeenMs > FIVE_MINUTES_MS);
        const isActive = isSession && !d.endedAt && !isStale;
        const endedAt = d.endedAt || (isStale ? (d.lastSeenAt || d.occurredAt) : null);
        const effectiveEndMs = endedAt ? toMillis(endedAt) : Math.min(lastSeenMs, nowMs);
        const durationSeconds = isSession
          ? Math.max(0, Math.floor((effectiveEndMs - occurredMs) / 1000))
          : (d.durationSeconds ?? null);

        return {
          id: doc.id,
          staffUid: d.staffUid,
          staffId: d.staffId || null,
          staffName: d.staffName,
          staffEmail: d.staffEmail || null,
          staffType: d.staffType,
          eventType: d.eventType,
          summary: d.summary,
          orderId: d.orderId || null,
          orderCategory: d.orderCategory || null,
          occurredAt: d.occurredAt,
          endedAt,
          isActive,
          isStale,
          durationSeconds,
        };
      })
      .sort((a, b) => toMillis(b.occurredAt) - toMillis(a.occurredAt))
      .slice(0, 500);

    res.json(logs);
  } catch (error) {
    handleError(error, res);
  }
});

export default router;
