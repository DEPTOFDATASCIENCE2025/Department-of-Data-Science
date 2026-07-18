// js/auth.js
// Firebase-backed authentication for students.
// Handles: registration, email verification, login, logout, and route guards.

import { auth, db } from './firebase-config.js';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  deleteUser
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {
  doc,
  setDoc,
  getDoc,
  query,
  where,
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

// ---------- Utility functions ----------
function getCorrectPath(path) {
  const currentPath = window.location.pathname || '';
  if (currentPath.includes('/student/')) {
    return `../${path.replace(/^\.?\//, '')}`;
  }
  return path;
}

function redirectToLogin() {
  window.location.href = getCorrectPath('login.html');
}

function redirectToDashboard() {
  window.location.href = getCorrectPath('student/dashboard.html');
}

function setMessage(message, isError, statusElement) {
  if (!statusElement) return;
  statusElement.textContent = message;
  statusElement.className = isError ? 'form-message error' : 'form-message success';
}

function setPendingMessage(message, isError) {
  sessionStorage.setItem('authPendingMessage', message);
  sessionStorage.setItem('authPendingMessageType', isError ? 'error' : 'success');
}

function consumePendingMessage(statusElement) {
  const message = sessionStorage.getItem('authPendingMessage');
  if (!message) return;

  const isError = sessionStorage.getItem('authPendingMessageType') === 'error';
  setMessage(message, isError, statusElement);
  sessionStorage.removeItem('authPendingMessage');
  sessionStorage.removeItem('authPendingMessageType');
}

function friendlyAuthError(error) {
  const map = {
    'auth/email-already-in-use': 'This email is already registered.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/user-not-found': 'No account found for this email. Please register first.',
    'auth/wrong-password': 'Incorrect password. Please try again.',
    'auth/invalid-credential': 'Incorrect email or password. Please try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'auth/network-request-failed': 'Network error. Check your internet connection.'
  };
  return map[error.code] || 'Something went wrong. Please try again.';
}

export async function handlePasswordReset(event) {
  event.preventDefault();

  const form = event.target;
  const emailInput = document.getElementById('reset-email');
  const statusElement = document.getElementById('reset-status');
  const submitButton = document.getElementById('reset-btn');
  const email = emailInput ? emailInput.value.trim().toLowerCase() : '';

  if (!email) {
    setMessage('Please enter your email address.', true, statusElement);
    return;
  }

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'Sending...';
  }

  try {
    await sendPasswordResetEmail(auth, email);
    setMessage('Password reset email sent! Please check your inbox.', false, statusElement);
    if (form) form.reset();

    setTimeout(() => {
      window.location.href = 'login.html';
    }, 3000);
  } catch (error) {
    const map = {
      'auth/invalid-email': 'Please enter a valid email address.',
      'auth/user-not-found': 'No account found for this email. Please register first.',
      'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.'
    };
    setMessage(map[error.code] || 'Something went wrong. Please try again.', true, statusElement);
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Send Reset Link';
    }
  }
}

