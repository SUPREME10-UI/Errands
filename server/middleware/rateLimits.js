import rateLimit from 'express-rate-limit';

export const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  skip: req => /\/api\/orders\/[^/]+\/location$/.test(req.path),
  message: 'Too many requests from this IP, please try again later.'
});

export const strictLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // limit sensitive endpoints to 5 requests per hour
  message: 'Too many attempts, please try again later.'
});

export const locationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 180,
  message: 'Too many delivery location updates. Please try again shortly.'
});

export const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // limit auth attempts to 10 per hour
  skipSuccessfulRequests: true,
  message: 'Too many login attempts, please try again later.'
});

export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many enquiries from this IP, please try again later.'
});

export const reverseGeocodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many location lookups. Please enter the pickup address manually or try again later.' }
});
