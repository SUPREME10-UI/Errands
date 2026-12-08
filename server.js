import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import mysql from 'mysql2';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import Joi from 'joi';
import admin from 'firebase-admin';
import { validateServiceRequest } from './src/lib/serviceWorkflows.js';
import { normalizeGhanaCardNumber } from './src/lib/ghanaCard.js';
import { isRiderAssignedToOrder } from './src/lib/riderAuthorization.js';
import { canProvisionStaffAccount } from './src/lib/staffAccountAuthorization.js';
import { isAccountBoundToFirebaseIdentity } from './src/lib/accountAuthorization.js';
import { canAccessChatChannel, canAccessStaffDirectChat, chatChannels } from './src/lib/chatAuthorization.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const databaseUrl = process.env.DATABASE_URL;
const parsePositiveInteger = (value, fallback, settingName) => {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`${settingName} must be a positive integer.`);
  }
  return parsed;
};
const mysqlConfig = databaseUrl
  ? (() => {
    const url = new URL(databaseUrl);
    if (url.protocol !== 'mysql:') {
      throw new Error('DATABASE_URL must use the mysql:// scheme.');
    }
    const mysqlSslEnabled = process.env.MYSQL_SSL === 'true';
    const localDatabaseHosts = ['localhost', '127.0.0.1', '::1', '[::1]'];
    if (!localDatabaseHosts.includes(url.hostname.toLowerCase()) && !mysqlSslEnabled) {
      throw new Error('MYSQL_SSL=true is required for non-local database connections.');
    }
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, '')),
      ssl: mysqlSslEnabled ? { rejectUnauthorized: true } : undefined,
      flags: ['FOUND_ROWS'],
      waitForConnections: true,
      connectionLimit: parsePositiveInteger(process.env.MYSQL_CONNECTION_LIMIT, 10, 'MYSQL_CONNECTION_LIMIT'),
      queueLimit: parsePositiveInteger(process.env.MYSQL_QUEUE_LIMIT, 100, 'MYSQL_QUEUE_LIMIT')
    };
  })()
  : null;
const mysqlPool = mysqlConfig ? mysql.createPool(mysqlConfig).promise() : null;

const normalizeMysqlParameter = value => {
  if (value === undefined) return null;
  if (value === null || value instanceof Date || Buffer.isBuffer(value)) return value;
  return typeof value === 'object' ? JSON.stringify(value) : value;
};

async function executeMysqlQuery(connection, sql, params = []) {
  if (!connection) throw new Error('MySQL is not configured. Set DATABASE_URL to a mysql:// connection string.');
  const values = [];
  const statement = sql.replace(/\$(\d+)/g, (_, position) => {
    values.push(normalizeMysqlParameter(params[Number(position) - 1]));
    return '?';
  });
  const [result] = await connection.query(statement, values);
  return Array.isArray(result)
    ? { rows: result, rowCount: result.length }
    : { rows: [], rowCount: result.affectedRows, insertId: result.insertId };
}

const pool = {
  query: (sql, params) => executeMysqlQuery(mysqlPool, sql, params),
  connect: async () => {
    if (!mysqlPool) throw new Error('MySQL is not configured. Set DATABASE_URL to a mysql:// connection string.');
    const connection = await mysqlPool.getConnection();
    return {
      query: (sql, params) => executeMysqlQuery(connection, sql, params),
      release: () => connection.release()
    };
  }
};
const isDuplicateKeyError = error => error?.code === 'ER_DUP_ENTRY' || error?.errno === 1062;

function decodeProfilePicture(value) {
  if (!value) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) {
    const error = new Error('Profile picture must be a JPEG, PNG, or WebP image.');
    error.statusCode = 400;
    throw error;
  }

  const [, mimeType, encodedImage] = match;
  const image = Buffer.from(encodedImage, 'base64');
  if (image.length > 1024 * 1024) {
    const error = new Error('Profile pictures must be no larger than 1 MB after processing.');
    error.statusCode = 400;
    throw error;
  }

  const isJpeg = mimeType === 'image/jpeg'
    && image[0] === 0xff && image[1] === 0xd8
    && image[image.length - 2] === 0xff && image[image.length - 1] === 0xd9;
  const isPng = mimeType === 'image/png'
    && image.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const isWebp = mimeType === 'image/webp'
    && image.toString('ascii', 0, 4) === 'RIFF'
    && image.toString('ascii', 8, 12) === 'WEBP';
  if (!image.length || !(isJpeg || isPng || isWebp)) {
    const error = new Error('The uploaded file is not a valid JPEG, PNG, or WebP image.');
    error.statusCode = 400;
    throw error;
  }

  return { image, mimeType };
}

// ─── Security Headers with Helmet ─────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'frame-src': ["'self'", 'https://www.google.com', 'https://maps.google.com']
    }
  }
}));

// ─── Rate Limiting ────────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  skip: req => /\/api\/orders\/[^/]+\/location$/.test(req.path),
  message: 'Too many requests from this IP, please try again later.'
});

const strictLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // limit sensitive endpoints to 5 requests per hour
  message: 'Too many attempts, please try again later.'
});

const locationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 180,
  message: 'Too many delivery location updates. Please try again shortly.'
});

const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // limit auth attempts to 10 per hour
  skipSuccessfulRequests: true,
  message: 'Too many login attempts, please try again later.'
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many enquiries from this IP, please try again later.'
});

const reverseGeocodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many location lookups. Please enter the pickup address manually or try again later.' }
});

const reverseGeocodeCache = new Map();
let reverseGeocodeQueue = Promise.resolve();
let lastReverseGeocodeAt = 0;