// ---------- Registration ----------
async function handleRegistration(event) {
  event.preventDefault();
  const form = event.target;
  const regNumber = form.regNumber.value.trim().toUpperCase();
  const fullName = form.fullName.value.trim();
  const email = form.email.value.trim().toLowerCase();
  const password = form.password.value;
  const confirmPassword = form.confirmPassword.value;
  const statusElement = document.getElementById('registration-status');
  const submitButton = form.querySelector('button[type="submit"]');

  setMessage('', false, statusElement);

  // Validation
  if (!regNumber || !fullName || !email || !password || !confirmPassword) {
    setMessage('Please fill in all fields.', true, statusElement);
    return;
  }

  const serialNumber = parseInt(regNumber.split('/').pop(), 10);
  if (!serialNumber || serialNumber < 1 || serialNumber > 136) {
    setMessage('Registration number must be between 25/CO/DS/001 and 25/CO/DS/136.', true, statusElement);
    return;
  }

  if (password.length < 6) {
    setMessage('Password must be at least 6 characters.', true, statusElement);
    return;
  }

  if (password !== confirmPassword) {
    setMessage('Passwords do not match.', true, statusElement);
    return;
  }

  try {
    // Disable button and show loading
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Registering...';
    }

    // Create user first so Firestore operations run under an authenticated session.
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const user = credential.user;

    // Check if registration number already exists
    const regQuery = query(collection(db, 'students'), where('regNumber', '==', regNumber));
    const existing = await getDocs(regQuery);
    if (!existing.empty) {
      await deleteUser(user).catch((cleanupError) => {
        console.error('Failed to delete user after duplicate registration number:', cleanupError);
      });
      await signOut(auth).catch(() => {});

      setMessage('This registration number is already used.', true, statusElement);
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Register';
      }
      return;
    }

    // Save student data to Firestore
    await setDoc(doc(db, 'students', user.uid), {
      regNumber,
      fullName,
      email,
      createdAt: new Date().toISOString(),
      emailVerified: false
    });
    await sendEmailVerification(user);

    setPendingMessage('Registration successful! Please verify your email before logging in.', false);
    await signOut(auth).catch(() => {});
    form.reset();
    if (submitButton) {
      submitButton.textContent = 'Registered!';
      submitButton.disabled = false;
    }
    redirectToLogin();

  } catch (error) {
    console.error('Registration failed:', error);
    setMessage(friendlyAuthError(error), true, statusElement);
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Register';
    }
  }
}

// ---------- Login ----------
async function handleLogin(event) {
  event.preventDefault();
  const form = event.target;
  const email = form.email.value.trim().toLowerCase();
  const password = form.password.value;
  const statusElement = document.getElementById('login-status');
  const submitButton = form.querySelector('button[type="submit"]');

  setMessage('', false, statusElement);

  if (!email || !password) {
    setMessage('Please enter both email and password.', true, statusElement);
    return;
  }

  try {
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Logging in...';
    }

    const credential = await signInWithEmailAndPassword(auth, email, password);

    // Check email verification immediately before allowing any login flow to continue.
    if (!credential.user.emailVerified) {
      try {
        await sendEmailVerification(credential.user);
      } catch (emailError) {
        console.warn('Failed to resend verification email:', emailError);
      }

      setMessage('Please verify your email before logging in.', true, statusElement);
      await signOut(auth).catch(() => {});
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Login';
      }
      return;
    }

    // Get student data
    const studentDoc = await getDoc(doc(db, 'students', credential.user.uid));
    if (!studentDoc.exists()) {
      setMessage('Student record not found. Please contact support.', true, statusElement);
      await signOut(auth);
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Login';
      }
      return;
    }

    const studentData = studentDoc.data();
    sessionStorage.setItem('dtsStudentName', studentData.fullName || 'Student');
    sessionStorage.setItem('dtsStudentRegNumber', studentData.regNumber);
    sessionStorage.setItem('dtsStudentEmail', studentData.email);

    setMessage('Login successful! Redirecting...', false, statusElement);
    if (submitButton) {
      submitButton.textContent = 'Logged in!';
    }
    setTimeout(redirectToDashboard, 800);

  } catch (error) {
    console.error('Login failed:', error);
    setMessage(friendlyAuthError(error), true, statusElement);
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Login';
    }
  }
}

// ---------- Logout ----------
async function logoutStudent() {
  try {
    await signOut(auth);
    sessionStorage.removeItem('dtsStudentName');
    sessionStorage.removeItem('dtsStudentRegNumber');
    sessionStorage.removeItem('dtsStudentEmail');
    return true;
  } catch (error) {
    console.error('Logout failed:', error);
    return false;
  }
}

function initializeLogoutPage() {
  const logoutButton = document.getElementById('logout-button');
  const logoutStatus = document.getElementById('logout-status');

  if (logoutButton) {
    logoutButton.addEventListener('click', async (e) => {
      e.preventDefault();
      const success = await logoutStudent();
      if (logoutStatus) {
        if (success) {
          setMessage('Logged out successfully. Redirecting...', false, logoutStatus);
          setTimeout(redirectToLogin, 1500);
        } else {
          setMessage('Logout failed. Please try again.', true, logoutStatus);
        }
      }
    });
  }

  // For pages that auto-logout (e.g., logout.html)
  if (logoutStatus && !logoutButton) {
    logoutStudent().then(() => {
      setMessage('Logged out successfully.', false, logoutStatus);
      setTimeout(redirectToLogin, 1500);
    });
  }
}

