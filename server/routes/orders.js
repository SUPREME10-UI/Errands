import express from 'express';
import { randomUUID } from 'node:crypto';
import { COLLECTIONS, getDb, toMillis } from '../config/db.js';
import { strictLimiter, locationLimiter } from '../middleware/rateLimits.js';
import {
  verifyFirebaseToken,
  requireAdmin,
  requireRoles,
  requireAuthenticatedAccount,
  getLinkedRiderProfile,
  getStaffAuditIdentity,
  insertStaffActivity,
  getOrderLocationAccess
} from '../middleware/auth.js';
import { schemas, validate, handleError } from '../middleware/validation.js';
import { escapeHtml, sendEmailNotification } from '../services/email.js';
import { normalizeCourierName } from '../utils/helpers.js';
import { validateServiceRequest } from '../../src/lib/serviceWorkflows.js';

const router = express.Router();

const formatOrder = (id, d, includeClientIdentity = true) => {
  const base = {
    id,
    category: d.category,
    pickupLocation: d.pickupLocation || null,
    dropoffLocation: d.dropoffLocation || null,
    serviceDetails: d.serviceDetails || {},
    description: d.description || '',
    urgency: d.urgency || 'Standard',
    clientName: d.clientName || '',
    clientPhone: d.clientPhone || null,
    status: d.status || 'Pending Assignment',
    createdAt: d.createdAt || null,
    riderId: d.riderId || null,
    riderName: d.riderName || null,
    riderPhone: d.riderPhone || null,
    riderVehicleType: d.riderVehicleType || null,
    riderPlate: d.riderPlate || null,
    riderColor: d.riderColor || null,
  };
  if (includeClientIdentity) {
    base.clientEmail = d.clientEmail || '';
    base.userId = d.userId || '';
  }
  return base;
};

router.get('/api/orders', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const { userId } = req.query;
    const firestore = getDb();
    let orders = [];

    if (req.account.role === 'admin' || req.account.role === 'employee') {
      const snap = userId
        ? await firestore.collection(COLLECTIONS.ORDERS).where('userId', '==', String(userId)).get()
        : await firestore.collection(COLLECTIONS.ORDERS).get();
      orders = snap.docs.map(doc => formatOrder(doc.id, doc.data(), true));
    } else if (req.account.role === 'rider') {
      if (userId) return res.status(403).json({ error: 'Riders cannot access customer order lists.' });
      const courier = await getLinkedRiderProfile(req.user.email);
      if (!courier) {
        return res.status(403).json({ error: 'Courier profile is not linked to this rider account.' });
      }
      const snap = await firestore.collection(COLLECTIONS.ORDERS).where('riderId', '==', courier.id).get();
      orders = snap.docs
        .map(doc => formatOrder(doc.id, doc.data(), false))
        .filter(o => o.pickupLocation && o.dropoffLocation);
    } else {
      if (userId && userId !== req.user.uid) {
        return res.status(403).json({ error: 'You can only access your own orders.' });
      }
      const snap = await firestore.collection(COLLECTIONS.ORDERS).where('userId', '==', req.user.uid).get();
      orders = snap.docs.map(doc => formatOrder(doc.id, doc.data(), true));
    }

    orders.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    res.json(orders);
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/orders/:id/location', locationLimiter, verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.ORDERS).doc(req.params.id).get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found' });

    const order = snap.data();
    const access = await getOrderLocationAccess(req.user, order);
    if (!access.canView) {
      return res.status(403).json({ error: 'You do not have access to this delivery location.' });
    }

    const isInTransit = order.status === 'Out for Delivery';
    res.json({
      latitude: isInTransit ? (order.riderLatitude ?? null) : null,
      longitude: isInTransit ? (order.riderLongitude ?? null) : null,
      updatedAt: isInTransit ? (order.riderLocationUpdatedAt ?? null) : null
    });
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/orders/:id/location', locationLimiter, verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const { latitude, longitude } = req.body || {};
    if (typeof latitude !== 'number' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || typeof longitude !== 'number' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    }

    const firestore = getDb();
    const orderRef = firestore.collection(COLLECTIONS.ORDERS).doc(req.params.id);
    const snap = await orderRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found' });

    const order = snap.data();
    const access = await getOrderLocationAccess(req.user, order);
    if (!access.isAssignedCourier) {
      return res.status(403).json({ error: 'Only the assigned courier can share delivery location.' });
    }
    if (order.status !== 'Out for Delivery') {
      return res.status(409).json({ error: 'Location sharing is only enabled while the delivery is out for delivery.' });
    }

    const updatedAt = new Date().toISOString();
    await firestore.runTransaction(async tx => {
      const freshSnap = await tx.get(orderRef);
      const fresh = freshSnap.data();
      if (!fresh || fresh.status !== 'Out for Delivery' || String(fresh.riderId || '') !== String(order.riderId || '')) {
        const err = new Error('Delivery status or assignment changed. Refresh and try again.');
        err.statusCode = 409;
        throw err;
      }
      tx.update(orderRef, {
        riderLatitude: latitude,
        riderLongitude: longitude,
        riderLocationUpdatedAt: updatedAt
      });
    });

    res.json({ latitude, longitude, updatedAt });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    handleError(error, res);
  }
});

