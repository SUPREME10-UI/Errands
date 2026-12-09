import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import helmet from 'helmet';

import './server/config/firebase.js';
import { initDb, verifyDbConnection } from './server/config/db.js';
import { limiter } from './server/middleware/rateLimits.js';

import locationRoutes from './server/routes/location.js';
import userRoutes from './server/routes/users.js';
import staffAuditRoutes from './server/routes/staffAudit.js';
import serviceRoutes from './server/routes/services.js';
import orderRoutes from './server/routes/orders.js';
import contactRoutes from './server/routes/contacts.js';
import chatRoutes from './server/routes/chats.js';
import riderRoutes from './server/routes/riders.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Trust first proxy (Vercel / reverse proxies) so rate limiting resolves real client IPs
app.set('trust proxy', 1);

// Security Headers with Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'connect-src': [
        "'self'",
        'https://identitytoolkit.googleapis.com',
        'https://securetoken.googleapis.com',
        'https://*.firebaseio.com',
        'https://nominatim.openstreetmap.org'
      ],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org'],
      'frame-src': ["'self'", 'https://www.google.com', 'https://maps.google.com']
    }
  }
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(limiter);

// Serve from dist/ (production Vite build) if it exists, otherwise fall back to public/
const staticDir = fs.existsSync(path.join(__dirname, 'dist'))
  ? path.join(__dirname, 'dist')
  : path.join(__dirname, 'public');

// Database startup verification & optional auto-init (Firebase Cloud Firestore)
verifyDbConnection();
if (process.env.SKIP_DB_INIT !== 'true') {
  initDb();
}

// Dynamic env-config endpoint (exposes only VITE_* env vars to the browser as window.__ENV__)
app.get('/js/env-config.js', (req, res) => {
  const env = {
    VITE_FIREBASE_API_KEY: process.env.VITE_FIREBASE_API_KEY || '',
    VITE_FIREBASE_AUTH_DOMAIN: process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    VITE_FIREBASE_PROJECT_ID: process.env.VITE_FIREBASE_PROJECT_ID || '',
    VITE_FIREBASE_STORAGE_BUCKET: process.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    VITE_FIREBASE_MESSAGING_SENDER_ID: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    VITE_FIREBASE_APP_ID: process.env.VITE_FIREBASE_APP_ID || '',
  };

  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`window.__ENV__ = ${JSON.stringify(env)};`);
});

// Mount modular API route handlers
app.use(locationRoutes);
app.use(userRoutes);
app.use(staffAuditRoutes);
app.use(serviceRoutes);
app.use(orderRoutes);
app.use(contactRoutes);
app.use(chatRoutes);
app.use(riderRoutes);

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
