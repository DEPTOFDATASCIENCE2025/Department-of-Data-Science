// js/lecturers.js
// Lecturer directory backed by Firestore (collection "lecturers").
// Exposes functions on window because admin/lecturers.html and faculty.html
// call them from inline onclick="" attributes in generated HTML.

import { db } from './firebase-config.js';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const lecturersRef = collection(db, 'lecturers');

async function getAllLecturers() {
  const snapshot = await getDocs(lecturersRef);
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

async function getLecturer(id) {
  const snapshot = await getDoc(doc(db, 'lecturers', id));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

async function updateLecturer(id, updates) {
  await updateDoc(doc(db, 'lecturers', id), updates);
}

async function addLecturer(lecturer) {
  await addDoc(lecturersRef, lecturer);
}

async function deleteLecturer(id) {
  await deleteDoc(doc(db, 'lecturers', id));
}

function getInitials(name) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

async function displayLecturersInAdmin(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '<p>Loading lecturers...</p>';

  try {
    const lecturers = await getAllLecturers();
    container.innerHTML = '';
    lecturers.forEach((lecturer) => {
      const card = document.createElement('div');
      card.className = 'lecturer-card';
      card.innerHTML = `
        <div class="lecturer-avatar">${getInitials(lecturer.name)}</div>
        <div class="lecturer-info">
          <h3>${lecturer.name}</h3>
          ${lecturer.title ? `<p><strong>${lecturer.title}</strong></p>` : ''}
          <p>${lecturer.description}</p>
        </div>
        <div class="lecturer-actions">
          <button class="button secondary" onclick="editLecturer('${lecturer.id}')">Edit</button>
          <button class="button" onclick="deleteLecturerRecord('${lecturer.id}')" style="background: #fb6c6c; color: white;">Delete</button>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (error) {
    console.error('Failed to load lecturers:', error);
    container.innerHTML = '<p>Could not load lecturers. Please try again.</p>';
  }
}

async function displayFaculty(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--muted); padding: 40px 0;">Loading faculty...</p>';

  try {
    const lecturers = await getAllLecturers();
    container.innerHTML = '';
    if (lecturers.length === 0) {
      container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--muted); padding: 40px 0;">No faculty members registered yet.</p>';
      return;
    }
    lecturers.forEach((lecturer) => {
      const card = document.createElement('div');
      card.className = 'faculty-card';
      card.setAttribute('style', 'display: flex; flex-direction: column; align-items: center; text-align: center; padding: 32px 24px;');
      card.innerHTML = `
        <div style="width: 72px; height: 72px; border-radius: 50%; background: var(--primary-light); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1.5rem; margin-bottom: 20px; font-family: 'Plus Jakarta Sans', sans-serif;">
          ${getInitials(lecturer.name)}
        </div>
        <h3 style="margin: 0 0 6px 0; font-size: 1.25rem;">${lecturer.name}</h3>
        ${lecturer.title ? `<span style="display: inline-block; font-size: 0.85rem; font-weight: 700; color: var(--primary); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 16px; background: var(--primary-light); padding: 2px 10px; border-radius: 9999px;">${lecturer.title}</span>` : ''}
        <p style="margin: 0; font-size: 0.9rem; line-height: 1.6; color: var(--muted);">${lecturer.description}</p>
      `;
      container.appendChild(card);
    });
  } catch (error) {
    console.error('Failed to load faculty:', error);
    container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--accent); padding: 40px 0;">Could not load faculty list. Please try again.</p>';
  }
}

async function editLecturer(id) {
  const lecturer = await getLecturer(id);
  if (!lecturer) return;

  const formContainer = document.getElementById('edit-lecturer-form-container');
  if (!formContainer) return;

  formContainer.innerHTML = `
    <form class="registration-form" onsubmit="saveLecturerEdit(event, '${id}')">
      <label class="full-width">
        Lecturer Name
        <input type="text" id="edit-name" value="${lecturer.name}" required>
      </label>
      <label class="full-width">
        Title/Position
        <input type="text" id="edit-title" value="${lecturer.title || ''}">
      </label>
      <label class="full-width">
        Description/Specialization
        <textarea id="edit-description" rows="4" required>${lecturer.description}</textarea>
      </label>
      <div class="form-actions">
        <button type="submit" class="button primary">Save Changes</button>
        <button type="button" class="button secondary" onclick="cancelEdit()">Cancel</button>
      </div>
    </form>
  `;
  formContainer.style.display = 'block';
  formContainer.scrollIntoView({ behavior: 'smooth' });
}

async function saveLecturerEdit(event, id) {
  event.preventDefault();
  const name = document.getElementById('edit-name').value;
  const title = document.getElementById('edit-title').value;
  const description = document.getElementById('edit-description').value;

  try {
    await updateLecturer(id, { name, title, description });

    const formContainer = document.getElementById('edit-lecturer-form-container');
    if (formContainer) formContainer.style.display = 'none';

    await displayLecturersInAdmin('lecturers-list');
    alert('Lecturer information updated successfully!');
  } catch (error) {
    console.error('Failed to update lecturer:', error);
    alert('Something went wrong updating this lecturer. Please try again.');
  }
}

async function deleteLecturerRecord(id) {
  if (!confirm('Are you sure you want to delete this lecturer?')) return;

  try {
    await deleteLecturer(id);
    await displayLecturersInAdmin('lecturers-list');
    alert('Lecturer deleted successfully!');
  } catch (error) {
    console.error('Failed to delete lecturer:', error);
    alert('Something went wrong deleting this lecturer. Please try again.');
  }
}

function cancelEdit() {
  const formContainer = document.getElementById('edit-lecturer-form-container');
  if (formContainer) formContainer.style.display = 'none';
}

// Exposed globally because admin/lecturers.html and faculty.html call these
// from inline onclick="" attributes and their own inline <script> blocks.
window.getAllLecturers = getAllLecturers;
window.addLecturer = addLecturer;
window.displayLecturersInAdmin = displayLecturersInAdmin;
window.displayFaculty = displayFaculty;
window.editLecturer = editLecturer;
window.saveLecturerEdit = saveLecturerEdit;
window.deleteLecturerRecord = deleteLecturerRecord;
window.cancelEdit = cancelEdit;
