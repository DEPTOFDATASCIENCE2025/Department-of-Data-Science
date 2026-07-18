// js/firebase-config.js
// Initializes Firebase once and exports the initialized `app` and `analytics`.
// SETUP: Go to Firebase Console → Project Settings → General → Your apps →
// copy the config object for your Web App and paste it below.

// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-analytics.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyB7Z0ccZqAcvBoq58HlDTPIAIkXFZqzaPg",
  authDomain: "datasci-db-4d4f3.firebaseapp.com",
  projectId: "datasci-db-4d4f3",
  storageBucket: "datasci-db-4d4f3.appspot.com",
  messagingSenderId: "890488504820",
  appId: "1:890488504820:web:749bba972255e4d62079a1",
  measurementId: "G-7S727ZCE8R"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, analytics, auth, db };

