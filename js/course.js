// js/course.js
// Course catalog backed by Firestore (collection "courses").
// Admin page: live-updating list with add/edit/delete.
// Student page: filter by level + semester, read-only.

import { auth, db } from './firebase-config.js';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

(function () {
  const coursesRef = collection(db, 'courses');
  const ADMIN_EMAIL = 'departmentofdatascience459@gmail.com';
  let editingCourseId = null;
  let unsubscribeAdminList = null;

  function setStatus(message, isError, statusElement) {
    if (!statusElement) return;
    statusElement.textContent = message;
    statusElement.className = isError ? 'form-message error' : 'form-message success';
  }

  async function ensureAdminAccess(statusElement) {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setStatus('Please sign in as an admin before uploading courses.', true, statusElement);
      return false;
    }

    const userEmail = currentUser.email ? currentUser.email.toLowerCase() : '';
    if (userEmail === ADMIN_EMAIL) {
      try {
        await setDoc(doc(db, 'admins', currentUser.uid), {
          email: currentUser.email,
          role: 'admin',
          createdAt: new Date().toISOString()
        }, { merge: true });
      } catch (error) {
        console.warn('Unable to sync admin document:', error);
      }
      return true;
    }

    try {
      const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
      if (adminDoc.exists()) {
        return true;
      }
    } catch (error) {
      console.warn('Unable to verify admin document:', error);
    }

    setStatus('Only the configured admin account can upload courses. Please sign in with the admin email.', true, statusElement);
    return false;
  }

  function createCourseRowCard(data = {}) {
    const container = document.getElementById('course-rows-container');
    if (!container) return;

    const card = document.createElement('div');
    card.className = 'course-row-card';

    const currentCount = container.querySelectorAll('.course-row-card').length + 1;

    card.innerHTML = `
      <div class="course-row-card-header">
        <h3 class="course-row-title">Course #${currentCount}</h3>
        <button type="button" class="remove-course-row-btn button secondary">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
          Remove
        </button>
      </div>
      <div class="form-grid">
        <label>
          Course Title
          <input type="text" class="course-title-input" placeholder="e.g. Introduction to Data Science" value="${data.title || ''}" required>
        </label>

        <label>
          Course Code
          <input type="text" class="course-code-input" placeholder="e.g. DSC 101" value="${data.code || ''}" required>
        </label>

        <label>
          Credits
          <input type="number" class="course-credits-input" placeholder="3" min="1" max="6" value="${data.credits || ''}" required>
        </label>

        <label>
          Level
          <select class="course-level-input" required>
            <option value="100" ${data.level === '100' ? 'selected' : ''}>100 Level</option>
            <option value="200" ${data.level === '200' ? 'selected' : ''}>200 Level</option>
            <option value="300" ${data.level === '300' ? 'selected' : ''}>300 Level</option>
            <option value="400" ${data.level === '400' ? 'selected' : ''}>400 Level</option>
          </select>
        </label>

        <label>
          Semester
          <select class="course-semester-input" required>
            <option value="first" ${data.semester === 'first' ? 'selected' : ''}>First Semester</option>
            <option value="second" ${data.semester === 'second' ? 'selected' : ''}>Second Semester</option>
          </select>
        </label>
      </div>
    `;

    const removeBtn = card.querySelector('.remove-course-row-btn');
    removeBtn.addEventListener('click', () => {
      const totalCards = container.querySelectorAll('.course-row-card').length;
      if (totalCards <= 1 && !editingCourseId) {
        alert('You must have at least one course in the form.');
        return;
      }
      card.remove();
      updateRowNumbers();
    });

    container.appendChild(card);
    updateRowNumbers();
  }

  function updateRowNumbers() {
    const container = document.getElementById('course-rows-container');
    if (!container) return;
    const cards = container.querySelectorAll('.course-row-card');
    cards.forEach((card, index) => {
      const titleEl = card.querySelector('.course-row-title');
      if (titleEl) {
        titleEl.textContent = `Course #${index + 1}`;
      }
      const removeBtn = card.querySelector('.remove-course-row-btn');
      if (removeBtn) {
        if (cards.length <= 1 && !editingCourseId) {
          removeBtn.style.display = 'none';
        } else {
          removeBtn.style.display = 'inline-flex';
        }
      }
    });
  }

  function resetCourseForm(form) {
    if (!form) return;
    form.reset();
    form.courseId.value = '';
    editingCourseId = null;

    const container = document.getElementById('course-rows-container');
    if (container) {
      container.innerHTML = '';
      createCourseRowCard();
    }

    const addMoreBtn = document.getElementById('add-course-row-btn');
    if (addMoreBtn) {
      addMoreBtn.style.display = 'inline-flex';
    }

    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    if (cancelEditBtn) {
      cancelEditBtn.style.display = 'none';
    }

    const submitButton = document.getElementById('submit-course-btn');
    if (submitButton) {
      submitButton.textContent = 'Add Courses';
    }
  }

  function populateCourseForm(course) {
    const form = document.getElementById('admin-course-form');
    if (!form) return;

    editingCourseId = course.id;
    form.courseId.value = course.id || '';

    const container = document.getElementById('course-rows-container');
    if (container) {
      container.innerHTML = '';
      createCourseRowCard(course);
    }

    const addMoreBtn = document.getElementById('add-course-row-btn');
    if (addMoreBtn) {
      addMoreBtn.style.display = 'none';
    }

    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    if (cancelEditBtn) {
      cancelEditBtn.style.display = 'inline-flex';
    }

    const submitButton = document.getElementById('submit-course-btn');
    if (submitButton) {
      submitButton.textContent = 'Update Course';
    }

    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderAdminCourses(courses) {
    const list = document.getElementById('admin-course-list');
    if (!list) return;

    if (!courses.length) {
      list.innerHTML = '<p class="registration-note">No courses have been added yet.</p>';
      return;
    }

    list.innerHTML = courses
      .map((course) => {
        return `
          <div class="course-item">
            <div class="course-info">
              <h3>${course.title}</h3>
              <div class="course-meta">
                <span><strong>Code:</strong> ${course.code}</span>
                <span><strong>Level:</strong> ${course.level} Level</span>
                <span><strong>Semester:</strong> ${course.semester}</span>
                <span><strong>Credits:</strong> ${course.credits}</span>
              </div>
            </div>
            <div class="course-actions">
              <button type="button" data-action="edit" data-id="${course.id}">Edit</button>
              <button type="button" data-action="delete" data-id="${course.id}">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderStudentCourses(courses) {
    const container = document.getElementById('student-course-results');
    if (!container) return;

    if (!courses.length) {
      container.innerHTML = '<p class="registration-note">No courses are available for this level and semester yet.</p>';
      return;
    }

    container.innerHTML = courses
      .map((course) => {
        return `
          <div class="card">
            <h3>${course.title}</h3>
            <ul>
              <li><strong>Code:</strong> ${course.code}</li>
              <li><strong>Credits:</strong> ${course.credits}</li>
              <li><strong>Semester:</strong> ${course.semester.charAt(0).toUpperCase() + course.semester.slice(1)} Semester</li>
            </ul>
          </div>
        `;
      })
      .join('');
  }

  async function handleAdminCourseSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const statusElement = document.getElementById('admin-course-status');
    const submitButton = document.getElementById('submit-course-btn');

    const container = document.getElementById('course-rows-container');
    if (!container) return;

    const cards = container.querySelectorAll('.course-row-card');
    if (cards.length === 0) {
      setStatus('Please add at least one course to upload.', true, statusElement);
      return;
    }

    const coursesToSave = [];
    let hasValidationError = false;

    cards.forEach((card) => {
      const titleInput = card.querySelector('.course-title-input');
      const codeInput = card.querySelector('.course-code-input');
      const creditsInput = card.querySelector('.course-credits-input');
      const levelSelect = card.querySelector('.course-level-input');
      const semesterSelect = card.querySelector('.course-semester-input');

      const title = titleInput ? titleInput.value.trim() : '';
      const code = codeInput ? codeInput.value.trim() : '';
      const credits = creditsInput ? parseInt(creditsInput.value) : NaN;
      const level = levelSelect ? levelSelect.value : '';
      const semester = semesterSelect ? semesterSelect.value : '';

      if (!title || !code || isNaN(credits) || !level || !semester) {
        hasValidationError = true;
        card.style.borderColor = '#ef4444';
      } else {
        card.style.borderColor = 'var(--border)';
        coursesToSave.push({ title, code, credits, level, semester });
      }
    });

    if (hasValidationError) {
      setStatus('Please fill in all required fields in the highlighted course form(s).', true, statusElement);
      return;
    }

    try {
      if (!(await ensureAdminAccess(statusElement))) {
        return;
      }

      if (submitButton) submitButton.disabled = true;
      setStatus(editingCourseId ? 'Updating course...' : 'Saving courses...', false, statusElement);

      if (editingCourseId) {
        await updateDoc(doc(db, 'courses', editingCourseId), coursesToSave[0]);
        setStatus('Course updated successfully.', false, statusElement);
      } else {
        for (const course of coursesToSave) {
          await addDoc(coursesRef, course);
        }
        setStatus(`Successfully saved ${coursesToSave.length} courses!`, false, statusElement);
      }

      resetCourseForm(form);
    } catch (error) {
      console.error('Failed to save course:', error);
      if (error?.code === 'permission-denied') {
        setStatus('Firestore permission was denied. Please refresh and sign in again with the admin account.', true, statusElement);
      } else {
        setStatus('Something went wrong saving the course(s). Please try again.', true, statusElement);
      }
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }

  async function handleAdminCourseListClick(event) {
    const button = event.target.closest('button');
    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;
    if (!id) return;

    if (action === 'edit') {
      const cachedCourse = window.__coursesCache?.find((c) => c.id === id);
      if (cachedCourse) populateCourseForm(cachedCourse);
      return;
    }

    if (action === 'delete') {
      try {
        await deleteDoc(doc(db, 'courses', id));
      } catch (error) {
        console.error('Failed to delete course:', error);
      }
    }
  }

  async function handleStudentFilterSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const level = form.level.value;
    const semester = form.semester.value;
    const container = document.getElementById('student-course-results');
    if (container) container.innerHTML = '<p class="registration-note">Loading courses...</p>';

    try {
      const filteredQuery = query(
        coursesRef,
        where('level', '==', level),
        where('semester', '==', semester)
      );
      const snapshot = await getDocs(filteredQuery);
      const courses = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      renderStudentCourses(courses);
    } catch (error) {
      console.error('Failed to load courses:', error);
      if (container) container.innerHTML = '<p class="registration-note">Could not load courses. Please try again.</p>';
    }
  }

  async function initializeCoursePage() {
    const adminForm = document.getElementById('admin-course-form');
    if (adminForm) {
      await ensureAdminAccess(document.getElementById('admin-course-status'));
      createCourseRowCard();

      adminForm.addEventListener('submit', handleAdminCourseSubmit);
      document.getElementById('admin-course-list')?.addEventListener('click', handleAdminCourseListClick);
      document.getElementById('add-course-row-btn')?.addEventListener('click', () => createCourseRowCard());
      document.getElementById('cancel-edit-btn')?.addEventListener('click', () => resetCourseForm(adminForm));

      // Live updates: any admin change reflects instantly without a page refresh.
      unsubscribeAdminList = onSnapshot(coursesRef, (snapshot) => {
        const courses = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        window.__coursesCache = courses;
        renderAdminCourses(courses);
      });
    }

    const studentForm = document.getElementById('student-course-filter-form');
    if (studentForm) {
      studentForm.addEventListener('submit', handleStudentFilterSubmit);
      const resultsContainer = document.getElementById('student-course-results');
      if (resultsContainer) {
        resultsContainer.innerHTML = '<p class="registration-note">Select a level and semester, then click Load Courses.</p>';
      }
    }
  }

  window.addEventListener('beforeunload', () => {
    if (unsubscribeAdminList) unsubscribeAdminList();
  });

  window.addEventListener('DOMContentLoaded', () => {
    initializeCoursePage();
  });
})();
