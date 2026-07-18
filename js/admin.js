// js/admin.js
// Firebase-backed admin login. Admin status is determined by presence of a
// matching document in the "admins" Firestore collection (keyed by uid).
// NOTE: Firestore Security Rules must restrict writes to this collection to
// the console/Cloud Functions only — never let clients write their own admin flag.

import { auth, db } from './firebase-config.js';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  fetchSignInMethodsForEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const ADMIN_EMAIL = 'departmentofdatascience459@gmail.com';

function redirectToDashboard() {
  window.location.href = '/admin/dashboard.html';
}

function redirectToAdminLogin() {
  window.location.href = 'adminlogin.html';
}

function setMessage(message, isError) {
  const status = document.getElementById('admin-login-status');
  if (!status) return;
  status.textContent = message;
  status.className = isError ? 'form-message error' : 'form-message success';
}

function setPendingMessage(message, isError) {
  sessionStorage.setItem('adminPendingMessage', message);
  sessionStorage.setItem('adminPendingMessageType', isError ? 'error' : 'success');
}

function consumePendingMessage() {
  const status = document.getElementById('admin-login-status');
  const message = sessionStorage.getItem('adminPendingMessage');
  if (!status || !message) return;

  const isError = sessionStorage.getItem('adminPendingMessageType') === 'error';
  setMessage(message, isError);
  sessionStorage.removeItem('adminPendingMessage');
  sessionStorage.removeItem('adminPendingMessageType');
}

function friendlyAuthError(error) {
  const map = {
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/user-not-found': 'Invalid admin email or password.',
    'auth/wrong-password': 'Invalid admin email or password.',
    'auth/invalid-credential': 'Invalid admin email or password.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.'
  };
  return map[error.code] || 'Something went wrong. Please try again.';
}

async function createAdminAccount(email, password) {
  const newCredential = await createUserWithEmailAndPassword(auth, email, password);
  await setDoc(doc(db, 'admins', newCredential.user.uid), {
    email: newCredential.user.email,
    role: 'admin',
    createdAt: new Date().toISOString()
  });
  await sendEmailVerification(newCredential.user);
  setPendingMessage('Admin account created. Please verify your email before logging in.', false);
  await signOut(auth);
  redirectToAdminLogin();
}

async function handleLogin(event) {
  event.preventDefault();

  const form = event.target;
  const email = form.email.value.trim().toLowerCase();
  const password = form.password.value;
  const statusElement = document.getElementById('admin-login-status');
  const submitButton = form.querySelector('button[type="submit"]');

  if (!email || !password) {
    setMessage('Please enter your email and password.', true);
    return;
  }

  try {
    if (submitButton) submitButton.disabled = true;

    const credential = await signInWithEmailAndPassword(auth, email, password);

    if (!credential.user.emailVerified) {
      setMessage('Please verify your email before logging in.', true);
      await signOut(auth).catch(() => {});
      if (submitButton) submitButton.disabled = false;
      return;
    }

    // First try custom claim check (recommended). If not present, fall back
    // to checking the `admins/{uid}` Firestore document (alternative 2).
    let isAdmin = false;
    try {
      const idTokenResult = await credential.user.getIdTokenResult();
      isAdmin = !!(idTokenResult && idTokenResult.claims && idTokenResult.claims.admin);
    } catch (tokenErr) {
      console.warn('Failed to read ID token claims:', tokenErr);
    }

    if (!isAdmin) {
      try {
        const adminDoc = await getDoc(doc(db, 'admins', credential.user.uid));
        isAdmin = adminDoc.exists();
      } catch (dbErr) {
        console.error('Failed to read admins doc:', dbErr);
      }
    }

    if (!isAdmin) {
      await signOut(auth);
      setMessage('You are not authorized as admin.', true);
      return;
    }

    setMessage('Login successful. Redirecting...', false);
    setTimeout(redirectToDashboard, 500);
  } catch (error) {
    console.error('Admin login failed:', error);
    setMessage(friendlyAuthError(error), true);
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

async function handlePasswordChange(event) {
  event.preventDefault();

  const form = event.target;
  const currentPassword = form.currentPassword.value;
  const newPassword = form.newPassword.value;
  const confirmPassword = form.confirmPassword.value;

  if (!currentPassword || !newPassword || !confirmPassword) {
    setMessage('Please fill in all password fields.', true);
    return;
  }

  if (newPassword.length < 6) {
    setMessage('New password must be at least 6 characters.', true);
    return;
  }

  if (newPassword !== confirmPassword) {
    setMessage('New passwords do not match.', true);
    return;
  }

  const user = auth.currentUser;
  if (!user) {
    setMessage('You must be logged in to change your password.', true);
    return;
  }

  try {
    // Firebase requires a recent login to change a password — re-authenticate first.
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    setMessage('Password changed successfully.', false);
    form.reset();
  } catch (error) {
    console.error('Password change failed:', error);
    if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
      setMessage('Current password is incorrect.', true);
    } else {
      setMessage(friendlyAuthError(error), true);
    }
  }
}

async function handleAdminLogout(event) {
  if (event) {
    event.preventDefault();
  }

  try {
    await signOut(auth);
  } catch (error) {
    console.warn('Admin logout failed:', error);
  }

  window.location.replace('../index.html');
}

function initializePasswordToggles() {
  const toggleButtons = document.querySelectorAll('.password-toggle-btn');
  toggleButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrapper = btn.closest('.password-wrapper') || btn.closest('div');
      if (!wrapper) return;
      const input = wrapper.querySelector('input');
      if (!input) return;
      
      const eyeIcon = btn.querySelector('.eye-icon');
      const eyeOffIcon = btn.querySelector('.eye-off-icon');
      
      if (input.type === 'password') {
        input.type = 'text';
        if (eyeIcon) eyeIcon.style.display = 'none';
        if (eyeOffIcon) eyeOffIcon.style.display = 'block';
      } else {
        input.type = 'password';
        if (eyeIcon) eyeIcon.style.display = 'block';
        if (eyeOffIcon) eyeOffIcon.style.display = 'none';
      }
    });
  });
}

function initializeAdminLoginPage() {
  initializePasswordToggles();

  const loginForm = document.getElementById('admin-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', handleLogin);
    consumePendingMessage();
  }

  const passwordForm = document.getElementById('admin-password-form');
  if (passwordForm) {
    passwordForm.addEventListener('submit', handlePasswordChange);
  }

  document.querySelectorAll('[data-admin-logout]').forEach((link) => {
    link.addEventListener('click', handleAdminLogout);
  });
}

window.addEventListener('DOMContentLoaded', initializeAdminLoginPage);