router.post('/api/orders', verifyFirebaseToken, requireRoles('user', 'admin'), validate(schemas.order), async (req, res) => {
  try {
    const {
      category,
      pickupLocation,
      dropoffLocation,
      serviceDetails,
      description,
      urgency,
      clientName,
      clientEmail,
      userId,
      createdAt
    } = req.validatedBody;

    const firestore = getDb();
    const servicesSnap = await firestore.collection(COLLECTIONS.SERVICES).get();
    const matchedService = servicesSnap.docs
      .map(doc => doc.data())
      .find(s => String(s.title || '').toLowerCase() === String(category || '').toLowerCase());
    const workflowConfig = matchedService?.workflowConfig || null;

    const serviceRequestError = validateServiceRequest(
      category,
      serviceDetails,
      pickupLocation,
      dropoffLocation,
      workflowConfig
    );
    if (serviceRequestError) return res.status(400).json({ error: serviceRequestError });
    if (req.account.role !== 'admin' && userId !== req.user.uid) {
      return res.status(403).json({ error: 'You can only create orders for your own account.' });
    }
    if (req.account.role !== 'admin' && !req.account.name) {
      return res.status(403).json({ error: 'Your account profile must be completed before placing an order.' });
    }

    const id = `order-${randomUUID()}`;
    const dateStr = req.account.role === 'admin' && createdAt ? new Date(createdAt).toISOString() : new Date().toISOString();

    const orderDoc = {
      id,
      category,
      pickupLocation: pickupLocation || null,
      dropoffLocation: dropoffLocation || null,
      serviceDetails: serviceDetails || {},
      description,
      urgency,
      clientName: req.account.role === 'admin' ? (clientName || req.account.name) : req.account.name,
      clientPhone: req.account.role === 'admin' ? null : (req.account.phone || null),
      clientEmail: req.account.role === 'admin' ? (clientEmail || req.account.email) : req.account.email,
      userId: req.account.role === 'admin' ? userId : req.user.uid,
      status: 'Pending Assignment',
      riderId: null,
      riderName: null,
      riderPhone: null,
      riderVehicleType: null,
      riderPlate: null,
      riderColor: null,
      riderLatitude: null,
      riderLongitude: null,
      riderLocationUpdatedAt: null,
      createdAt: dateStr
    };

    await firestore.collection(COLLECTIONS.ORDERS).doc(id).set(orderDoc);

    await sendEmailNotification({
      to: [orderDoc.clientEmail, 'info@runmyerrandgh.com'].filter(Boolean),
      subject: `New Service Request: ${orderDoc.id} [${orderDoc.urgency}]`,
      html: `<h2>New Service Request</h2>
        <p><strong>ID:</strong> ${escapeHtml(orderDoc.id)}</p>
        <p><strong>Category:</strong> ${escapeHtml(orderDoc.category)}</p>
        ${orderDoc.pickupLocation ? `<p><strong>Pickup:</strong> ${escapeHtml(orderDoc.pickupLocation)}</p>` : ''}
        ${orderDoc.dropoffLocation ? `<p><strong>Drop-off:</strong> ${escapeHtml(orderDoc.dropoffLocation)}</p>` : ''}
        <p><strong>Service details:</strong></p>
        <ul>${Object.entries(orderDoc.serviceDetails || {}).filter(([, value]) => value).map(([key, value]) => `<li>${escapeHtml(key.replace(/([A-Z])/g, ' $1'))}: ${escapeHtml(value)}</li>`).join('')}</ul>
        <p><strong>Priority:</strong> ${escapeHtml(orderDoc.urgency)}</p>
        <p><strong>Client:</strong> ${escapeHtml(orderDoc.clientEmail)}</p>
        <hr><p>${escapeHtml(orderDoc.description)}</p>`
    });

    res.json(formatOrder(id, orderDoc, true));
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/orders/:id', verifyFirebaseToken, requireAuthenticatedAccount, validate(schemas.orderUpdate), async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.validatedBody || {};
    const { status } = body;
    const riderIdProvided = Object.prototype.hasOwnProperty.call(body, 'riderId');
    let riderName = body.riderName;
    let riderPhone = body.riderPhone;
    let riderVehicleType = body.riderVehicleType;
    let riderPlate = body.riderPlate;
    let riderColor = body.riderColor;

    const firestore = getDb();
    const orderRef = firestore.collection(COLLECTIONS.ORDERS).doc(id);
    const existingSnap = await orderRef.get();
    if (!existingSnap.exists) return res.status(404).json({ error: 'Order not found' });

    const existingOrder = existingSnap.data();
    const hasDeliveryRoute = Boolean(existingOrder.pickupLocation && existingOrder.dropoffLocation);
    const includesCourierFields = ['riderId', 'riderName', 'riderPhone', 'riderVehicleType', 'riderPlate', 'riderColor']
      .some(field => Object.prototype.hasOwnProperty.call(body, field));

    if (req.account.role === 'rider' && !hasDeliveryRoute) {
      return res.status(403).json({ error: 'Courier accounts can only update requests that include a delivery route.' });
    }
    if ((req.account.role === 'admin' || req.account.role === 'employee')
      && !hasDeliveryRoute
      && (includesCourierFields || ['Order Ready', 'Out for Delivery', 'Accepted'].includes(status))) {
      return res.status(400).json({ error: 'This request is coordinated as a service and cannot be assigned to a courier or moved through delivery statuses.' });
    }

    let courierId = '';
    let assignedRiderId = null;
    let assignRider = false;

    if (req.account.role === 'rider') {
      const allowedFields = ['status', 'riderName', 'riderPhone', 'riderVehicleType', 'riderPlate', 'riderColor'];
      if (Object.keys(body).some(field => !allowedFields.includes(field)) || !status) {
        return res.status(400).json({ error: 'Riders may only update delivery status and courier details.' });
      }
      const courier = await getLinkedRiderProfile(req.user.email);
      if (!courier) {
        return res.status(403).json({ error: 'Courier profile is not linked to this rider account.' });
      }
      courierId = courier.id;
      const courierName = normalizeCourierName(courier.name);
      if (!courierName) return res.status(403).json({ error: 'Courier profile is incomplete.' });
      const isAssignedToRider = String(existingOrder.riderId || '') === String(courierId);
      const nextCourierName = normalizeCourierName(riderName);
      const allowedTransitions = {
        'Pending Assignment': 'Accepted',
        Assigned: 'Accepted',
        'Order Ready': 'Accepted',
        Accepted: 'Out for Delivery',
        'Out for Delivery': 'Completed'
      };
      if (!isAssignedToRider || allowedTransitions[existingOrder.status] !== status || nextCourierName !== courierName) {
        return res.status(403).json({ error: 'You can only update the status of deliveries assigned to you.' });
      }
    } else if (['admin', 'employee'].includes(req.account.role) && riderIdProvided) {
      assignRider = true;
      assignedRiderId = body.riderId || null;
      if (assignedRiderId) {
        const riderSnap = await firestore.collection(COLLECTIONS.RIDERS).doc(assignedRiderId).get();
        const rider = riderSnap.exists ? { id: riderSnap.id, ...riderSnap.data() } : null;
        const keepingExistingRider = rider && String(rider.id) === String(existingOrder.riderId || '');
        if (!rider || (rider.staffType || 'rider') !== 'rider' || (rider.status !== 'active' && !keepingExistingRider)) {
          return res.status(400).json({ error: 'Select an active registered rider for this delivery.' });
        }
        assignedRiderId = rider.id;
        riderName = rider.name;
        riderPhone = rider.phone || null;
        riderVehicleType = rider.vehicleType || null;
        riderPlate = rider.plate || null;
        riderColor = rider.color || null;
      } else {
        riderName = null;
        riderPhone = null;
        riderVehicleType = null;
        riderPlate = null;
        riderColor = null;
      }
    } else if (['admin', 'employee'].includes(req.account.role)
      && Object.prototype.hasOwnProperty.call(body, 'riderName')
      && body.riderName) {
      return res.status(400).json({ error: 'Assign a registered rider profile instead of entering a rider name.' });
    } else if (req.account.role === 'user') {
      if (existingOrder.userId !== req.user.uid
        || existingOrder.status !== 'Out for Delivery'
        || status !== 'Completed'
        || Object.keys(body).some(field => field !== 'status')) {
        return res.status(403).json({ error: 'You cannot update this order.' });
      }
    }

    const identity = await getStaffAuditIdentity(req);
    let durationSeconds = null;
    if (req.account.role === 'rider' && status === 'Completed') {
      const logsSnap = await firestore
        .collection(COLLECTIONS.STAFF_ACTIVITY_LOGS)
        .where('orderId', '==', id)
        .get();
      const started = logsSnap.docs
        .map(d => d.data())
        .filter(l => l.staffUid === req.user.uid && l.eventType === 'delivery_started')
        .sort((a, b) => toMillis(b.occurredAt) - toMillis(a.occurredAt))[0];
      if (started?.occurredAt) {
        durationSeconds = Math.max(0, Math.floor((Date.now() - toMillis(started.occurredAt)) / 1000));
      }
    }

    const updatedOrder = await firestore.runTransaction(async tx => {
      const freshSnap = await tx.get(orderRef);
      if (!freshSnap.exists) {
        const err = new Error('Order not found');
        err.statusCode = 404;
        throw err;
      }
      const fresh = freshSnap.data();

      if (req.account.role === 'rider'
        && (String(fresh.riderId || '') !== String(courierId) || fresh.status !== existingOrder.status)) {
        const err = new Error('The order changed before your update was saved. Refresh and try again.');
        err.statusCode = 409;
        throw err;
      }
      if (req.account.role === 'user'
        && (fresh.userId !== req.user.uid || fresh.status !== 'Out for Delivery' || status !== 'Completed')) {
        const err = new Error('The order changed before your update was saved. Refresh and try again.');
        err.statusCode = 409;
        throw err;
      }

      const nextStatus = status || fresh.status;
      const nextRiderId = assignRider ? assignedRiderId : fresh.riderId;
      const nextRiderName = (assignRider || Object.prototype.hasOwnProperty.call(body, 'riderName')) ? riderName : fresh.riderName;
      const clearLocation = nextStatus !== 'Out for Delivery'
        || String(nextRiderId || '') !== String(fresh.riderId || '')
        || String(nextRiderName || '') !== String(fresh.riderName || '');

      const updates = {
        status: nextStatus,
        riderId: nextRiderId ?? null,
        riderName: nextRiderName ?? null,
        riderPhone: (assignRider || Object.prototype.hasOwnProperty.call(body, 'riderPhone')) ? (riderPhone ?? null) : (fresh.riderPhone ?? null),
        riderVehicleType: (assignRider || Object.prototype.hasOwnProperty.call(body, 'riderVehicleType')) ? (riderVehicleType ?? null) : (fresh.riderVehicleType ?? null),
        riderPlate: (assignRider || Object.prototype.hasOwnProperty.call(body, 'riderPlate')) ? (riderPlate ?? null) : (fresh.riderPlate ?? null),
        riderColor: (assignRider || Object.prototype.hasOwnProperty.call(body, 'riderColor')) ? (riderColor ?? null) : (fresh.riderColor ?? null),
        ...(clearLocation ? { riderLatitude: null, riderLongitude: null, riderLocationUpdatedAt: null } : {})
      };

      tx.update(orderRef, updates);

      let activity = null;
      if (req.account.role === 'employee'
        && updates.riderId
        && String(updates.riderId) !== String(fresh.riderId || '')) {
        activity = {
          eventType: 'delivery_assigned',
          summary: `Assigned delivery to ${updates.riderName}`,
          orderId: id,
          orderCategory: fresh.category
        };
      } else if (req.account.role === 'rider' && updates.status !== fresh.status) {
        const riderActivity = {
          Accepted: ['delivery_accepted', 'Accepted delivery'],
          'Out for Delivery': ['delivery_started', 'Started delivery'],
          Completed: ['delivery_completed', 'Completed delivery']
        }[updates.status];
        if (riderActivity) {
          activity = {
            eventType: riderActivity[0],
            summary: riderActivity[1],
            orderId: id,
            orderCategory: fresh.category,
            durationSeconds: updates.status === 'Completed' ? durationSeconds : null
          };
        }
      }

      if (activity) {
        await insertStaffActivity(identity, activity, tx);
      }

      return { ...fresh, ...updates };
    });

    res.json(formatOrder(id, updatedOrder, req.account.role !== 'rider'));
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    handleError(error, res);
  }
});

