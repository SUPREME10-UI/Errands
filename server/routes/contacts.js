import express from 'express';
import { randomUUID } from 'node:crypto';
import { COLLECTIONS, getDb, toMillis } from '../config/db.js';
import { contactLimiter, strictLimiter } from '../middleware/rateLimits.js';
import {
  verifyFirebaseToken,
  requireAdmin,
  getStaffAuditIdentity,
  insertStaffActivity
} from '../middleware/auth.js';
import { schemas, validate, handleError } from '../middleware/validation.js';
import { transporter } from '../services/email.js';

const router = express.Router();

router.get('/api/contact-messages', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore.collection(COLLECTIONS.CONTACT_MESSAGES).get();
    const messages = snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    res.json(messages);
  } catch (error) {
    handleError(error, res);
  }
});

router.get('/api/testimonials', async (req, res) => {
  try {
    const firestore = getDb();
    const snap = await firestore
      .collection(COLLECTIONS.CONTACT_MESSAGES)
      .where('status', '==', 'published')
      .get();

    const testimonials = snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(review => review.privacyConsent === true && String(review.subject || '').startsWith('Client testimonial'))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
      .slice(0, 50)
      .map(review => {
        const legacyRating = String(review.subject || '').match(/^Client testimonial - ([1-5])\/5 stars$/);
        return {
          id: review.id,
          quote: review.message,
          name: review.name,
          title: 'RME Client',
          rating: review.rating || (legacyRating ? Number(legacyRating[1]) : 0),
          createdAt: review.createdAt
        };
      });
    res.json(testimonials);
  } catch (error) {
    handleError(error, res);
  }
});

router.post('/api/contact-messages', contactLimiter, validate(schemas.contactMessage), async (req, res) => {
  try {
    const {
      name, email, phone, subject, message, country, serviceCategory,
      preferredDate, location, preferredContact, privacyConsent, rating
    } = req.validatedBody;
    const isClientTestimonial = subject === 'Client testimonial'
      && Number.isInteger(rating)
      && rating >= 1
      && rating <= 5
      && privacyConsent === true;
    if ((!process.env.SMTP_USER || !process.env.SMTP_PASS) && !isClientTestimonial) {
      return res.status(503).json({ error: 'Enquiry email delivery is not configured.' });
    }

    const id = `msg-${randomUUID()}`;
    const firestore = getDb();
    await firestore.collection(COLLECTIONS.CONTACT_MESSAGES).doc(id).set({
      id,
      name,
      email,
      phone,
      subject,
      message,
      country,
      serviceCategory,
      preferredDate: preferredDate || null,
      location,
      preferredContact,
      privacyConsent,
      rating: rating || null,
      status: 'unread',
      createdAt: new Date().toISOString()
    });

    let emailNotificationSent = true;
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        await transporter.sendMail({
          from: `"Run My Errand Website" <${process.env.SMTP_USER}>`,
          to: process.env.CONTACT_EMAIL || 'info@runmyerrandgh.com',
          replyTo: email,
          subject: isClientTestimonial
            ? 'Website client testimonial'
            : `${subject.startsWith('Quote request:') ? 'Website quote request' : 'Website enquiry'}: ${serviceCategory}`,
          text: [
            `Name: ${name}`,
            `Email: ${email}`,
            `Telephone/WhatsApp: ${phone}`,
            ...(rating ? [`Rating: ${rating}/5 stars`] : []),
            `Country of residence: ${country}`,
            `Service category: ${serviceCategory}`,
            `Preferred date: ${preferredDate || 'Not specified'}`,
            `Location in Ghana: ${location}`,
            `Preferred contact method: ${preferredContact}`,
            '',
            'Request:',
            message,
            '',
            `Privacy consent: ${privacyConsent ? 'Yes' : 'No'}`
          ].join('\n')
        });
      } catch (error) {
        if (!isClientTestimonial) throw error;
        emailNotificationSent = false;
        console.error('Testimonial was saved, but its email notification failed:', error);
      }
    } else {
      emailNotificationSent = false;
      console.warn('Testimonial was saved, but its email notification was skipped because SMTP is not configured.');
    }

    res.status(201).json({ success: true, id, emailNotificationSent });
  } catch (error) {
    handleError(error, res);
  }
});

router.put('/api/contact-messages/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!status || !/^(unread|read|resolved|archived|published)$/.test(status)) {
      return res.status(400).json({ error: 'Invalid status value' });
    }

    const firestore = getDb();
    const ref = firestore.collection(COLLECTIONS.CONTACT_MESSAGES).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Contact message not found' });
    }

    const record = snap.data();
    if (status === 'published') {
      if (!String(record.subject || '').startsWith('Client testimonial')) {
        return res.status(400).json({ error: 'Only client testimonials can be published' });
      }
      if (!record.privacyConsent) {
        return res.status(403).json({ error: 'Publication permission is required' });
      }
    }

    await ref.update({ status });
    res.json({ id, ...record, status });
  } catch (error) {
    handleError(error, res);
  }
});

router.delete('/api/contact-messages/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const firestore = getDb();
    const ref = firestore.collection(COLLECTIONS.CONTACT_MESSAGES).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Contact message not found' });
    }
    await ref.delete();
    const identity = await getStaffAuditIdentity(req);
    await insertStaffActivity(identity, {
      eventType: 'contact_deleted',
      summary: `Deleted contact message ${id}`
    });
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

export default router;
