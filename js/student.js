// js/student.js
// Student dashboard overview — reads the logged-in student's own document
// from Firestore (collection "students", doc ID = Firebase Auth uid).

import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function renderOverview(data) {
  setText('studentNameDisplay', data.fullName || 'Student Name');
  setText('studentIDDisplay', 'Student ID: ' + (data.regNumber || '-'));
  setText('emailDisplay', 'Email: ' + (data.email || '-'));
  setText('regNumberDisplay', data.regNumber || '-');
  setText('programmeTypeDisplay', data.programmeType || '-');
  setText('departmentDisplay', data.department || '-');
  setText('facultyDisplay', data.faculty || '-');
  setText('semesterDisplay', data.semester || '-');
  setText('levelDisplay', data.level || '-');

  const profileIcon = document.getElementById('studentProfileIcon');
  if (profileIcon && data.photoData) {
    profileIcon.src = data.photoData;
  }
}

async function loadStudentOverview(uid) {
  try {
    const snapshot = await getDoc(doc(db, 'students', uid));
    if (snapshot.exists()) {
      renderOverview(snapshot.data());
    }
  } catch (error) {
    console.error('Failed to load student overview:', error);
  }
}

// Update status color based on academic standing (unchanged from original —
// call this yourself once results/GPA data is wired up, e.g.
// updateStatusColor(document.getElementById('someStatusElement'), 'Good')).
function updateStatusColor(element, status) {
  if (!element) return;
  element.classList.remove('status-good', 'status-fair', 'status-warning', 'status-critical');
  const statusLower = (status || '').toLowerCase();
  if (statusLower.includes('excellent') || statusLower.includes('good')) {
    element.classList.add('status-good');
  } else if (statusLower.includes('fair')) {
    element.classList.add('status-fair');
  } else if (statusLower.includes('warning')) {
    element.classList.add('status-warning');
  } else if (statusLower.includes('critical') || statusLower.includes('probation')) {
    element.classList.add('status-critical');
  }
}

function setupNavigation() {
  const links = document.querySelectorAll('a[href="#"]');
  links.forEach((link) => {
    link.addEventListener('click', function (e) {
      if (this.href.endsWith('#')) {
        e.preventDefault();
      }
    });
  });
}

window.addEventListener('DOMContentLoaded', () => {
  setupNavigation();

  onAuthStateChanged(auth, (user) => {
    if (!user || !user.emailVerified) {
      window.location.href = '../login.html';
      return;
    }
    loadStudentOverview(user.uid);
  });
});