function lookupOpenStreetMapLocation(latitude, longitude) {
  const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  if (reverseGeocodeCache.has(cacheKey)) {
    return Promise.resolve(reverseGeocodeCache.get(cacheKey));
  }

  const lookup = reverseGeocodeQueue.then(async () => {
    if (reverseGeocodeCache.has(cacheKey)) return reverseGeocodeCache.get(cacheKey);

    const wait = Math.max(0, 1000 - (Date.now() - lastReverseGeocodeAt));
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    lastReverseGeocodeAt = Date.now();

    const query = new URLSearchParams({
      format: 'jsonv2',
      lat: String(latitude),
      lon: String(longitude),
      zoom: '18',
      addressdetails: '1'
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
        'User-Agent': 'RunMyErrand/1.0 (location lookup)'
      },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      throw new Error(`OpenStreetMap location lookup failed with status ${response.status}.`);
    }

    const result = await response.json();
    if (typeof result.display_name !== 'string' || !result.display_name.trim()) {
      throw new Error('No nearby place name was found.');
    }

    const displayName = result.display_name.trim();
    if (reverseGeocodeCache.size >= 500) {
      reverseGeocodeCache.delete(reverseGeocodeCache.keys().next().value);
    }
    reverseGeocodeCache.set(cacheKey, displayName);
    return displayName;
  });
  reverseGeocodeQueue = lookup.catch(() => undefined);
  return lookup;
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(limiter); // Apply general rate limit to all routes

// ─── Firebase Admin Initialization ────────────────────────────────────────
try {
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
    : null;
  const options = {
    projectId: serviceAccount?.project_id || process.env.VITE_FIREBASE_PROJECT_ID
  };
  if (serviceAccount) {
    options.credential = admin.credential.cert(serviceAccount);
  }
  admin.initializeApp(options);
} catch (err) {
  console.warn('⚠️ Firebase Admin not fully configured (acceptable in dev)', err.message);
}

// Serve from dist/ (production Vite build) if it exists, otherwise fall back to public/
const staticDir = fs.existsSync(path.join(__dirname, 'dist'))
  ? path.join(__dirname, 'dist')
  : path.join(__dirname, 'public');

// ─── Authentication & Authorization Middleware ─────────────────────────────
async function verifyFirebaseToken(req, res, next) {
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

function requireRoles(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
      const result = await pool.query(
        'SELECT uid, role, name, email, phone FROM users WHERE uid = $1',
        [req.user.uid]
      );
      const account = result.rows[0];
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

const requireAdmin = requireRoles('admin');
const requireAdminOrEmployee = requireRoles('admin', 'employee', 'rider');
const requireAuthenticatedAccount = requireRoles('admin', 'employee', 'rider', 'user');

async function requireSelfOrAdmin(req, res, next) {
  if (req.params.uid === req.user?.uid) return next();
  return requireAdmin(req, res, next);
}

const normalizeCourierName = name => String(name || '')
  .replace(/\s*\([^)]*\)\s*/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

async function getLinkedRiderProfile(email) {
  if (!email) return null;
  const result = await pool.query(
    `SELECT id, name, phone, vehicle_type as "vehicleType", plate, color, status
     FROM riders
     WHERE lower(email) = lower($1) AND staff_type = 'rider'
     LIMIT 2`,
    [email]
  );
  return result.rows.length === 1 ? result.rows[0] : null;
}

async function getStaffDirectChatProfile(req, requestedStaffId) {
  let result;
  if (req.account.role === 'admin') {
    result = await pool.query(
      `SELECT id, name, staff_type as "staffType"
       FROM riders
       WHERE id = $1 AND staff_type IN ('employee', 'rider')`,
      [requestedStaffId]
    );
  } else {
    if (!['employee', 'rider'].includes(req.account.role) || requestedStaffId !== 'me') return null;
    result = await pool.query(
      `SELECT id, name, staff_type as "staffType"
       FROM riders
       WHERE lower(email) = lower($1) AND staff_type = $2
       LIMIT 2`,
      [req.account.email, req.account.role]
    );
    if (result.rows.length !== 1) return null;
  }

  const profile = result.rows[0];
  if (!canAccessStaffDirectChat({ role: req.account.role, staffId: profile?.id }, profile)) return null;
  return profile;
}

async function getStaffAuditIdentity(req, client = pool) {
  const profileResult = req.account.email
    ? await client.query(
      `SELECT id, name FROM riders
       WHERE lower(email) = lower($1) AND staff_type = $2
       ORDER BY created_at DESC LIMIT 1`,
      [req.account.email, req.account.role]
    )
    : { rows: [] };
  const profile = profileResult.rows[0];
  return {
    staffUid: req.user.uid,
    staffId: profile?.id || null,
    staffName: profile?.name || req.account.name || req.account.email,
    staffEmail: req.account.email,
    staffType: req.account.role
  };
}

async function insertStaffActivity(client, identity, activity) {
  await client.query(
    `INSERT INTO staff_activity_logs
       (staff_uid, staff_id, staff_name, staff_email, staff_type, event_type, summary,
      order_id, order_category, duration_seconds, session_id, last_seen_at)
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
           CASE WHEN $6 = 'session' THEN CURRENT_TIMESTAMP ELSE NULL END)`,
    [
      identity.staffUid, identity.staffId, identity.staffName, identity.staffEmail,
      identity.staffType, activity.eventType, activity.summary, activity.orderId || null,
      activity.orderCategory || null, activity.durationSeconds ?? null, activity.sessionId || null
    ]
  );
}

async function getOrderLocationAccess(user, order) {
  const result = await pool.query(
    'SELECT role, name, email FROM users WHERE uid = $1',
    [user.uid]
  );
  const account = result.rows[0];
  if (!account) return { canView: false, isAssignedCourier: false, role: null };

  const linkedCourier = account.role === 'rider' ? await getLinkedRiderProfile(user.email) : null;
  const isAssignedCourier = account.role === 'rider' && isRiderAssignedToOrder(linkedCourier, order);

  return {
    canView: account.role === 'admin' || account.role === 'employee' || isAssignedCourier || order.userId === user.uid,
    isAssignedCourier,
    role: account.role
  };
}

// ─── Input Validation Schemas ────────────────────────────────────────────
const schemas = {
  user: Joi.object({
    uid: Joi.string().required(),
    email: Joi.string().email().required(),
    name: Joi.string().max(255),
    phone: Joi.string().max(100),
    address: Joi.string().max(500)
  }),
  profileUpdate: Joi.object({
    name: Joi.string().trim().min(1).max(255).required(),
    phone: Joi.string().trim().max(100).allow('').default(''),
    address: Joi.string().trim().max(500).allow('').default('')
  }),
  order: Joi.object({
    category: Joi.string().required().max(255),
    pickupLocation: Joi.string().trim().max(500).allow('').default(''),
    dropoffLocation: Joi.string().trim().max(500).allow('').default(''),
    serviceDetails: Joi.object()
      .max(30)
      .pattern(/^[a-zA-Z][a-zA-Z0-9]*$/, Joi.string().trim().max(1000).allow(''))
      .default({}),
    description: Joi.string().required().max(2000),
    urgency: Joi.string().valid('Standard', 'Urgent', 'Express').default('Standard'),
    clientName: Joi.string().max(255),
    clientEmail: Joi.string().email(),
    userId: Joi.string().required(),
    status: Joi.string().max(100),
    createdAt: Joi.date().iso()
  }),
  service: Joi.object({
    id: Joi.string().max(255),
    title: Joi.string().trim().required().max(255),
    badge: Joi.string().max(100),
    desc: Joi.string().max(2000),
    iconName: Joi.string().max(100),
    basePrice: Joi.number().min(0).default(0),
    bullets: Joi.array().items(Joi.string().max(255)).max(10).default([]),
    workflowConfig: Joi.object({
      pricingMode: Joi.string().valid('fixed', 'starting', 'quote').default('quote'),
      handlingTitle: Joi.string().trim().max(120).allow(''),
      description: Joi.string().trim().max(2000).allow(''),
      locationMode: Joi.string().valid('none', 'single', 'optional-single', 'route', 'optional-route').required(),
      locationLabel: Joi.string().trim().max(120).allow(''),
      locationPrompt: Joi.string().trim().max(500).allow(''),
      fields: Joi.array().max(20).items(Joi.object({
        name: Joi.string().pattern(/^[a-zA-Z][a-zA-Z0-9]*$/).max(64).required(),
        label: Joi.string().trim().min(1).max(120).required(),
        type: Joi.string().valid('text', 'textarea', 'number', 'date', 'select').required(),
        required: Joi.boolean().default(false),
        options: Joi.array().items(Joi.string().trim().min(1).max(100)).max(30).default([])
      }).unknown(false)).default([]),
      steps: Joi.array().items(Joi.string().trim().min(1).max(500)).min(1).max(20).required(),
      note: Joi.string().trim().max(1000).allow('')
    }).unknown(false)
  }),
  contactMessage: Joi.object({
    name: Joi.string().required().max(255),
    email: Joi.string().email().required(),
    phone: Joi.string().required().max(100),
    subject: Joi.string().required().max(255),
    message: Joi.string().required().max(5000),
    country: Joi.string().required().max(255),
    serviceCategory: Joi.string().valid(
      'Personal Errands & Lifestyle Support',
      'Corporate & Business Support',
      'Property & House Management',
      'Site Inspection & Project Support',
      'Documentation & Compliance Assistance',
      'Diaspora & International Client Support',
      'Other'
    ).required(),
    preferredDate: Joi.string().isoDate().allow('').optional(),
    location: Joi.string().required().max(1000),
    preferredContact: Joi.string().valid('Email', 'Telephone', 'WhatsApp').required(),
    privacyConsent: Joi.boolean().valid(true).required(),
    rating: Joi.number().integer().min(1).max(5).optional(),
    website: Joi.string().allow('').max(0).optional()
  })
};

const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ error: 'Invalid input', details: error.details.map(d => d.message) });
  }
  req.validatedBody = value;
  next();
};

