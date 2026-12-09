import 'dotenv/config';
import { initDb } from '../server/config/db.js';

async function main() {
  console.log('Running Firestore seed check...');
  await initDb();
  console.log('✅ Firestore initialization complete.');
  process.exit(0);
}

main().catch(error => {
  console.error('❌ Firestore initialization failed:', error);
  process.exit(1);
});
