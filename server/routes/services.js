import express from 'express';
import { randomUUID } from 'node:crypto';
import { COLLECTIONS, getDb, toMillis } from '../config/db.js';
import { strictLimiter } from '../middleware/rateLimits.js';
import { verifyFirebaseToken, requireAdmin } from '../middleware/auth.js';
import { schemas, validate, handleError } from '../middleware/validation.js';

const router = express.Router();

const formatService = (id, data) => ({
  id,
  title: data.title || '',
  badge: data.badge || '',
  desc: data.desc || '',
  iconName: data.iconName || 'Briefcase',
  basePrice: Number(data.basePrice) || 0,
  bullets: Array.isArray(data.bullets) ? data.bullets : [],
  workflowConfig: data.workflowConfig && typeof data.workflowConfig === 'object' ? data.workflowConfig : null,
});

router.get('/api/services', async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.SERVICES).get();
    const services = snap.docs
      .sort((a, b) => toMillis(a.data().createdAt) - toMillis(b.data().createdAt))
      .map(doc => formatService(doc.id, doc.data()));
    res.json(services);
  } catch (error) {
    handleError(error, res);
  }
});

router.post('/api/services', strictLimiter, verifyFirebaseToken, requireAdmin, validate(schemas.service), async (req, res) => {
  try {
    const { id, title, badge, desc, iconName, basePrice, bullets, workflowConfig } = req.validatedBody;
    const serviceId = id || `service-${randomUUID()}`;
    const firestore = getDb();
    const ref = firestore.collection(COLLECTIONS.SERVICES).doc(serviceId);
    const existing = await ref.get();

    const payload = {
      id: serviceId,
      title,
      badge: badge || '',
      desc: desc || '',
      iconName: iconName || 'Briefcase',
      basePrice: Number(basePrice) || 0,
      bullets: Array.isArray(bullets) ? bullets : [],
      workflowConfig: workflowConfig || null,
      createdAt: existing.exists ? (existing.data().createdAt || new Date().toISOString()) : new Date().toISOString()
    };

    await ref.set(payload, { merge: true });
    res.json(formatService(serviceId, payload));
  } catch (error) {
    handleError(error, res);
  }
});

router.delete('/api/services/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^service-/.test(id)) {
      return res.status(400).json({ error: 'Invalid service ID' });
    }

    const firestore = getDb();
    await firestore.collection(COLLECTIONS.SERVICES).doc(id).delete();
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

export default router;
