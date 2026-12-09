import admin from 'firebase-admin';

if (!admin.apps.length) {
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
}

let db = null;
try {
  if (admin.apps.length) {
    db = admin.firestore();
    db.settings({ ignoreUndefinedProperties: true });
  }
} catch (err) {
  console.warn('⚠️ Firestore initialization skipped:', err.message);
}

export { db };
export default admin;