// ─── Centralized Error Handler ────────────────────────────────────────────
const isDev = process.env.NODE_ENV !== 'production';
const handleError = (err, res) => {
  console.error('Error:', err);
  if (isDev) {
    res.status(500).json({ error: err.message, stack: err.stack });
  } else {
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Verify connection
pool.query('SELECT CURRENT_TIMESTAMP AS now')
  .then(result => console.log('✅ Connected to MySQL at:', result.rows[0].now))
  .catch(error => console.error('❌ MySQL connection error:', error.message));

// Database initialization
async function ensureColumn(table, column, definition) {
  const result = await pool.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = $1 AND COLUMN_NAME = $2`,
    [table, column]
  );
  if (Number(result.rows[0].count) === 0) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function ensureIndex(table, index, columns) {
  const result = await pool.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = $1 AND INDEX_NAME = $2`,
    [table, index]
  );
  if (Number(result.rows[0].count) === 0) {
    await pool.query(`CREATE INDEX \`${index}\` ON \`${table}\` (${columns})`);
  }
}

async function applySchema() {
  const schema = fs.readFileSync(path.join(__dirname, 'database', 'schema.sql'), 'utf8');
  const statements = schema.split(';').map(statement => statement.trim()).filter(Boolean);
  for (const statement of statements) {
    await pool.query(statement);
  }
}

async function initDb() {
  try {
    await applySchema();

    await ensureColumn('users', 'profile_picture', 'MEDIUMBLOB');
    await ensureColumn('users', 'profile_picture_mime', 'VARCHAR(50)');
    await ensureColumn('orders', 'client_phone', 'VARCHAR(100)');
    await ensureColumn('orders', 'service_details', 'JSON NULL');
    await ensureColumn('orders', 'rider_latitude', 'DOUBLE');
    await ensureColumn('orders', 'rider_longitude', 'DOUBLE');
    await ensureColumn('orders', 'rider_location_updated_at', 'TIMESTAMP NULL');
    await ensureColumn('orders', 'rider_id', 'VARCHAR(255) NULL');
    await ensureIndex('orders', 'idx_orders_rider_id', 'rider_id');
    await ensureColumn('chat_messages', 'channel', "VARCHAR(20) NOT NULL DEFAULT 'frontdesk'");
    await ensureIndex(
      'chat_messages',
      'idx_chat_messages_order_channel_created',
      'order_id, `channel`, created_at'
    );
    await pool.query(
      `UPDATE chat_messages
       SET \`channel\` = 'rider'
       WHERE sender_type = 'courier' AND \`channel\` = 'frontdesk'`
    );
    await ensureColumn('services', 'workflow_config', 'JSON NULL');
    await pool.query(`
      UPDATE orders AS order_record
      JOIN users AS account ON order_record.user_id = account.uid
      SET order_record.client_phone = account.phone
      WHERE order_record.client_phone IS NULL
        AND account.phone IS NOT NULL
        AND account.phone <> ''
    `);

    await ensureColumn('contact_messages', 'country_of_residence', 'VARCHAR(255)');
    await ensureColumn('contact_messages', 'service_category', 'VARCHAR(255)');
    await ensureColumn('contact_messages', 'preferred_date', 'DATE');
    await ensureColumn('contact_messages', 'assignment_location', 'TEXT');
    await ensureColumn('contact_messages', 'preferred_contact', 'VARCHAR(50)');
    await ensureColumn('contact_messages', 'privacy_consent', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await ensureColumn('contact_messages', 'rating', 'TINYINT');

    await ensureColumn('riders', 'staff_type', "VARCHAR(50) DEFAULT 'rider'");
    await ensureColumn('riders', 'email', 'VARCHAR(255)');
    await ensureColumn('riders', 'ghana_card_number', 'VARCHAR(20)');
    await ensureColumn('riders', 'profile_picture', 'MEDIUMBLOB');
    await ensureColumn('riders', 'profile_picture_mime', 'VARCHAR(50)');
    await pool.query(`
      UPDATE orders order_record
      JOIN (
        SELECT MIN(id) as id,
               LOWER(TRIM(SUBSTRING_INDEX(name, '(', 1))) as normalized_name
        FROM riders
        WHERE staff_type = 'rider'
        GROUP BY LOWER(TRIM(SUBSTRING_INDEX(name, '(', 1)))
        HAVING COUNT(*) = 1
      ) rider_profile
        ON LOWER(TRIM(SUBSTRING_INDEX(order_record.rider_name, '(', 1))) = rider_profile.normalized_name
      SET order_record.rider_id = rider_profile.id
      WHERE order_record.rider_id IS NULL
        AND order_record.rider_name IS NOT NULL
        AND order_record.rider_name <> ''
    `);

    const legacyUserResult = await pool.query(
      `SELECT name, email FROM users
       WHERE role = 'rider' AND email IS NOT NULL AND email <> ''`
    );
    const legacyUsersByName = new Map();
    for (const user of legacyUserResult.rows) {
      const normalizedName = normalizeCourierName(user.name);
      if (!normalizedName) continue;
      const matches = legacyUsersByName.get(normalizedName) || [];
      matches.push(user.email);
      legacyUsersByName.set(normalizedName, matches);
    }
    const legacyRiders = await pool.query('SELECT id, name FROM riders WHERE email IS NULL OR email = \'\'');
    for (const rider of legacyRiders.rows) {
      const emails = legacyUsersByName.get(normalizeCourierName(rider.name)) || [];
      if (emails.length === 1) {
        await pool.query(
          "UPDATE riders SET email = $1 WHERE id = $2 AND (email IS NULL OR email = '')",
          [emails[0], rider.id]
        );
      }
    }

    await ensureColumn('staff_activity_logs', 'last_seen_at', 'TIMESTAMP NULL');
    await pool.query(`
      UPDATE staff_activity_logs
      SET last_seen_at = occurred_at
      WHERE event_type = 'session' AND last_seen_at IS NULL
    `);
    await ensureIndex('staff_activity_logs', 'staff_activity_logs_occurred_at_idx', 'occurred_at DESC');
    await ensureIndex('staff_activity_logs', 'staff_activity_logs_staff_uid_idx', 'staff_uid, occurred_at DESC');

    console.log('✅ All database tables verified / created.');

    // Seed services if empty
    const checkServices = await pool.query('SELECT COUNT(*) AS count FROM services');
    if (parseInt(checkServices.rows[0].count) === 0) {
      console.log('🌱 Seeding initial services catalogue...');
      const defaultServices = [
        {
          id: "service-1",
          title: "Personal & Corporate Errands",
          badge: "Corporate",
          desc: "Personal and business errands, administrative assistance and practical day-to-day coordination.",
          bullets: ["Corporate document filing", "Office supplies and vendor coordination", "Scheduled personal or business assistance"],
          iconName: "Briefcase",
          basePrice: 50
        },
        {
          id: "service-2",
          title: "Parcel Pickup & Delivery",
          badge: "Logistics",
          desc: "Coordinated collection and handover for parcels and documents when transport is required.",
          bullets: ["Scheduled document collection", "Agreed pickup and handover points", "Handling instructions confirmed in advance"],
          iconName: "Truck",
          basePrice: 50
        },
        {
          id: "service-3",
          title: "Travel & Support",
          badge: "Support",
          desc: "On-ground coordination for arrivals, guests, appointments and other agreed travel needs.",
          bullets: ["Arrival and guest coordination", "Airport or hotel support", "Travel-related appointments and follow-up"],
          iconName: "Plane",
          basePrice: 80
        },
        {
          id: "service-4",
          title: "Shopping & Vendor Services",
          badge: "Personal",
          desc: "Client-approved sourcing, purchasing and vendor coordination within an agreed budget.",
          bullets: ["Shopping and product sourcing", "Vendor liaison and purchasing", "Receipts and approved spending updates"],
          iconName: "ShoppingCart",
          basePrice: 60
        },
        {
          id: "service-5",
          title: "House Management",
          badge: "Property",
          desc: "Property checks, tenant communication and maintenance coordination within an agreed scope.",
          bullets: ["Property condition checks", "Maintenance and service-provider coordination", "Tenant communication and reporting"],
          iconName: "Home",
          basePrice: 120
        },
        {
          id: "service-6",
          title: "Documentation & Compliance Assistance",
          badge: "Compliance",
          desc: "Administrative coordination for document collection, appointments, submissions and follow-ups.",
          bullets: ["Document collection and submission coordination", "Appointment and process follow-up", "Administrative support (no legal advice)"],
          iconName: "FileText",
          basePrice: 150
        },
        {
          id: "service-7",
          title: "Site Inspection Updates",
          badge: "Inspections",
          desc: "On-ground site visits and progress updates based on a client-agreed checklist and reporting format.",
          bullets: ["Site observations and agreed photo updates", "Progress checks against supplied instructions", "Written updates for client review"],
          iconName: "Camera",
          basePrice: 250
        }
      ];

      for (const service of defaultServices) {
        await pool.query(
          `INSERT INTO services (id, title, badge, desc_text, icon_name, base_price, bullets)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [service.id, service.title, service.badge, service.desc, service.iconName, service.basePrice, JSON.stringify(service.bullets)]
        );
      }
      console.log('🌱 Services catalogue successfully seeded.');
    }

    // Seed admin users if none exist
    const checkAdmins = await pool.query("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'");
    if (parseInt(checkAdmins.rows[0].count) === 0) {
      console.log('🔐 Seeding admin users...');
      const adminUsers = [
        {
          uid: 'admin-master-001',
          email: 'admin@runmyerrand.com',
          name: 'Admin Master',
          phone: '+233 24 000 0001'
        },
        {
          uid: 'admin-support-001',
          email: 'support@runmyerrand.com',
          name: 'Support Admin',
          phone: '+233 24 000 0002'
        }
      ];

      for (const admin of adminUsers) {
        await pool.query(
          `INSERT INTO users (uid, email, role, name, phone, address)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON DUPLICATE KEY UPDATE uid = VALUES(uid)`,
          [admin.uid, admin.email, 'admin', admin.name, admin.phone, 'Admin Office, Accra']
        );
      }
      console.log('🔐 Admin users seeded successfully.');
      console.log('📧 Admin Credentials:');
      console.log('   Email: admin@runmyerrand.com (uid: admin-master-001)');
      console.log('   Email: support@runmyerrand.com (uid: admin-support-001)');
    }
  } catch (error) {
    console.error('❌ Error initializing database:', error);
  }
}

initDb();

// ─── Email Transporter Setup ────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

async function sendEmailNotification({ to, subject, html }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('SMTP credentials are not configured; email notification skipped.');
    return;
  }

  try {
    await transporter.sendMail({
      from: `"Errands Support" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html
    });
  } catch (error) {
    console.error('Email notification failed:', error.message);
  }
}

async function sendStaffPasswordSetupEmail({ to, name, role, resetLink }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    const error = new Error('Staff login invitations are unavailable until SMTP is configured.');
    error.statusCode = 503;
    throw error;
  }

  const roleLabel = role === 'employee' ? 'front desk employee' : 'rider';
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(resetLink);
  try {
    await transporter.sendMail({
      from: `"Run My Errand" <${process.env.SMTP_USER}>`,
      to,
      subject: 'Set up your Run My Errand staff account',
      text: `Hello ${name},\n\nA Run My Errand ${roleLabel} account is ready for you. Use this secure link to set your password:\n${resetLink}\n\nIf you did not expect this email, contact your administrator.`,
      html: `<p>Hello ${safeName},</p>
        <p>A Run My Errand ${escapeHtml(roleLabel)} account is ready for you.</p>
        <p>Use the secure link below to set your password:</p>
        <p><a href="${safeLink}">Set your password</a></p>
        <p>If you did not expect this email, contact your administrator.</p>`
    });
  } catch (sendError) {
    console.error('Staff password setup email failed:', sendError.message);
    const error = new Error('Unable to send the password setup link. Check email configuration and try again.');
    error.statusCode = 502;
    throw error;
  }
}

// ─── Dynamic env-config endpoint ─────────────────────────────────────────────
// Exposes only VITE_* env vars to the browser as window.__ENV__
// This allows the static JS files to read Firebase config without hardcoding it.
app.get('/js/env-config.js', (req, res) => {
  const env = {
    VITE_FIREBASE_API_KEY:              process.env.VITE_FIREBASE_API_KEY              || '',
    VITE_FIREBASE_AUTH_DOMAIN:          process.env.VITE_FIREBASE_AUTH_DOMAIN          || '',
    VITE_FIREBASE_PROJECT_ID:           process.env.VITE_FIREBASE_PROJECT_ID           || '',
    VITE_FIREBASE_STORAGE_BUCKET:       process.env.VITE_FIREBASE_STORAGE_BUCKET       || '',
    VITE_FIREBASE_MESSAGING_SENDER_ID:  process.env.VITE_FIREBASE_MESSAGING_SENDER_ID  || '',
    VITE_FIREBASE_APP_ID:               process.env.VITE_FIREBASE_APP_ID               || '',
  };

  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Cache-Control', 'no-store'); // Never cache — env can change on redeploy
  res.send(`window.__ENV__ = ${JSON.stringify(env)};`);
});
// ─────────────────────────────────────────────────────────────────────────────

// ─── MySQL-backed API Endpoints ──────────────────────────────────────────────

app.post('/api/location/reverse', reverseGeocodeLimiter, async (req, res) => {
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

// 1. Users Profile
app.get('/api/users', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query('SELECT uid, email, role, name, phone, address, created_at as "createdAt" FROM users ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/users/:uid/role', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    const { role } = req.body;
    if (!['user', 'employee', 'rider', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid user role' });
    }
    const result = await pool.query('UPDATE users SET role = $1 WHERE uid = $2', [role, uid]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'User not found' });
    const updatedUser = await pool.query(
      'SELECT uid, email, role, name, phone, address, created_at as "createdAt" FROM users WHERE uid = $1',
      [uid]
    );
    res.json(updatedUser.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/users/:uid/profile', verifyFirebaseToken, validate(schemas.profileUpdate), async (req, res) => {
  if (req.params.uid !== req.user.uid) {
    return res.status(403).json({ error: 'You can only update your own account details.' });
  }

  try {
    const accountResult = await pool.query(
      'SELECT email, role FROM users WHERE uid = $1',
      [req.user.uid]
    );
    const account = accountResult.rows[0];
    if (!account) return res.status(404).json({ error: 'User profile not found.' });

    const { name, phone, address } = req.validatedBody;
    await pool.query(
      'UPDATE users SET name = $1, phone = $2, address = $3 WHERE uid = $4',
      [name, phone, address, req.user.uid]
    );
    if (['employee', 'rider'].includes(account.role)) {
      await pool.query(
        'UPDATE riders SET name = $1, phone = $2 WHERE LOWER(email) = LOWER($3)',
        [name, phone, account.email]
      );
    }

    const updatedUser = await pool.query(
      'SELECT uid, email, role, name, phone, address, created_at as "createdAt", profile_picture IS NOT NULL as "hasProfilePicture" FROM users WHERE uid = $1',
      [req.user.uid]
    );
    res.json(updatedUser.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

app.get('/api/users/:uid', verifyFirebaseToken, requireSelfOrAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    
    // Validate uid format
    if (!/^[a-zA-Z0-9_-]+$/.test(uid)) {
      return res.status(400).json({ error: 'Invalid user ID format' });
    }
    
    const result = await pool.query(
      'SELECT uid, email, role, name, phone, address, created_at, profile_picture IS NOT NULL as "hasProfilePicture" FROM users WHERE uid = $1',
      [uid]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

app.get('/api/users/:uid/profile-picture', verifyFirebaseToken, requireSelfOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT profile_picture as "profilePicture", profile_picture_mime as "profilePictureMime" FROM users WHERE uid = $1',
      [req.params.uid]
    );
    const profile = result.rows[0];
    if (!profile?.profilePicture) {
      return res.status(204).end();
    }

    res.set({
      'Content-Type': profile.profilePictureMime,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    });
    res.send(profile.profilePicture);
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/users/:uid/profile-picture', verifyFirebaseToken, async (req, res) => {
  if (req.params.uid !== req.user.uid) {
    return res.status(403).json({ error: 'You can only update your own profile picture.' });
  }

  try {
    const profilePicture = decodeProfilePicture(req.body.profilePicture);
    if (!profilePicture) {
      return res.status(400).json({ error: 'A profile picture is required.' });
    }

    const result = await pool.query(
      `UPDATE users
       SET profile_picture = $1, profile_picture_mime = $2
       WHERE uid = $3`,
      [profilePicture.image, profilePicture.mimeType, req.user.uid]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User profile not found.' });
    }
    res.json({ hasProfilePicture: true });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    handleError(error, res);
  }
});

app.post('/api/staff-audit/sessions', verifyFirebaseToken, requireRoles('employee', 'rider'), async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || '');
    if (!/^[A-Za-z0-9._:-]{8,255}$/.test(sessionId)) {
      return res.status(400).json({ error: 'A valid session identifier is required.' });
    }

    const identity = await getStaffAuditIdentity(req);
    await insertStaffActivity(pool, identity, {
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

app.put('/api/staff-audit/sessions/:sessionId', verifyFirebaseToken, requireRoles('employee', 'rider'), async (req, res) => {
  try {
    const { sessionId } = req.params;
    const result = await pool.query(
      `UPDATE staff_activity_logs
       SET ended_at = COALESCE(ended_at, CURRENT_TIMESTAMP),
           duration_seconds = COALESCE(
             duration_seconds,
             GREATEST(0, TIMESTAMPDIFF(SECOND, occurred_at, CURRENT_TIMESTAMP))
           )
       WHERE session_id = $1 AND staff_uid = $2 AND event_type = 'session'`,
      [sessionId, req.user.uid]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'The active staff session could not be found.' });
    }
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/staff-audit/sessions/:sessionId/heartbeat', verifyFirebaseToken, requireRoles('employee', 'rider'), async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE staff_activity_logs
       SET last_seen_at = CURRENT_TIMESTAMP
       WHERE session_id = $1 AND staff_uid = $2 AND event_type = 'session' AND ended_at IS NULL`,
      [req.params.sessionId, req.user.uid]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'The active staff session could not be found.' });
    }
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

app.get('/api/staff-activity-logs', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, staff_uid as "staffUid", staff_id as "staffId",
              staff_name as "staffName", staff_email as "staffEmail",
              staff_type as "staffType", event_type as "eventType", summary,
              order_id as "orderId", order_category as "orderCategory",
              occurred_at as "occurredAt",
              COALESCE(ended_at, CASE
                WHEN event_type = 'session' AND last_seen_at < CURRENT_TIMESTAMP - INTERVAL 5 MINUTE
                  THEN last_seen_at
                ELSE NULL
              END) as "endedAt",
              (event_type = 'session' AND ended_at IS NULL
                AND last_seen_at >= CURRENT_TIMESTAMP - INTERVAL 5 MINUTE) as "isActive",
              (event_type = 'session' AND ended_at IS NULL
                AND last_seen_at < CURRENT_TIMESTAMP - INTERVAL 5 MINUTE) as "isStale",
              CASE
                WHEN event_type = 'session'
                  THEN GREATEST(0, TIMESTAMPDIFF(SECOND, occurred_at,
                    COALESCE(ended_at, LEAST(COALESCE(last_seen_at, occurred_at), CURRENT_TIMESTAMP))))
                ELSE duration_seconds
              END as "durationSeconds"
       FROM staff_activity_logs
       ORDER BY occurred_at DESC
       LIMIT 500`
    );
    res.json(result.rows);
  } catch (error) {
    handleError(error, res);
  }
});

app.post('/api/users', authLimiter, verifyFirebaseToken, validate(schemas.user), async (req, res) => {
  try {
    const { uid, email, name, phone, address } = req.validatedBody;
    if (uid !== req.user.uid) {
      return res.status(403).json({ error: 'You can only create your own account profile.' });
    }
    if (!isAccountBoundToFirebaseIdentity({ email }, req.user)) {
      return res.status(403).json({ error: 'Account email must match the authenticated Firebase identity.' });
    }

    await pool.query(
      `INSERT INTO users (uid, email, role, name, phone, address)
       VALUES ($1, $2, 'user', $3, $4, $5)
       ON DUPLICATE KEY UPDATE
         email = VALUES(email),
         role = COALESCE(users.role, VALUES(role)),
         name = VALUES(name),
         phone = VALUES(phone),
         address = VALUES(address)`,
      [uid, email, name || '', phone || '', address || '']
    );
    const savedUser = await pool.query(
      'SELECT uid, email, role, name, phone, address, created_at, profile_picture IS NOT NULL as "hasProfilePicture" FROM users WHERE uid = $1',
      [uid]
    );
    res.json(savedUser.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

// 2. Services Catalogue
app.get('/api/services', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, title, badge, desc_text as `desc`, icon_name as "iconName", base_price as "basePrice", bullets, workflow_config as "workflowConfig" FROM services ORDER BY created_at ASC');
    const services = result.rows.map(row => {
      let bullets = row.bullets;
      if (typeof bullets === 'string') {
        try { bullets = JSON.parse(bullets); } catch (e) {}
      }
      let workflowConfig = row.workflowConfig;
      if (typeof workflowConfig === 'string') {
        try { workflowConfig = JSON.parse(workflowConfig); } catch (error) {
          console.error('Unable to parse service workflow config:', error.message);
          workflowConfig = null;
        }
      }
      return {
        ...row,
        bullets: Array.isArray(bullets) ? bullets : [],
        workflowConfig: workflowConfig && typeof workflowConfig === 'object' ? workflowConfig : null
      };
    });
    res.json(services);
  } catch (error) {
    handleError(error, res);
  }
});

app.post('/api/services', strictLimiter, verifyFirebaseToken, requireAdmin, validate(schemas.service), async (req, res) => {
  try {
    const { id, title, badge, desc, iconName, basePrice, bullets, workflowConfig } = req.validatedBody;
    const serviceId = id || `service-${Date.now()}`;
    await pool.query(
      `INSERT INTO services (id, title, badge, desc_text, icon_name, base_price, bullets, workflow_config)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         badge = VALUES(badge),
         desc_text = VALUES(desc_text),
         icon_name = VALUES(icon_name),
         base_price = VALUES(base_price),
         bullets = VALUES(bullets),
         workflow_config = VALUES(workflow_config)`,
      [
        serviceId, title, badge || '', desc || '', iconName || 'Briefcase',
        Number(basePrice) || 0, JSON.stringify(bullets || []),
        workflowConfig ? JSON.stringify(workflowConfig) : null
      ]
    );
    const savedService = await pool.query(
      'SELECT id, title, badge, desc_text as `desc`, icon_name as "iconName", base_price as "basePrice", bullets, workflow_config as "workflowConfig" FROM services WHERE id = $1',
      [serviceId]
    );
    res.json(savedService.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

app.delete('/api/services/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate id format
    if (!/^service-/.test(id)) {
      return res.status(400).json({ error: 'Invalid service ID' });
    }
    
    await pool.query('DELETE FROM services WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

// 3. Orders Management
app.get('/api/orders', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const { userId } = req.query;
    const sharedFields = `id, category, pickup_location as "pickupLocation", dropoff_location as "dropoffLocation",
                          service_details as "serviceDetails",
                          description, urgency, client_name as "clientName", client_phone as "clientPhone",
                          status, created_at as "createdAt",
                          rider_id as "riderId", rider_name as "riderName", rider_phone as "riderPhone",
                          rider_vehicle_type as "riderVehicleType", rider_plate as "riderPlate",
                          rider_color as "riderColor"`;
    let result;

    if (req.account.role === 'admin' || req.account.role === 'employee') {
      const fields = `id, category, pickup_location as "pickupLocation", dropoff_location as "dropoffLocation",
                      service_details as "serviceDetails",
                      description, urgency, client_name as "clientName", client_phone as "clientPhone", client_email as "clientEmail",
                      user_id as "userId", status, created_at as "createdAt", rider_id as "riderId", rider_name as "riderName",
                      rider_phone as "riderPhone", rider_vehicle_type as "riderVehicleType",
                      rider_plate as "riderPlate", rider_color as "riderColor"`;
      result = userId
        ? await pool.query(`SELECT ${fields} FROM orders WHERE user_id = $1 ORDER BY created_at DESC`, [userId])
        : await pool.query(`SELECT ${fields} FROM orders ORDER BY created_at DESC`);
    } else if (req.account.role === 'rider') {
      if (userId) return res.status(403).json({ error: 'Riders cannot access customer order lists.' });
      const courier = await getLinkedRiderProfile(req.user.email);
      if (!courier) {
        return res.status(403).json({ error: 'Courier profile is not linked to this rider account.' });
      }
      result = await pool.query(
        `SELECT ${sharedFields}
         FROM orders
        WHERE rider_id = $1
          AND pickup_location IS NOT NULL AND pickup_location <> ''
          AND dropoff_location IS NOT NULL AND dropoff_location <> ''
         ORDER BY created_at DESC`,
        [courier.id]
      );
    } else {
      if (userId && userId !== req.user.uid) {
        return res.status(403).json({ error: 'You can only access your own orders.' });
      }
      result = await pool.query(
        `SELECT ${sharedFields}, client_email as "clientEmail", user_id as "userId"
         FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
        [req.user.uid]
      );
    }
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/orders/:id/location', locationLimiter, verifyFirebaseToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT user_id as "userId", rider_id as "riderId", rider_name as "riderName", status,
              rider_latitude as latitude, rider_longitude as longitude,
              rider_location_updated_at as "updatedAt"
       FROM orders WHERE id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = result.rows[0];
    const access = await getOrderLocationAccess(req.user, order);
    if (!access.canView) {
      return res.status(403).json({ error: 'You do not have access to this delivery location.' });
    }

    const isInTransit = order.status === 'Out for Delivery';
    res.json({
      latitude: isInTransit ? order.latitude : null,
      longitude: isInTransit ? order.longitude : null,
      updatedAt: isInTransit ? order.updatedAt : null
    });
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/orders/:id/location', locationLimiter, verifyFirebaseToken, async (req, res) => {
  try {
    const { latitude, longitude } = req.body || {};
    if (typeof latitude !== 'number' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || typeof longitude !== 'number' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    }

    const orderResult = await pool.query(
      `SELECT user_id as "userId", rider_id as "riderId", rider_name as "riderName", status
       FROM orders WHERE id = $1`,
      [req.params.id]
    );
    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderResult.rows[0];
    const access = await getOrderLocationAccess(req.user, order);
    if (!access.isAssignedCourier) {
      return res.status(403).json({ error: 'Only the assigned courier can share delivery location.' });
    }
    if (order.status !== 'Out for Delivery') {
      return res.status(409).json({ error: 'Location sharing is only enabled while the delivery is out for delivery.' });
    }

    const updateResult = await pool.query(
      `UPDATE orders
       SET rider_latitude = $1, rider_longitude = $2, rider_location_updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND status = 'Out for Delivery' AND rider_id = $4`,
      [latitude, longitude, req.params.id, order.riderId]
    );
    if (updateResult.rowCount === 0) {
      return res.status(409).json({ error: 'Delivery status or assignment changed. Refresh and try again.' });
    }
    const result = await pool.query(
      `SELECT rider_latitude as latitude, rider_longitude as longitude,
              rider_location_updated_at as "updatedAt"
       FROM orders WHERE id = $1`,
      [req.params.id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

app.post('/api/orders', verifyFirebaseToken, requireRoles('user', 'admin'), validate(schemas.order), async (req, res) => {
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
    const serviceResult = await pool.query(
      'SELECT workflow_config as "workflowConfig" FROM services WHERE lower(title) = lower($1) LIMIT 1',
      [category]
    );
    let workflowConfig = serviceResult.rows[0]?.workflowConfig || null;
    if (typeof workflowConfig === 'string') {
      try {
        workflowConfig = JSON.parse(workflowConfig);
      } catch (error) {
        console.error('Unable to parse service workflow config for order validation:', error.message);
        return res.status(500).json({ error: 'Unable to validate this service request. Please try again later.' });
      }
    }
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

    const id = `order-${Date.now()}`;
    const dateStr = req.account.role === 'admin' && createdAt ? createdAt : new Date().toISOString();

    await pool.query(
      `INSERT INTO orders (id, category, pickup_location, dropoff_location, service_details, description, urgency, client_name, client_phone, client_email, user_id, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        id, category, pickupLocation || null, dropoffLocation || null, serviceDetails, description, urgency,
        req.account.role === 'admin' ? clientName || req.account.name : req.account.name,
        req.account.role === 'admin' ? null : req.account.phone,
        req.account.role === 'admin' ? clientEmail || req.account.email : req.account.email,
        req.account.role === 'admin' ? userId : req.user.uid,
        'Pending Assignment', dateStr
      ]
    );
    const result = await pool.query(
      `SELECT id, category, pickup_location as "pickupLocation", dropoff_location as "dropoffLocation",
              service_details as "serviceDetails",
              description, urgency, client_name as "clientName", client_phone as "clientPhone", client_email as "clientEmail",
              user_id as "userId", status, created_at as "createdAt"
       FROM orders WHERE id = $1`,
      [id]
    );
    const order = result.rows[0];
    await sendEmailNotification({
      to: [order.clientEmail, 'info@runmyerrandgh.com'].filter(Boolean),
      subject: `New Service Request: ${order.id} [${order.urgency}]`,
      html: `<h2>New Service Request</h2>
        <p><strong>ID:</strong> ${escapeHtml(order.id)}</p>
        <p><strong>Category:</strong> ${escapeHtml(order.category)}</p>
        ${order.pickupLocation ? `<p><strong>Pickup:</strong> ${escapeHtml(order.pickupLocation)}</p>` : ''}
        ${order.dropoffLocation ? `<p><strong>Drop-off:</strong> ${escapeHtml(order.dropoffLocation)}</p>` : ''}
        <p><strong>Service details:</strong></p>
        <ul>${Object.entries(order.serviceDetails || {}).filter(([, value]) => value).map(([key, value]) => `<li>${escapeHtml(key.replace(/([A-Z])/g, ' $1'))}: ${escapeHtml(value)}</li>`).join('')}</ul>
        <p><strong>Priority:</strong> ${escapeHtml(order.urgency)}</p>
        <p><strong>Client:</strong> ${escapeHtml(order.clientEmail)}</p>
        <hr><p>${escapeHtml(order.description)}</p>`
    });
    res.json(order);
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/orders/:id', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  let auditClient;
  try {
    const { id } = req.params;
    const body = req.body || {};
    const { status } = body;
    const riderIdProvided = Object.prototype.hasOwnProperty.call(body, 'riderId');
    let riderName = body.riderName;
    let riderPhone = body.riderPhone;
    let riderVehicleType = body.riderVehicleType;
    let riderPlate = body.riderPlate;
    let riderColor = body.riderColor;
    const existingResult = await pool.query(
      `SELECT user_id as "userId", status, rider_id as "riderId", rider_name as "riderName", category,
              pickup_location as "pickupLocation", dropoff_location as "dropoffLocation"
       FROM orders WHERE id = $1`,
      [id]
    );
    const existingOrder = existingResult.rows[0];
    if (!existingOrder) return res.status(404).json({ error: 'Order not found' });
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
    let courierName = '';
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
      courierName = normalizeCourierName(courier.name);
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

      if (!isAssignedToRider
        || allowedTransitions[existingOrder.status] !== status
        || nextCourierName !== courierName) {
        return res.status(403).json({ error: 'You can only update the status of deliveries assigned to you.' });
      }
    } else if (['admin', 'employee'].includes(req.account.role) && riderIdProvided) {
      assignRider = true;
      assignedRiderId = body.riderId || null;
      if (assignedRiderId) {
        const riderResult = await pool.query(
          `SELECT id, name, phone, vehicle_type as "vehicleType", plate, color, status
           FROM riders
           WHERE id = $1 AND staff_type = 'rider'
           LIMIT 1`,
          [assignedRiderId]
        );
        const rider = riderResult.rows[0];
        const keepingExistingRider = rider && String(rider.id) === String(existingOrder.riderId || '');
        if (!rider || (rider.status !== 'active' && !keepingExistingRider)) {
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

    const fieldsProvided = [
      'riderName',
      'riderPhone',
      'riderVehicleType',
      'riderPlate',
      'riderColor'
    ].map(field => assignRider || Object.prototype.hasOwnProperty.call(body, field));

    auditClient = await pool.connect();
    await auditClient.query('BEGIN');
    const updateResult = await auditClient.query(
      `UPDATE orders SET
         status = COALESCE($1, status),
         rider_id = CASE WHEN $17 THEN $18 ELSE rider_id END,
         rider_name = CASE WHEN $8 THEN $2 ELSE rider_name END,
         rider_phone = CASE WHEN $9 THEN $3 ELSE rider_phone END,
         rider_vehicle_type = CASE WHEN $10 THEN $4 ELSE rider_vehicle_type END,
         rider_plate = CASE WHEN $11 THEN $5 ELSE rider_plate END,
         rider_color = CASE WHEN $12 THEN $6 ELSE rider_color END,
         rider_latitude = CASE WHEN COALESCE($1, status) <> 'Out for Delivery' OR ($17 AND NOT ($18 <=> rider_id)) OR ($8 AND NOT ($2 <=> rider_name)) THEN NULL ELSE rider_latitude END,
         rider_longitude = CASE WHEN COALESCE($1, status) <> 'Out for Delivery' OR ($17 AND NOT ($18 <=> rider_id)) OR ($8 AND NOT ($2 <=> rider_name)) THEN NULL ELSE rider_longitude END,
         rider_location_updated_at = CASE WHEN COALESCE($1, status) <> 'Out for Delivery' OR ($17 AND NOT ($18 <=> rider_id)) OR ($8 AND NOT ($2 <=> rider_name)) THEN NULL ELSE rider_location_updated_at END
       WHERE id = $7
         AND (
           $13 <> 'rider'
           OR (
             rider_id = $14
             AND status <=> $15
           )
         )
         AND (
           $13 <> 'user'
           OR (user_id = $16 AND status = 'Out for Delivery' AND $1 = 'Completed')
         )`,
      [
        status, riderName, riderPhone, riderVehicleType, riderPlate, riderColor, id,
        ...fieldsProvided, req.account.role, courierId,
        existingOrder.status, req.user.uid, assignRider, assignedRiderId
      ]
    );

    if (updateResult.rowCount === 0) {
      await auditClient.query('ROLLBACK');
      auditClient.release();
      auditClient = null;
      return res.status(409).json({ error: 'The order changed before your update was saved. Refresh and try again.' });
    }

    const result = await auditClient.query(
      `SELECT id, category, pickup_location as "pickupLocation", dropoff_location as "dropoffLocation",
              service_details as "serviceDetails",
              description, urgency, client_name as "clientName", client_email as "clientEmail",
              user_id as "userId", status, created_at as "createdAt", rider_id as "riderId", rider_name as "riderName",
              rider_phone as "riderPhone", rider_vehicle_type as "riderVehicleType",
              rider_plate as "riderPlate", rider_color as "riderColor"
       FROM orders WHERE id = $1`,
      [id]
    );
    const updatedOrder = result.rows[0];
    let activity;
    if (req.account.role === 'employee'
      && updatedOrder.riderId
      && String(updatedOrder.riderId) !== String(existingOrder.riderId || '')) {
      activity = {
        eventType: 'delivery_assigned',
        summary: `Assigned delivery to ${updatedOrder.riderName}`,
        orderId: id,
        orderCategory: updatedOrder.category
      };
    } else if (req.account.role === 'rider' && updatedOrder.status !== existingOrder.status) {
      const riderActivity = {
        Accepted: ['delivery_accepted', 'Accepted delivery'],
        'Out for Delivery': ['delivery_started', 'Started delivery'],
        Completed: ['delivery_completed', 'Completed delivery']
      }[updatedOrder.status];
      if (riderActivity) {
        activity = {
          eventType: riderActivity[0],
          summary: riderActivity[1],
          orderId: id,
          orderCategory: updatedOrder.category
        };
        if (updatedOrder.status === 'Completed') {
          const startedResult = await auditClient.query(
            `SELECT TIMESTAMPDIFF(SECOND, occurred_at, CURRENT_TIMESTAMP) as duration
             FROM staff_activity_logs
             WHERE staff_uid = $1 AND order_id = $2 AND event_type = 'delivery_started'
             ORDER BY occurred_at DESC LIMIT 1`,
            [req.user.uid, id]
          );
          activity.durationSeconds = startedResult.rows[0]?.duration ?? null;
        }
      }
    }

    if (activity) {
      const identity = await getStaffAuditIdentity(req, auditClient);
      await insertStaffActivity(auditClient, identity, activity);
    }
    await auditClient.query('COMMIT');
    auditClient.release();
    auditClient = null;

    if (req.account.role === 'rider') {
      const { clientEmail, userId: orderUserId, ...employeeOrder } = result.rows[0];
      return res.json(employeeOrder);
    }
    res.json(result.rows[0]);
  } catch (error) {
    if (auditClient) {
      await auditClient.query('ROLLBACK').catch(rollbackError => {
        console.error('Unable to rollback order activity transaction:', rollbackError.message);
      });
      auditClient.release();
    }
    console.error('Error updating order:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/orders/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM orders WHERE id = $1', [id]);
    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (error) {
    handleError(error, res);
  }
});

// 4. Support Tickets (Contact Messages)
app.get('/api/contact-messages', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, phone, subject, message,
              country_of_residence as country,
              service_category as "serviceCategory",
              preferred_date as "preferredDate",
              assignment_location as location,
              preferred_contact as "preferredContact",
              privacy_consent as "privacyConsent",
              rating,
              status, created_at as "createdAt"
       FROM contact_messages ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (error) {
    handleError(error, res);
  }
});

app.get('/api/testimonials', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, message, subject, rating, created_at as "createdAt"
       FROM contact_messages
       WHERE status = 'published'
         AND privacy_consent = true
         AND subject LIKE 'Client testimonial%'
       ORDER BY created_at DESC
       LIMIT 50`
    );
    const testimonials = result.rows.map(review => {
      const legacyRating = review.subject.match(/^Client testimonial - ([1-5])\/5 stars$/);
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

app.post('/api/contact-messages', contactLimiter, validate(schemas.contactMessage), async (req, res) => {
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

    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const messageStatus = isClientTestimonial ? 'published' : 'unread';
    await pool.query(
      `INSERT INTO contact_messages (
         id, name, email, phone, subject, message, country_of_residence,
         service_category, preferred_date, assignment_location, preferred_contact,
         privacy_consent, rating, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        id, name, email, phone, subject, message, country, serviceCategory,
        preferredDate || null, location, preferredContact, privacyConsent, rating || null, messageStatus
      ]
    );
    const savedMessage = await pool.query('SELECT id FROM contact_messages WHERE id = $1', [id]);

    let emailNotificationSent = false;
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
        emailNotificationSent = true;
      } catch (error) {
        console.error('Contact message was saved, but its email notification failed:', error);
      }
    } else {
      console.warn('Testimonial was saved, but its email notification was skipped because SMTP is not configured.');
    }

    res.status(201).json({ success: true, id: savedMessage.rows[0].id, emailNotificationSent });
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/contact-messages/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!status || !/^(unread|read|resolved|archived|published)$/.test(status)) {
      return res.status(400).json({ error: 'Invalid status value' });
    }

    if (status === 'published') {
      const eligibility = await pool.query(
        `SELECT subject, privacy_consent as "privacyConsent"
         FROM contact_messages WHERE id = $1`,
        [id]
      );
      if (eligibility.rows.length === 0) {
        return res.status(404).json({ error: 'Contact message not found' });
      }
      if (!eligibility.rows[0].subject?.startsWith('Client testimonial')) {
        return res.status(400).json({ error: 'Only client testimonials can be published' });
      }
      if (!eligibility.rows[0].privacyConsent) {
        return res.status(403).json({ error: 'Publication permission is required' });
      }
    }
    
    const result = await pool.query('UPDATE contact_messages SET status = $1 WHERE id = $2', [status, id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Contact message not found' });
    }
    const updatedMessage = await pool.query('SELECT * FROM contact_messages WHERE id = $1', [id]);
    res.json(updatedMessage.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

app.delete('/api/contact-messages/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM contact_messages WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

app.get('/api/staff-chats/latest', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    if (req.account.role === 'user') return res.json([]);
    let profileFilter = '';
    let values = [];
    if (['employee', 'rider'].includes(req.account.role)) {
      const profile = await getStaffDirectChatProfile(req, 'me');
      if (!profile) {
        return res.status(403).json({ error: 'A linked staff profile is required to access direct staff chats.' });
      }
      profileFilter = 'r.id = $1';
      values = [profile.id];
    }

    const result = await pool.query(
      `SELECT r.id as "orderId", r.id as "staffId", '${chatChannels.STAFF_DIRECT}' as "channel",
              latest.id, latest.sender_type as "senderType", latest.created_at as "createdAt"
       FROM riders r
       LEFT JOIN staff_chat_messages latest
         ON latest.staff_id = r.id
        AND NOT EXISTS (
          SELECT 1
          FROM staff_chat_messages newer
          WHERE newer.staff_id = latest.staff_id
            AND (newer.created_at > latest.created_at
              OR (newer.created_at = latest.created_at AND newer.id > latest.id))
        )
       WHERE r.staff_type IN ('employee', 'rider') ${profileFilter ? `AND ${profileFilter}` : ''}
       ORDER BY latest.created_at DESC`,
      values
    );
    res.json(result.rows);
  } catch (error) {
    handleError(error, res);
  }
});

app.get('/api/staff-chats/:staffId/messages', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const staffProfile = await getStaffDirectChatProfile(req, req.params.staffId);
    if (!staffProfile) return res.status(403).json({ error: 'You do not have access to this staff conversation.' });
    const result = await pool.query(
      `SELECT id, staff_id as "staffId", text, sender_name as "senderName",
              sender_type as "senderType", created_at as "createdAt"
       FROM staff_chat_messages
       WHERE staff_id = $1
       ORDER BY created_at ASC, id ASC`,
      [staffProfile.id]
    );
    res.json({ staffId: staffProfile.id, messages: result.rows });
  } catch (error) {
    handleError(error, res);
  }
});

app.post('/api/staff-chats/:staffId/messages', limiter, verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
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
    await pool.query(
      `INSERT INTO staff_chat_messages
        (id, staff_id, sender_uid, sender_name, sender_type, text, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        staffProfile.id,
        req.user.uid,
        req.account.name || req.account.email,
        senderType,
        text.trim(),
        new Date().toISOString(),
      ]
    );
    const result = await pool.query(
      `SELECT id, staff_id as "staffId", text, sender_name as "senderName",
              sender_type as "senderType", created_at as "createdAt"
       FROM staff_chat_messages
       WHERE id = $1`,
      [id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

// Latest message metadata for each conversation the current account may access.
app.get('/api/chat/latest', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    let orderFilter = '';
    let channelFilter = '';
    let values = [];

    if (req.account.role === 'user') {
      orderFilter = 'o.user_id = $1';
      channelFilter = `(channels.chat_channel = '${chatChannels.FRONT_DESK}'
        OR (channels.chat_channel = '${chatChannels.RIDER}' AND o.rider_id IS NOT NULL))`;
      values = [req.user.uid];
    } else if (req.account.role === 'rider') {
      const rider = await getLinkedRiderProfile(req.user.email);
      if (!rider) {
        return res.status(403).json({ error: 'A single courier profile must be linked to this rider account.' });
      }
      orderFilter = `o.rider_id = $1
        AND o.pickup_location IS NOT NULL AND o.pickup_location <> ''
        AND o.dropoff_location IS NOT NULL AND o.dropoff_location <> ''`;
      channelFilter = `(channels.chat_channel = '${chatChannels.RIDER}'
        OR channels.chat_channel = '${chatChannels.ADMIN_RIDER}')`;
      values = [rider.id];
    } else if (req.account.role === 'employee') {
      orderFilter = '1 = 1';
      channelFilter = `(channels.chat_channel = '${chatChannels.FRONT_DESK}'
        OR channels.chat_channel = '${chatChannels.ADMIN_FRONT_DESK}')`;
    } else if (req.account.role === 'admin') {
      orderFilter = '1 = 1';
      channelFilter = `(channels.chat_channel = '${chatChannels.ADMIN_FRONT_DESK}'
        OR (channels.chat_channel = '${chatChannels.ADMIN_RIDER}' AND o.rider_id IS NOT NULL))`;
    } else {
      return res.status(403).json({ error: 'This account cannot view private chat conversations.' });
    }

    const result = await pool.query(
      `SELECT o.id as "orderId", channels.chat_channel as "channel", latest.id,
              latest.sender_type as "senderType", latest.created_at as "createdAt"
       FROM orders o
       CROSS JOIN (
         SELECT '${chatChannels.FRONT_DESK}' as chat_channel
         UNION ALL
         SELECT '${chatChannels.RIDER}'
         UNION ALL
         SELECT '${chatChannels.ADMIN_FRONT_DESK}'
         UNION ALL
         SELECT '${chatChannels.ADMIN_RIDER}'
       ) channels
       LEFT JOIN chat_messages latest
         ON latest.order_id = o.id
        AND latest.\`channel\` = channels.chat_channel
        AND NOT EXISTS (
          SELECT 1
          FROM chat_messages newer
          WHERE newer.order_id = latest.order_id
            AND newer.\`channel\` = latest.\`channel\`
            AND (newer.created_at > latest.created_at
              OR (newer.created_at = latest.created_at AND newer.id > latest.id))
        )
       WHERE ${orderFilter} AND ${channelFilter}
       ORDER BY latest.created_at DESC`,
      values
    );
    res.json(result.rows);
  } catch (error) {
    handleError(error, res);
  }
});

// 5. Order Chat Messages
app.get('/api/orders/:orderId/messages', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const { orderId } = req.params;
    const channel = req.query.channel || chatChannels.FRONT_DESK;
    if (!Object.values(chatChannels).includes(channel)) {
      return res.status(400).json({ error: 'Invalid chat channel.' });
    }

    const orderResult = await pool.query(
      'SELECT user_id as "userId", rider_id as "riderId", rider_name as "riderName" FROM orders WHERE id = $1',
      [orderId]
    );
    if (orderResult.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
    const rider = req.account.role === 'rider' ? await getLinkedRiderProfile(req.user.email) : null;
    if (!canAccessChatChannel({
      role: req.account.role,
      uid: req.user.uid,
      riderId: rider?.id
    }, orderResult.rows[0], channel)) {
      return res.status(403).json({ error: 'You do not have access to this private conversation.' });
    }

    const result = await pool.query(
      `SELECT id, order_id as "orderId", \`channel\` as "channel", text, sender_name as "senderName", sender_type as "senderType", created_at as "createdAt"
       FROM chat_messages WHERE order_id = $1 AND \`channel\` = $2 ORDER BY created_at ASC, id ASC`,
      [orderId, channel]
    );
    res.json(result.rows);
  } catch (error) {
    handleError(error, res);
  }
});

app.post('/api/orders/:orderId/messages', limiter, verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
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

    const orderResult = await pool.query(
      'SELECT user_id as "userId", rider_id as "riderId", rider_name as "riderName" FROM orders WHERE id = $1',
      [orderId]
    );
    if (orderResult.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
    const rider = req.account.role === 'rider' ? await getLinkedRiderProfile(req.user.email) : null;
    if (!canAccessChatChannel({
      role: req.account.role,
      uid: req.user.uid,
      riderId: rider?.id
    }, orderResult.rows[0], channel)) {
      return res.status(403).json({ error: 'You do not have access to this private conversation.' });
    }
    
    const id = `chatmsg-${Date.now()}`;
    const senderType = req.account.role === 'admin'
      ? 'admin'
      : req.account.role === 'rider'
        ? 'courier'
        : req.account.role === 'employee'
          ? 'frontdesk'
          : 'client';
    await pool.query(
      `INSERT INTO chat_messages (id, order_id, \`channel\`, text, sender_name, sender_type, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, orderId, channel, text.trim(), req.account.name || req.user.name || req.account.email, senderType, new Date().toISOString()]
    );
    const result = await pool.query(
      `SELECT id, order_id as "orderId", \`channel\` as "channel", text, sender_name as "senderName",
              sender_type as "senderType", created_at as "createdAt"
       FROM chat_messages WHERE id = $1`,
      [id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    handleError(error, res);
  }
});

// 6. Riders Management
app.get('/api/riders', verifyFirebaseToken, requireAdminOrEmployee, async (req, res) => {
  try {
    if (req.account.role === 'rider' && !req.account.email) {
      return res.status(403).json({ error: 'Courier profile is not linked to this rider account.' });
    }

    const result = req.account.role === 'admin'
      ? await pool.query('SELECT id, name, email, phone, vehicle_type as "vehicleType", plate, color, status, staff_type as "staffType", ghana_card_number as "ghanaCardNumber", profile_picture IS NOT NULL as "hasProfilePicture" FROM riders ORDER BY created_at DESC')
      : req.account.role === 'employee'
        ? await pool.query('SELECT id, name, email, phone, vehicle_type as "vehicleType", plate, color, status, staff_type as "staffType", profile_picture IS NOT NULL as "hasProfilePicture" FROM riders ORDER BY created_at DESC')
        : await pool.query(
        `SELECT id, name, email, phone, vehicle_type as "vehicleType", plate, color, status, staff_type as "staffType",
                profile_picture IS NOT NULL as "hasProfilePicture"
         FROM riders
         WHERE lower(email) = lower($1)
         ORDER BY created_at DESC`,
        [req.account.email]
      );
    if (req.account.role === 'rider' && result.rows.length !== 1) {
      return res.status(403).json({ error: 'A single courier profile must be linked to this rider account.' });
    }
    res.json(result.rows);
  } catch (error) {
    handleError(error, res);
  }
});

app.get('/api/riders/:id/profile-picture', verifyFirebaseToken, requireAuthenticatedAccount, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT email, profile_picture as "profilePicture", profile_picture_mime as "profilePictureMime" FROM riders WHERE id = $1',
      [req.params.id]
    );
    const profile = result.rows[0];
    if (!profile?.profilePicture) {
      return res.status(204).end();
    }

    if (req.account.role !== 'admin') {
      if (!['employee', 'rider'].includes(req.account.role)
        || profile.email?.toLowerCase() !== req.account.email?.toLowerCase()) {
        return res.status(403).json({ error: 'You do not have access to this profile picture.' });
      }
    }

    res.set({
      'Content-Type': profile.profilePictureMime,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    });
    res.send(profile.profilePicture);
  } catch (error) {
    handleError(error, res);
  }
});

app.put('/api/riders/:id/availability', verifyFirebaseToken, requireRoles('rider'), async (req, res) => {
  let auditClient;
  try {
    const { status } = req.body || {};
    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ error: 'Availability must be active or inactive.' });
    }
    if (!req.account.email) {
      return res.status(403).json({ error: 'Courier profile is not linked to this rider account.' });
    }

    auditClient = await pool.connect();
    await auditClient.query('BEGIN');
    const previousResult = await auditClient.query(
      `SELECT status FROM riders
       WHERE id = $1 AND lower(email) = lower($2) FOR UPDATE`,
      [req.params.id, req.account.email]
    );
    if (previousResult.rows.length === 0) {
      await auditClient.query('ROLLBACK');
      auditClient.release();
      auditClient = null;
      return res.status(403).json({ error: 'You can only update your own courier availability.' });
    }

    const updateResult = await auditClient.query(
      `UPDATE riders
       SET status = $1
       WHERE id = $2
         AND lower(email) = lower($3)`,
      [status, req.params.id, req.account.email]
    );
    if (updateResult.rowCount === 0) {
      await auditClient.query('ROLLBACK');
      auditClient.release();
      auditClient = null;
      return res.status(403).json({ error: 'You can only update your own courier availability.' });
    }
    if (previousResult.rows[0].status !== status) {
      const identity = await getStaffAuditIdentity(req, auditClient);
      await insertStaffActivity(auditClient, identity, {
        eventType: status === 'active' ? 'duty_started' : 'duty_ended',
        summary: status === 'active' ? 'Went on duty' : 'Went off duty'
      });
    }
    const result = await auditClient.query(
      'SELECT id, name, email, phone, vehicle_type as "vehicleType", plate, color, status FROM riders WHERE id = $1',
      [req.params.id]
    );
    await auditClient.query('COMMIT');
    auditClient.release();
    auditClient = null;
    res.json(result.rows[0]);
  } catch (error) {
    if (auditClient) {
      await auditClient.query('ROLLBACK').catch(rollbackError => {
        console.error('Unable to rollback availability activity transaction:', rollbackError.message);
      });
      auditClient.release();
    }
    handleError(error, res);
  }
});

app.post('/api/riders', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  let client;
  let transactionOpen = false;
  let createdAuthUid = null;
  let invitationEmailSent = false;
  try {
    const { id, name, phone, vehicleType, plate, color, status, staffType } = req.body;
    const profilePicture = decodeProfilePicture(req.body.profilePicture);
    const email = String(req.body.email || '').trim().toLowerCase();
    const rawGhanaCardNumber = typeof req.body.ghanaCardNumber === 'string'
      ? req.body.ghanaCardNumber
      : '';
    const requestedGhanaCardNumber = normalizeGhanaCardNumber(rawGhanaCardNumber);
    
    if (!name || Joi.string().email().validate(email).error) {
      return res.status(400).json({ error: 'A valid courier name and email are required.' });
    }
    if (rawGhanaCardNumber.trim() && !requestedGhanaCardNumber) {
      return res.status(400).json({ error: 'Enter a Ghana Card number like GHA-123456789-0 (9 digits, then 1 digit).' });
    }
    
    const riderId = id || `rider-${Date.now()}`;
    const existingStaffResult = id
      ? await pool.query(
        'SELECT id, email, staff_type as "staffType", ghana_card_number as "ghanaCardNumber" FROM riders WHERE id = $1',
        [riderId]
      )
      : { rows: [] };
    if (id && existingStaffResult.rows.length === 0) {
      return res.status(404).json({ error: 'Staff profile not found.' });
    }
    if (!requestedGhanaCardNumber && existingStaffResult.rows.length === 0) {
      return res.status(400).json({ error: 'A Ghana Card number is required for new staff.' });
    }
    const ghanaCardNumber = requestedGhanaCardNumber || existingStaffResult.rows[0]?.ghanaCardNumber || null;
    const duplicateEmail = await pool.query(
      'SELECT id FROM riders WHERE lower(email) = lower($1) AND id <> $2 LIMIT 1',
      [email, riderId]
    );
    if (duplicateEmail.rows.length > 0) {
      return res.status(409).json({ error: 'A courier profile already uses this email address.' });
    }

    const isNewStaff = !id;
    const staffRole = staffType === 'employee' ? 'employee' : 'rider';
    if (id && (
      email !== String(existingStaffResult.rows[0].email || '').trim().toLowerCase()
      || staffRole !== existingStaffResult.rows[0].staffType
    )) {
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

      const existingUserProfiles = await pool.query(
        'SELECT uid, role FROM users WHERE lower(email) = lower($1)',
        [email]
      );
      if (existingUserProfiles.rows.some(profile => profile.role === 'admin')) {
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
      if (existingUserProfiles.rows.length > 0
        && !existingUserProfiles.rows.some(profile => profile.uid === authUser.uid)) {
        const error = new Error('This email is already linked to a different account profile.');
        error.statusCode = 409;
        throw error;
      }

      const continueUrl = new URL('/login', process.env.APP_URL || 'https://runmyerrandgh.com').toString();
      passwordSetupLink = await admin.auth().generatePasswordResetLink(email, { url: continueUrl });
    }

    client = await pool.connect();
    await client.query('BEGIN');
    transactionOpen = true;

    if (isNewStaff) {
      await client.query(
        `INSERT INTO users (uid, email, role, name, phone, address)
         VALUES ($1, $2, $3, $4, $5, '')
         ON DUPLICATE KEY UPDATE
           email = VALUES(email),
           role = VALUES(role),
           name = VALUES(name),
           phone = VALUES(phone)`,
        [authUser.uid, email, staffRole, name, phone || '']
      );
    }

    await client.query(
      `INSERT INTO riders
         (id, name, email, phone, vehicle_type, plate, color, status, staff_type, ghana_card_number, profile_picture, profile_picture_mime)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         email = VALUES(email),
         phone = VALUES(phone),
         vehicle_type = VALUES(vehicle_type),
         plate = VALUES(plate),
         color = VALUES(color),
         status = VALUES(status),
         staff_type = VALUES(staff_type),
         ghana_card_number = COALESCE(VALUES(ghana_card_number), riders.ghana_card_number),
         profile_picture = COALESCE(VALUES(profile_picture), riders.profile_picture),
         profile_picture_mime = COALESCE(VALUES(profile_picture_mime), riders.profile_picture_mime)`,
      [
        riderId, name, email, phone, vehicleType || '', plate || '', color || '',
        status || 'active', staffRole, ghanaCardNumber, profilePicture?.image || null,
        profilePicture?.mimeType || null
      ]
    );
    const result = await client.query(
      'SELECT id, name, email, phone, vehicle_type as "vehicleType", plate, color, status, staff_type as "staffType", ghana_card_number as "ghanaCardNumber", profile_picture IS NOT NULL as "hasProfilePicture" FROM riders WHERE id = $1',
      [riderId]
    );

    if (isNewStaff) {
      await sendStaffPasswordSetupEmail({
        to: email,
        name,
        role: staffRole,
        resetLink: passwordSetupLink
      });
      invitationEmailSent = true;
    }

    await client.query('COMMIT');
    transactionOpen = false;
    res.json({ ...result.rows[0], loginInvitationSent: invitationEmailSent });
  } catch (error) {
    if (client && transactionOpen) {
      await client.query('ROLLBACK').catch(rollbackError => {
        console.error('Unable to rollback staff account creation:', rollbackError.message);
      });
    }
    if (createdAuthUid && !invitationEmailSent) {
      await admin.auth().deleteUser(createdAuthUid).catch(cleanupError => {
        console.error('Unable to remove an uninvited staff login:', cleanupError.message);
      });
    }
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (isDuplicateKeyError(error) || error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'This email is already associated with an account or staff profile.' });
    }
    if (String(error.code || '').startsWith('auth/')
      || ['app/no-app', 'app/invalid-credential'].includes(error.code)) {
      return res.status(503).json({
        error: 'Unable to create the staff login. Check Firebase Admin credentials and enable email/password sign-in.'
      });
    }
    handleError(error, res);
  } finally {
    if (client) client.release();
  }
});

app.post('/api/riders/:id/password-setup', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  let client;
  let transactionOpen = false;
  let createdAuthUid = null;
  let invitationEmailSent = false;
  try {
    const staffResult = await pool.query(
      'SELECT name, email, phone, staff_type as "staffType" FROM riders WHERE id = $1',
      [req.params.id]
    );
    if (staffResult.rows.length === 0) {
      return res.status(404).json({ error: 'Staff profile not found.' });
    }

    const staff = staffResult.rows[0];
    const email = String(staff.email || '').trim().toLowerCase();
    const staffRole = staff.staffType === 'employee' ? 'employee' : 'rider';
    if (Joi.string().email().validate(email).error) {
      return res.status(409).json({ error: 'A valid email is required before setting up this staff login.' });
    }
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return res.status(503).json({ error: 'Staff login invitations are unavailable until SMTP is configured.' });
    }

    const existingUserProfiles = await pool.query(
      'SELECT uid, role FROM users WHERE lower(email) = lower($1)',
      [email]
    );
    if (existingUserProfiles.rows.some(profile => profile.role === 'admin')) {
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
    const alreadyProvisionedStaff = existingUserProfiles.rows.some(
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
    if (existingUserProfiles.rows.length > 0
      && !existingUserProfiles.rows.some(profile => profile.uid === authUser.uid)) {
      const error = new Error('This email is already linked to a different account profile.');
      error.statusCode = 409;
      throw error;
    }

    const continueUrl = new URL('/login', process.env.APP_URL || 'https://runmyerrandgh.com').toString();
    const passwordSetupLink = await admin.auth().generatePasswordResetLink(email, { url: continueUrl });
    client = await pool.connect();
    await client.query('BEGIN');
    transactionOpen = true;
    await client.query(
      `INSERT INTO users (uid, email, role, name, phone, address)
       VALUES ($1, $2, $3, $4, $5, '')
       ON DUPLICATE KEY UPDATE
         email = VALUES(email),
         role = VALUES(role),
         name = VALUES(name),
         phone = VALUES(phone)`,
      [authUser.uid, email, staffRole, staff.name, staff.phone || '']
    );

    await sendStaffPasswordSetupEmail({
      to: email,
      name: staff.name,
      role: staffRole,
      resetLink: passwordSetupLink
    });
    invitationEmailSent = true;
    await client.query('COMMIT');
    transactionOpen = false;
    res.json({ loginInvitationSent: true });
  } catch (error) {
    if (client && transactionOpen) {
      await client.query('ROLLBACK').catch(rollbackError => {
        console.error('Unable to rollback staff password setup:', rollbackError.message);
      });
    }
    if (createdAuthUid && !invitationEmailSent) {
      await admin.auth().deleteUser(createdAuthUid).catch(cleanupError => {
        console.error('Unable to remove a staff login without a setup email:', cleanupError.message);
      });
    }
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (isDuplicateKeyError(error) || error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'This email is already associated with an account or staff profile.' });
    }
    if (String(error.code || '').startsWith('auth/')
      || ['app/no-app', 'app/invalid-credential'].includes(error.code)) {
      return res.status(503).json({
        error: 'Unable to send the staff password setup link. Check Firebase Admin credentials and email/password sign-in.'
      });
    }
    handleError(error, res);
  } finally {
    if (client) client.release();
  }
});

app.delete('/api/riders/:id', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!/^rider-/.test(id)) {
      return res.status(400).json({ error: 'Invalid rider ID' });
    }
    
    await pool.query('DELETE FROM riders WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    handleError(error, res);
  }
});