// ---------- Auth Guard (protect pages) ----------
function initializeAuthGuard() {
  const requiresAuth = document.body.dataset.requiresAuth;
  if (!requiresAuth) return;

  const loadingElement = document.getElementById('auth-loading');
  if (loadingElement) loadingElement.style.display = 'block';

  onAuthStateChanged(auth, async (user) => {
    if (loadingElement) loadingElement.style.display = 'none';

    if (!user || !user.emailVerified) {
      // Save intended page for later redirect
      sessionStorage.setItem('redirectAfterLogin', window.location.pathname);
      if (user) {
        setPendingMessage('Please verify your email before logging in.', true);
      }
      await signOut(auth).catch(() => {});
      redirectToLogin();
      return;
    }

    // Verify user exists in Firestore
    try {
      const studentDoc = await getDoc(doc(db, 'students', user.uid));
      if (!studentDoc.exists()) {
        await signOut(auth);
        redirectToLogin();
        return;
      }
      const data = studentDoc.data();
      sessionStorage.setItem('dtsStudentName', data.fullName || 'Student');
      sessionStorage.setItem('dtsStudentRegNumber', data.regNumber || '');
      sessionStorage.setItem('dtsStudentEmail', data.email || '');

      const protectedContent = document.getElementById('protected-content');
      if (protectedContent) protectedContent.style.display = 'block';
    } catch (error) {
      console.error('Error verifying student record:', error);
    }
  });
}

// ---------- Redirect logged-in users away from login/register ----------
function checkAlreadyLoggedIn() {
  const currentPath = window.location.pathname || '';
  if (currentPath.includes('register.html') || currentPath === '/' || currentPath === '') {
    onAuthStateChanged(auth, (user) => {
      if (user && user.emailVerified) {
        setTimeout(redirectToDashboard, 500);
      }
    });
  }
}

// ---------- Resend verification email ----------
async function resendVerificationEmail() {
  const statusElement = document.getElementById('verification-status');
  const button = document.getElementById('resend-verification-btn');
  try {
    if (button) {
      button.disabled = true;
      button.textContent = 'Sending...';
    }
    const user = auth.currentUser;
    if (!user) {
      setMessage('No user found. Please login again.', true, statusElement);
      return;
    }
    await sendEmailVerification(user);
    setMessage('Verification email sent! Please check your inbox.', false, statusElement);
    if (button) {
      button.textContent = 'Sent!';
      setTimeout(() => {
        button.textContent = 'Resend Verification Email';
        button.disabled = false;
      }, 3000);
    }
  } catch (error) {
    console.error('Failed to send verification email:', error);
    setMessage('Failed to send verification email. Please try again.', true, statusElement);
    if (button) {
      button.textContent = 'Resend Verification Email';
      button.disabled = false;
    }
  }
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

// ---------- Initialization ----------
function initializeAuth() {
  // Initialize password toggles
  initializePasswordToggles();

  // Login form
  const loginForm = document.getElementById('student-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', handleLogin);

    // Stop automatic login by signing out any pre-existing user session on visiting the login page
    signOut(auth).catch((err) => console.warn('Auto signout failed:', err));

    const loginStatus = document.getElementById('login-status');
    if (loginStatus) {
      consumePendingMessage(loginStatus);
    }
  }

  const resetForm = document.getElementById('reset-password-form');
  if (resetForm) {
    resetForm.addEventListener('submit', handlePasswordReset);
  }

  // Registration form
  const registrationForm = document.getElementById('student-registration-form');
  if (registrationForm) registrationForm.addEventListener('submit', handleRegistration);

  // Resend verification button
  const resendBtn = document.getElementById('resend-verification-btn');
  if (resendBtn) resendBtn.addEventListener('click', resendVerificationEmail);

  // Logout
  initializeLogoutPage();

  // Auth guard for protected pages
  initializeAuthGuard();

  // Redirect if already logged in
  checkAlreadyLoggedIn();
}

// Ensure DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeAuth);
} else {
  initializeAuth();
}