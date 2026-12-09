import express from 'express';
import { reverseGeocodeLimiter } from '../middleware/rateLimits.js';
import { verifyFirebaseToken, requireAuthenticatedAccount } from '../middleware/auth.js';
import { lookupOpenStreetMapLocation } from '../services/geocode.js';

const router = express.Router();

router.post('/api/location/reverse', reverseGeocodeLimiter, verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  const { latitude, longitude } = req.body || {};
  if (typeof latitude !== 'number' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
    || typeof longitude !== 'number' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return res.status(400).json({ error: 'A valid latitude and longitude are required.' });
  }

  try {
    const displayName = await lookupOpenStreetMapLocation(latitude, longitude);
    res.json({
      displayName,
      attribution: '© OpenStreetMap contributors'
    });
  } catch (error) {
    console.error('OpenStreetMap location lookup failed:', error.message);
    res.status(502).json({ error: error.message || 'Unable to look up this location. Enter the pickup address manually.' });
  }
});


export default router;