// ─── Order Approval / Rejection / Status Updates ────────────────────────────
app.put('/api/orders/:id/approve', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body || {};
    const hasRiderId = Object.prototype.hasOwnProperty.call(body, 'riderId');
    let rider = null;

    // Validate input
    if (!id || !/^order-/.test(id)) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const routeResult = await pool.query(
      'SELECT pickup_location as "pickupLocation", dropoff_location as "dropoffLocation" FROM orders WHERE id = $1',
      [id]
    );
    if (!routeResult.rows[0]) return res.status(404).json({ error: 'Order not found' });
    if (!routeResult.rows[0].pickupLocation || !routeResult.rows[0].dropoffLocation) {
      return res.status(400).json({ error: 'This request is coordinated as a service and does not use courier dispatch.' });
    }
    if (!hasRiderId && body.riderName) {
      return res.status(400).json({ error: 'Assign a registered rider profile instead of entering a rider name.' });
    }
    if (hasRiderId && body.riderId) {
      const riderResult = await pool.query(
        `SELECT id, name, phone, vehicle_type as "vehicleType", plate, color, status
         FROM riders
         WHERE id = $1 AND staff_type = 'rider'
         LIMIT 1`,
        [body.riderId]
      );
      rider = riderResult.rows[0];
      if (!rider || rider.status !== 'active') {
        return res.status(400).json({ error: 'Select an active registered rider for this delivery.' });
      }
    }

    const updateResult = await pool.query(
      `UPDATE orders SET
         status = 'Assigned',
         rider_id = CASE WHEN $1 THEN $2 ELSE rider_id END,
         rider_name = CASE WHEN $1 THEN $3 ELSE rider_name END,
         rider_phone = CASE WHEN $1 THEN $4 ELSE rider_phone END,
         rider_vehicle_type = CASE WHEN $1 THEN $5 ELSE rider_vehicle_type END,
         rider_plate = CASE WHEN $1 THEN $6 ELSE rider_plate END,
         rider_color = CASE WHEN $1 THEN $7 ELSE rider_color END
       WHERE id = $8`,
      [
        hasRiderId, rider?.id || null, rider?.name || null, rider?.phone || null,
        rider?.vehicleType || null, rider?.plate || null, rider?.color || null, id
      ]
    );

    if (updateResult.rowCount === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const result = await pool.query(
      `SELECT id, category, pickup_location as "pickupLocation", dropoff_location as "dropoffLocation",
              service_details as "serviceDetails",
              description, urgency, client_name as "clientName", client_email as "clientEmail",
              user_id as "userId", status, created_at as "createdAt", rider_id as "riderId", rider_name as "riderName",
              rider_phone as "riderPhone", rider_vehicle_type as "riderVehicleType",
              rider_plate as "riderPlate", rider_color as "riderColor"
       FROM orders WHERE id = $1`,
      [id]
    );
    const order = result.rows[0];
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

app.put('/api/orders/:id/reject', strictLimiter, verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    // Validate input
    if (!id || !/^order-/.test(id)) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const updateResult = await pool.query(
      `UPDATE orders SET
         status = 'Rejected'
       WHERE id = $1`,
      [id]
    );

    if (updateResult.rowCount === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const result = await pool.query(
      `SELECT id, category, pickup_location as "pickupLocation", dropoff_location as "dropoffLocation",
              description, urgency, client_name as "clientName", client_email as "clientEmail",
              user_id as "userId", status, created_at as "createdAt", rider_name as "riderName",
              rider_phone as "riderPhone", rider_vehicle_type as "riderVehicleType",
              rider_plate as "riderPlate", rider_color as "riderColor"
       FROM orders WHERE id = $1`,
      [id]
    );
    const order = result.rows[0];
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

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use(express.static(staticDir));

// Serves the client SPA index.html on wildcard routes to support client-side routing
app.get('*', (req, res) => res.sendFile(path.join(staticDir, 'index.html')));

// Start server (skipped on Vercel — it uses the exported app directly)
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`✅ Run My Errand running at http://localhost:${PORT}`);
    console.log(`🔒 Firebase config served dynamically via /js/env-config.js`);
  });
}

export default app;
