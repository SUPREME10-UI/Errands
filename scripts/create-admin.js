import 'dotenv/config';
import admin from '../server/config/firebase.js';
import { COLLECTIONS, getDb, normalizeEmail } from '../server/config/db.js';

async function main() {
  const email = normalizeEmail(process.argv[2]);
  const displayName = process.argv[3]?.trim() || 'RME Administrator';

  if (!email || !email.includes('@')) {
    console.error('Usage: npm run create-admin -- <email> [displayName]');
    process.exit(1);
  }

  let firebaseUser;
  try {
    firebaseUser = await admin.auth().getUserByEmail(email);
    console.log(`Found existing Firebase Auth user for ${email} (uid: ${firebaseUser.uid})`);
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err;
    firebaseUser = await admin.auth().createUser({
      email,
      displayName,
      emailVerified: true,
    });
    console.log(`Created Firebase Auth user for ${email} (uid: ${firebaseUser.uid})`);
  }

  const firestore = getDb();
  await firestore.collection(COLLECTIONS.USERS).doc(firebaseUser.uid).set({
    uid: firebaseUser.uid,
    email,
    emailLower: email,
    role: 'admin',
    name: firebaseUser.displayName || displayName,
    phone: '',
    address: 'Admin Office, Accra',
    createdAt: new Date().toISOString()
  }, { merge: true });

  console.log(`✅ Provisioned admin account in Firestore: ${email} (uid: ${firebaseUser.uid})`);
  console.log('ℹ️  If this is a new account, send a password reset link from Firebase Console so the admin can set a password.');
  process.exit(0);
}

main().catch(error => {
  console.error('❌ Failed to provision admin account:', error.message || error);
  process.exit(1);
});
