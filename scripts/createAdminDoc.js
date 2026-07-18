// scripts/createAdminDoc.js
// Usage: node scripts/createAdminDoc.js <admin-email>
// Requires a Firebase service account JSON. Set GOOGLE_APPLICATION_CREDENTIALS
// to point to it, or place the file at ./serviceAccountKey.json

const admin = require('firebase-admin');
const path = require('path');

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.resolve(__dirname, '..', 'serviceAccountKey.json');
const targetEmail = process.argv[2];

if (!targetEmail) {
  console.error('Usage: node scripts/createAdminDoc.js <admin-email>');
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
    const user = await admin.auth().getUserByEmail(targetEmail);
    const uid = user.uid;
    const db = admin.firestore();

    await db.doc(`admins/${uid}`).set({
      email: targetEmail,
      role: 'admin',
      createdAt: new Date().toISOString()
    });

    console.log(`Successfully created admins/${uid} for ${targetEmail}`);
    process.exit(0);
  } catch (err) {
    console.error('Error creating admin doc:');
    console.error(err);
    process.exit(1);
  }
}

run();
