// js/students-admin.js
// Admin roster view: lists students who self-registered (collection "students"),
// with search, edit, and delete. Note: deleting here only removes the Firestore
// record — it does NOT delete the student's Firebase Auth login. Deleting Auth
// accounts requires the Firebase Admin SDK (a Cloud Function), which can't run
// safely from client-side code.

import { db } from './firebase-config.js';
import {
  collection,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const studentsRef = collection(db, 'students');
let allStudents = [];
let unsubscribe = null;

function getInitials(name) {
  return (name || '?').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function renderStudents(students) {
  const list = document.getElementById('students-list');
  if (!list) return;

  if (!students.length) {
    list.innerHTML = '<p class="registration-note">No students match this search.</p>';
    return;
  }

  list.innerHTML = students
    .map((student) => `
      <div class="student-card">
        <div class="student-avatar">${getInitials(student.fullName)}</div>
        <div class="student-info">
          <h3>${student.fullName || 'Unnamed student'}</h3>
          <p>Reg. Number: ${student.regNumber || '-'}</p>
          <p>Department: ${student.department || '-'} | Level: ${student.level || '-'}</p>
          <p>Email: ${student.email || '-'}</p>
        </div>
        <div class="student-actions">
          <button type="button" data-action="edit" data-id="${student.id}">Edit</button>
          <button type="button" data-action="delete" data-id="${student.id}">Delete</button>
        </div>
      </div>
    `)
    .join('');
}

function populateEditForm(student) {
  const container = document.getElementById('edit-student-form-container');
  if (!container) return;

  container.innerHTML = `
    <form id="edit-student-form" class="registration-form">
      <label class="full-width">
        Full Name
        <input type="text" name="fullName" value="${student.fullName || ''}" required>
      </label>
      <label class="full-width">
        Department
        <input type="text" name="department" value="${student.department || ''}">
      </label>
      <label class="full-width">
        Faculty
        <input type="text" name="faculty" value="${student.faculty || ''}">
      </label>
      <label class="full-width">
        Level
        <input type="text" name="level" value="${student.level || ''}">
      </label>
      <label class="full-width">
        Semester
        <input type="text" name="semester" value="${student.semester || ''}">
      </label>
      <div class="form-actions">
        <button type="submit" class="button primary">Save Changes</button>
        <button type="button" class="button secondary" id="cancel-student-edit">Cancel</button>
      </div>
      <p id="edit-student-status" class="form-message"></p>
    </form>
  `;
  container.style.display = 'block';
  container.scrollIntoView({ behavior: 'smooth' });

  document.getElementById('cancel-student-edit').addEventListener('click', () => {
    container.style.display = 'none';
  });

  document.getElementById('edit-student-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const status = document.getElementById('edit-student-status');
    const submitButton = form.querySelector('button[type="submit"]');

    const updates = {
      fullName: form.fullName.value.trim(),
      department: form.department.value.trim(),
      faculty: form.faculty.value.trim(),
      level: form.level.value.trim(),
      semester: form.semester.value.trim()
    };

    try {
      if (submitButton) submitButton.disabled = true;
      await updateDoc(doc(db, 'students', student.id), updates);
      status.textContent = 'Student record updated successfully.';
      status.className = 'form-message success';
      setTimeout(() => { container.style.display = 'none'; }, 1200);
    } catch (error) {
      console.error('Failed to update student:', error);
      status.textContent = 'Something went wrong. Please try again.';
      status.className = 'form-message error';
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

async function handleListClick(event) {
  const button = event.target.closest('button');
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;
  if (!id) return;

  if (action === 'edit') {
    const student = allStudents.find((s) => s.id === id);
    if (student) populateEditForm(student);
    return;
  }

  if (action === 'delete') {
    const student = allStudents.find((s) => s.id === id);
    const confirmed = confirm(
      `Delete the record for ${student?.fullName || 'this student'}?\n\n` +
      `This removes their profile data but does NOT delete their login account.`
    );
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, 'students', id));
    } catch (error) {
      console.error('Failed to delete student:', error);
      alert('Something went wrong deleting this record. Please try again.');
    }
  }
}

function applySearchFilter() {
  const input = document.getElementById('student-search-input');
  const term = (input?.value || '').trim().toLowerCase();

  if (!term) {
    renderStudents(allStudents);
    return;
  }

  const filtered = allStudents.filter((student) =>
    (student.fullName || '').toLowerCase().includes(term) ||
    (student.regNumber || '').toLowerCase().includes(term)
  );
  renderStudents(filtered);
}

function initializeStudentsPage() {
  const list = document.getElementById('students-list');
  if (!list) return;

  document.getElementById('student-search-input')?.addEventListener('input', applySearchFilter);
  list.addEventListener('click', handleListClick);

  unsubscribe = onSnapshot(studentsRef, (snapshot) => {
    allStudents = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    applySearchFilter();
  }, (error) => {
    console.error('Failed to load students:', error);
    list.innerHTML = '<p class="registration-note">Could not load students. Please try again.</p>';
  });
}

window.addEventListener('beforeunload', () => {
  if (unsubscribe) unsubscribe();
});

window.addEventListener('DOMContentLoaded', initializeStudentsPage);