router.delete('/api/orders/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const firestore = getDb();
    const orderRef = firestore.collection(COLLECTIONS.ORDERS).doc(id);
    const snap = await orderRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found' });

    const existing = snap.data();
    await orderRef.delete();

    // Cascade delete chat messages for this order
    const msgSnap = await firestore.collection(COLLECTIONS.CHAT_MESSAGES).where('orderId', '==', id).get();
    if (!msgSnap.empty) {
      const batch = firestore.batch();
      msgSnap.docs.forEach(doc => batch.delete(doc.ref));
      await batch.commit();
    }

    const identity = await getStaffAuditIdentity(req);
    await insertStaffActivity(identity, {
      eventType: 'order_deleted',
      summary: `Deleted order ${id}`,
      orderId: id,
      orderCategory: existing.category || null
    });
    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/orders/:id/approve', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body || {};
    const hasRiderId = Object.prototype.hasOwnProperty.call(body, 'riderId');
    let rider = null;

    if (!id || !/^order-/.test(id)) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const firestore = getDb();
    const orderRef = firestore.collection(COLLECTIONS.ORDERS).doc(id);
    const snap = await orderRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found' });

    const existing = snap.data();
    if (!existing.pickupLocation || !existing.dropoffLocation) {
      return res.status(400).json({ error: 'This request is coordinated as a service and does not use courier dispatch.' });
    }
    if (!hasRiderId && body.riderName) {
      return res.status(400).json({ error: 'Assign a registered rider profile instead of entering a rider name.' });
    }
    if (hasRiderId && body.riderId) {
      const riderSnap = await firestore.collection(COLLECTIONS.RIDERS).doc(body.riderId).get();
      rider = riderSnap.exists ? { id: riderSnap.id, ...riderSnap.data() } : null;
      if (!rider || (rider.staffType || 'rider') !== 'rider' || rider.status !== 'active') {
        return res.status(400).json({ error: 'Select an active registered rider for this delivery.' });
      }
    }

    const updates = {
      status: 'Order Ready',
      riderId: hasRiderId ? (rider?.id || null) : existing.riderId,
      riderName: hasRiderId ? (rider?.name || null) : existing.riderName,
      riderPhone: hasRiderId ? (rider?.phone || null) : existing.riderPhone,
      riderVehicleType: hasRiderId ? (rider?.vehicleType || null) : existing.riderVehicleType,
      riderPlate: hasRiderId ? (rider?.plate || null) : existing.riderPlate,
      riderColor: hasRiderId ? (rider?.color || null) : existing.riderColor,
      riderLatitude: null,
      riderLongitude: null,
      riderLocationUpdatedAt: null
    };

    await orderRef.update(updates);
    const order = formatOrder(id, { ...existing, ...updates }, true);

    await sendEmailNotification({
      to: order.clientEmail,
      subject: `Errand ${order.id} Approved`,
      html: `<p>Your errand <strong>${escapeHtml(order.id)}</strong> has been approved.</p>
        <p>Rider assigned: <strong>${escapeHtml(order.riderName || 'TBD')}</strong></p>
        <p>Expected arrival: Soon.</p>`
    });

    res.json(order);
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/orders/:id/reject', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body || {};

    if (!id || !/^order-/.test(id)) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const firestore = getDb();
    const orderRef = firestore.collection(COLLECTIONS.ORDERS).doc(id);
    const snap = await orderRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Order not found' });

    const existing = snap.data();
    await orderRef.update({ status: 'Rejected' });
    const order = formatOrder(id, { ...existing, status: 'Rejected' }, true);

    await sendEmailNotification({
      to: order.clientEmail,
      subject: `Errand ${order.id} Status Update`,
      html: `<p>Your errand <strong>${escapeHtml(order.id)}</strong> could not be fulfilled at this time.</p>
        <p>Reason: ${escapeHtml(rejectionReason || 'Service temporarily unavailable')}</p>
        <p>Please contact support for more information.</p>`
    });

    res.json(order);
  } catch (error) {
    handleError(error, res);
  }
});

export default router;
