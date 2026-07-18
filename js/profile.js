// js/profile.js
// Loads and saves the logged-in student's profile to Firestore
// (collection "students", doc ID = Firebase Auth uid).
//
// NOTE on photos: this stores the photo as a base64 string directly on the
// Firestore document, same size trade-off as the old localStorage approach.
// Firestore documents cap out at 1MB, so this only works for small images.
// For a production build, switch to Firebase Storage (upload the file there,
// save just the download URL on the document) — ask if you want that swapped in.

import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

let currentUid = null;
let pendingPhotoData = null;
const MAX_PHOTO_SIZE_BYTES = 900 * 1024;

const photoInput = document.getElementById('profile-photo-input');
const photoPreview = document.getElementById('profile-photo-preview');
const deletePhotoButton = document.getElementById('delete-photo-btn');

function getBase64Size(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.ceil((base64.length * 3) / 4);
}

async function compressImage(file, maxWidth = 800, quality = 0.7) {
  const img = new Image();
  const objectUrl = URL.createObjectURL(file);

  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    let width = img.width;
    let height = img.height;

    if (width > maxWidth) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    }

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

if (photoInput) {
  photoInput.addEventListener('change', async function (e) {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showMessage('Please choose an image smaller than 5MB.', true);
      return;
    }

    try {
      pendingPhotoData = await compressImage(file);
      if (getBase64Size(pendingPhotoData) > MAX_PHOTO_SIZE_BYTES) {
        pendingPhotoData = null;
        showMessage('The selected image is still too large to save. Please choose a smaller photo.', true);
        return;
      }

      if (photoPreview) photoPreview.src = pendingPhotoData;
    } catch (error) {
      console.error('Failed to process profile photo:', error);
      showMessage('Could not process the selected photo. Please try another image.', true);
    }
  });
}

if (deletePhotoButton) {
  deletePhotoButton.addEventListener('click', async function () {
    if (!currentUid) {
      showMessage('You must be logged in to delete your photo.', true);
      return;
    }

    pendingPhotoData = null;
    if (photoPreview) {
      photoPreview.src = 'https://via.placeholder.com/200?text=Upload+Photo';
    }

    try {
      await setDoc(doc(db, 'students', currentUid), { photoData: '' }, { merge: true });
      showMessage('Photo removed successfully.', false);
    } catch (error) {
      console.error('Failed to delete photo:', error);
      showMessage('Something went wrong deleting your photo. Please try again.', true);
    }
  });
}

function fillField(id, value) {
  const field = document.getElementById(id);
  if (field) field.value = value || '';
}

async function loadProfileData(uid) {
  try {
    const snapshot = await getDoc(doc(db, 'students', uid));
    if (!snapshot.exists()) return;

    const data = snapshot.data();
    if (data.photoData && photoPreview) {
      photoPreview.src = data.photoData;
    }

    fillField('fullName', data.fullName);
    fillField('studentID', data.regNumber);
    fillField('email', data.email);
    fillField('phone', data.phone);
    fillField('department', data.department);
    fillField('faculty', data.faculty);
    fillField('programmeType', data.programmeType);
    fillField('level', data.level);
    fillField('semester', data.semester);
    fillField('address', data.address);
  } catch (error) {
    console.error('Failed to load profile data:', error);
  }
}

function setupFormHandling() {
  const form = document.querySelector('.profile-form');
  if (!form) return;

  form.addEventListener('submit', async function (e) {
    e.preventDefault();

    if (!currentUid) {
      showMessage('Your session is still loading. Please wait a moment and try again.', true);
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    const fullNameField = document.getElementById('fullName');
    const emailField = document.getElementById('email');
    const phoneField = document.getElementById('phone');
    const departmentField = document.getElementById('department');
    const facultyField = document.getElementById('faculty');
    const programmeTypeField = document.getElementById('programmeType');
    const levelField = document.getElementById('level');
    const semesterField = document.getElementById('semester');
    const addressField = document.getElementById('address');

    const profileData = {
      fullName: fullNameField ? fullNameField.value.trim() : '',
      email: emailField ? emailField.value.trim() : '',
      phone: phoneField ? phoneField.value.trim() : '',
      department: departmentField ? departmentField.value.trim() : '',
      faculty: facultyField ? facultyField.value.trim() : '',
      programmeType: programmeTypeField ? programmeTypeField.value.trim() : '',
      level: levelField ? levelField.value.trim() : '',
      semester: semesterField ? semesterField.value.trim() : '',
      address: addressField ? addressField.value.trim() : ''
    };

    if (pendingPhotoData !== null) {
      const photoSize = getBase64Size(pendingPhotoData);
      if (photoSize > MAX_PHOTO_SIZE_BYTES) {
        pendingPhotoData = null;
        showMessage('The selected photo is too large to save. Your profile was updated without the photo.', true);
      } else {
        profileData.photoData = pendingPhotoData;
      }
    }

    try {
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Saving...';
      }
      // merge: true keeps fields like regNumber/createdAt set at registration.
      await setDoc(doc(db, 'students', currentUid), profileData, { merge: true });
      showMessage('Profile updated successfully! Changes will be reflected in your dashboard.', false);
    } catch (error) {
      console.error('Failed to save profile:', error);
      showMessage('Something went wrong saving your profile. Please try again.', true);
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Save Changes';
      }
    }
  });
}

function showMessage(message, isError) {
  const notification = document.createElement('div');
  notification.className = isError ? 'notification error' : 'notification success';
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${isError ? '#f87171' : '#4ade80'};
    color: white;
    padding: 16px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 1000;
    animation: slideIn 0.3s ease;
  `;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(400px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(400px); opacity: 0; }
  }
`;
document.head.appendChild(style);

window.addEventListener('DOMContentLoaded', () => {
  setupFormHandling();

  onAuthStateChanged(auth, (user) => {
    if (!user || !user.emailVerified) {
      window.location.href = '../login.html';
      return;
    }
    currentUid = user.uid;
    loadProfileData(user.uid);
  });
});
