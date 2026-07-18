// scripts/setAdminClaim.js
// Usage: node scripts/setAdminClaim.js <email-or-uid>
// Requires a Firebase service account JSON. Set GOOGLE_APPLICATION_CREDENTIALS
// to point to it, or place the file at ./serviceAccountKey.json

const admin = require('firebase-admin');
const path = require('path');

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.resolve(__dirname, '..', 'serviceAccountKey.json');
const target = process.argv[2];

if (!target) {
  console.error('Usage: node scripts/setAdminClaim.js <email-or-uid>');
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = require(keyPath);
} catch (err) {
  console.error('Failed to load service account JSON. Set GOOGLE_APPLICATION_CREDENTIALS or place serviceAccountKey.json in project root.');
  console.error(err.message || err);
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

async function run() {
  try {
    let uid = target;
    if (target.includes('@')) {
      const user = await admin.auth().getUserByEmail(target);
      uid = user.uid;
    }

    await admin.auth().setCustomUserClaims(uid, { admin: true });
    console.log(`Successfully set admin claim for uid=${uid}`);
    process.exit(0);
  } catch (err) {
    console.error('Error setting admin claim:');
    console.error(err);
    process.exit(1);
  }
}

run();
