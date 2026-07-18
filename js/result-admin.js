// js/result-admin.js
// Admin results management. Results are stored in a "results" collection.
// Since students look up their own results by their Auth uid, this form looks
// up the student's uid from their registration number at save time and
// denormalizes studentUid + fullName onto the result doc for fast querying.

import { db } from './firebase-config.js';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  getDocs
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const resultsRef = collection(db, 'results');
const studentsRef = collection(db, 'students');
const coursesRef = collection(db, 'courses');
let allResults = [];
let unsubscribe = null;

// Simple grading scale — adjust to match your department's actual scale.
function computeGrade(score) {
  if (score >= 70) return { grade: 'A', status: 'Passed' };
  if (score >= 60) return { grade: 'B', status: 'Passed' };
  if (score >= 50) return { grade: 'C', status: 'Passed' };
  if (score >= 45) return { grade: 'D', status: 'Passed' };
  return { grade: 'F', status: 'Failed' };
}

function setStatus(message, isError) {
  const status = document.getElementById('admin-result-status');
  if (!status) return;
  status.textContent = message;
  status.className = isError ? 'form-message error' : 'form-message success';
}

function renderResults(results) {
  const tbody = document.getElementById('admin-results-tbody');
  if (!tbody) return;

  if (!results.length) {
    tbody.innerHTML = '<tr><td colspan="11">No results uploaded yet.</td></tr>';
    return;
  }

  tbody.innerHTML = results
    .map((result) => `
      <tr>
        <td>${result.studentName || '-'}</td>
        <td>${result.regNumber || '-'}</td>
        <td>${result.courseCode || '-'}</td>
        <td>${result.courseName || '-'}</td>
        <td>${result.testScore ?? '-'}</td>
        <td>${result.examScore ?? '-'}</td>
        <td><strong>${result.score ?? '-'}</strong></td>
        <td>${result.grade || '-'}</td>
        <td><span class="status-badge ${result.status === 'Failed' ? 'failed' : 'passed'}">${result.status || '-'}</span></td>
        <td>${result.semester || '-'}</td>
        <td>
          <button class="button primary" style="font-size: 0.8rem; padding: 6px 12px;" data-action="edit" data-id="${result.id}">Edit</button>
          <button class="button" style="font-size: 0.8rem; padding: 6px 12px; background:#fb6c6c; color:white;" data-action="delete" data-id="${result.id}">Delete</button>
        </td>
      </tr>
    `)
    .join('');
}

// Function to generate a dynamic course row
function createCourseRow(data = {}) {
  const container = document.getElementById('courses-rows-container');
  if (!container) return;

  const row = document.createElement('div');
  row.className = 'course-row';
  
  row.innerHTML = `
    <label>
      Course Code
      <input type="text" class="course-code-input" placeholder="e.g. DSC 101" value="${data.courseCode || ''}" required style="padding: 8px 12px; font-size: 0.9rem;">
    </label>
    <label>
      Course Name
      <input type="text" class="course-name-input" placeholder="e.g. Intro to Data Science" value="${data.courseName || ''}" required style="padding: 8px 12px; font-size: 0.9rem;">
    </label>
    <label>
      Units
      <input type="number" class="course-unit-input" min="1" max="10" value="${data.unit || '3'}" required style="padding: 8px 12px; font-size: 0.9rem;">
    </label>
    <label>
      Test Score (0-30)
      <input type="number" class="course-test-input" min="0" max="30" value="${data.testScore ?? '0'}" required style="padding: 8px 12px; font-size: 0.9rem;">
    </label>
    <label>
      Exam Score (0-100)
      <input type="number" class="course-exam-input" min="0" max="100" value="${data.examScore ?? '0'}" required style="padding: 8px 12px; font-size: 0.9rem;">
    </label>
    <button type="button" class="button remove-row-btn" style="min-width: auto; height: 38px; width: 38px; display: flex; align-items: center; justify-content: center; background: #fff1f2; color: var(--accent); border: 1px solid rgba(225, 29, 72, 0.15); border-radius: 6px; padding: 0;" title="Remove this course">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
    </button>
  `;

  // Attach delete click
  const removeBtn = row.querySelector('.remove-row-btn');
  removeBtn.addEventListener('click', () => {
    const currentRows = container.querySelectorAll('.course-row');
    if (currentRows.length > 1) {
      container.removeChild(row);
    } else {
      setStatus('At least one course row is required.', true);
    }
  });

  container.appendChild(row);
}

async function loadSemesterCourses() {
  const levelSelect = document.getElementById('load-level-select');
  const semesterSelect = document.getElementById('load-semester-select');
  if (!levelSelect || !semesterSelect) return;

  const level = levelSelect.value;
  const semester = semesterSelect.value;

  setStatus('Fetching courses from catalog...', false);

  try {
    const q = query(coursesRef, where('level', '==', level), where('semester', '==', semester));
    const querySnapshot = await getDocs(q);

    let courses = [];
    querySnapshot.forEach((docSnap) => {
      courses.push(docSnap.data());
    });

    if (courses.length === 0) {
      console.log(`No courses found in database for ${level} Level, ${semester} Semester. Loading default curriculum courses.`);
      if (level === '100') {
        if (semester === 'first') {
          courses = [
            { code: 'DSC 101', title: 'Introduction to Data Science', credits: 3 },
            { code: 'DSC 103', title: 'Python Programming', credits: 4 },
            { code: 'MTH 101', title: 'College Mathematics I', credits: 3 },
            { code: 'STA 111', title: 'Probability & Statistics I', credits: 3 },
            { code: 'GST 101', title: 'Communication in English', credits: 2 }
          ];
        } else {
          courses = [
            { code: 'DSC 102', title: 'Data Structures & Algorithms', credits: 3 },
            { code: 'DSC 104', title: 'Database Systems', credits: 3 },
            { code: 'MTH 102', title: 'Linear Algebra', credits: 3 },
            { code: 'STA 112', title: 'Probability & Statistics II', credits: 3 },
            { code: 'GST 102', title: 'Philosophy & Logic', credits: 2 }
          ];
        }
      } else if (level === '200') {
        if (semester === 'first') {
          courses = [
            { code: 'DSC 201', title: 'Data Wrangling & Visualization', credits: 3 },
            { code: 'DSC 203', title: 'R Programming for Data Science', credits: 3 },
            { code: 'MTH 201', title: 'Calculus III', credits: 3 },
            { code: 'STA 211', title: 'Statistical Inference', credits: 3 }
          ];
        } else {
          courses = [
            { code: 'DSC 202', title: 'Exploratory Data Analysis', credits: 3 },
            { code: 'DSC 204', title: 'Machine Learning Foundations', credits: 3 },
            { code: 'STA 212', title: 'Regression Analysis', credits: 3 },
            { code: 'GST 222', title: 'Peace and Conflict Resolution', credits: 2 }
          ];
        }
      } else if (level === '300') {
        if (semester === 'first') {
          courses = [
            { code: 'DSC 301', title: 'Supervised Learning', credits: 3 },
            { code: 'DSC 303', title: 'Big Data Technologies', credits: 3 },
            { code: 'STA 311', title: 'Multivariate Analysis', credits: 3 }
          ];
        } else {
          courses = [
            { code: 'DSC 302', title: 'Unsupervised Learning', credits: 3 },
            { code: 'DSC 304', title: 'Neural Networks & Deep Learning', credits: 4 },
            { code: 'STA 312', title: 'Time Series Analysis', credits: 3 }
          ];
        }
      } else {
        if (semester === 'first') {
          courses = [
            { code: 'DSC 401', title: 'Natural Language Processing', credits: 4 },
            { code: 'DSC 403', title: 'Data Science Capstone Project I', credits: 3 },
            { code: 'DSC 405', title: 'Ethics in AI & Data Science', credits: 2 }
          ];
        } else {
          courses = [
            { code: 'DSC 402', title: 'Computer Vision', credits: 4 },
            { code: 'DSC 404', title: 'Data Science Capstone Project II', credits: 4 },
            { code: 'DSC 406', title: 'Reinforcement Learning', credits: 3 }
          ];
        }
      }
    }

    const container = document.getElementById('courses-rows-container');
    if (!container) return;

    container.innerHTML = '';

    courses.forEach((course) => {
      createCourseRow({
        courseCode: course.code || course.courseCode,
        courseName: course.title || course.courseName,
        unit: course.credits || course.unit,
        testScore: 0,
        examScore: 0
      });
    });

    const form = document.getElementById('admin-result-form');
    if (form && (!form.semester.value || form.semester.value.trim() === '')) {
      const year = new Date().getFullYear();
      const semesterText = `${semester === 'first' ? 'First' : 'Second'} Semester ${year}/${year+1}`;
      form.semester.value = semesterText;
    }

    setStatus(`Loaded ${courses.length} courses for ${level} Level (${semester === 'first' ? 'First' : 'Second'} Semester) successfully!`, false);
  } catch (error) {
    console.error('Error loading semester courses:', error);
    setStatus('Failed to load courses. Please try adding manually.', true);
  }
}

function showForm() {
  document.getElementById('result-form-container')?.classList.remove('hidden');
  const container = document.getElementById('courses-rows-container');
  if (container) {
    container.innerHTML = '';
    createCourseRow(); // Start with exactly 1 empty course row
  }
  const addBtn = document.getElementById('add-course-row-btn');
  if (addBtn) addBtn.style.display = 'inline-flex';
  const loadBtn = document.getElementById('load-semester-courses-btn');
  if (loadBtn) loadBtn.style.display = 'inline-flex';
  const levelSelect = document.getElementById('load-level-select');
  if (levelSelect) levelSelect.style.display = 'inline-flex';
  const semesterSelect = document.getElementById('load-semester-select');
  if (semesterSelect) semesterSelect.style.display = 'inline-flex';
}

function hideAndResetForm() {
  const form = document.getElementById('admin-result-form');
  document.getElementById('result-form-container')?.classList.add('hidden');
  if (form) {
    form.reset();
    form.resultId.value = '';
  }
  const container = document.getElementById('courses-rows-container');
  if (container) {
    container.innerHTML = '';
  }
}

function populateForm(result) {
  const form = document.getElementById('admin-result-form');
  if (!form) return;
  form.regNumber.value = result.regNumber || '';
  form.semester.value = result.semester || '';
  form.resultId.value = result.id;
  
  // Create exactly 1 populated row for this course
  const container = document.getElementById('courses-rows-container');
  if (container) {
    container.innerHTML = '';
    createCourseRow({
      courseCode: result.courseCode,
      courseName: result.courseName,
      unit: result.unit,
      testScore: result.testScore ?? 0,
      examScore: result.examScore ?? result.score ?? 0
    });
  }

  // In edit mode, hide the "+ Add Course Row" button and delete button since we are only editing a single record
  const addBtn = document.getElementById('add-course-row-btn');
  if (addBtn) addBtn.style.display = 'none';
  const loadBtn = document.getElementById('load-semester-courses-btn');
  if (loadBtn) loadBtn.style.display = 'none';
  const levelSelect = document.getElementById('load-level-select');
  if (levelSelect) levelSelect.style.display = 'none';
  const semesterSelect = document.getElementById('load-semester-select');
  if (semesterSelect) semesterSelect.style.display = 'none';

  const removeBtn = container?.querySelector('.remove-row-btn');
  if (removeBtn) removeBtn.style.display = 'none';

  document.getElementById('result-form-container')?.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth' });
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const submitButton = form.querySelector('button[type="submit"]');

  const regNumber = form.regNumber.value.trim().toUpperCase();
  const semester = form.semester.value.trim();
  const resultId = form.resultId.value;
  const selectedLevel = document.getElementById('load-level-select')?.value?.trim() || '';

  if (!regNumber || !semester) {
    setStatus('Please fill in both the Student Registration Number and Semester.', true);
    return;
  }

  // Retrieve and validate all courses rows
  const container = document.getElementById('courses-rows-container');
  const rows = container?.querySelectorAll('.course-row') || [];
  const coursesToSave = [];

  for (const row of rows) {
    const courseCode = row.querySelector('.course-code-input').value.trim().toUpperCase();
    const courseName = row.querySelector('.course-name-input').value.trim();
    const unit = Number(row.querySelector('.course-unit-input').value);
    const testScore = Number(row.querySelector('.course-test-input').value);
    const examScore = Number(row.querySelector('.course-exam-input').value);

    if (!courseCode || !courseName || Number.isNaN(unit) || Number.isNaN(testScore) || Number.isNaN(examScore)) {
      setStatus('Please ensure all course fields are filled with valid values.', true);
      return;
    }

    if (testScore < 0 || testScore > 30) {
      setStatus(`Test score for ${courseCode} must be between 0 and 30.`, true);
      return;
    }

    if (examScore < 0 || examScore > 100) {
      setStatus(`Exam score for ${courseCode} must be between 0 and 100.`, true);
      return;
    }

    const score = Math.min(100, testScore + examScore);
    const { grade, status } = computeGrade(score);

    coursesToSave.push({
      courseCode,
      courseName,
      unit,
      testScore,
      examScore,
      score,
      grade,
      status
    });
  }

  if (coursesToSave.length === 0) {
    setStatus('Please add at least one course row.', true);
    return;
  }

  try {
    if (submitButton) submitButton.disabled = true;

    // Look up student from database
    const studentQuery = query(studentsRef, where('regNumber', '==', regNumber));
    const studentSnapshot = await getDocs(studentQuery);

    if (studentSnapshot.empty) {
      setStatus(`No student found with registration number ${regNumber}.`, true);
      if (submitButton) submitButton.disabled = false;
      return;
    }

    const studentDoc = studentSnapshot.docs[0];
    const studentData = studentDoc.data();

    if (resultId) {
      // Edit mode: update single doc
      const course = coursesToSave[0];
      const resultData = {
        studentUid: studentDoc.id,
        studentName: studentData.fullName || '',
        regNumber,
        semester,
        level: selectedLevel,
        ...course
      };
      await updateDoc(doc(db, 'results', resultId), resultData);
      setStatus('Result updated successfully.', false);
    } else {
      // Add mode: save all courses as individual documents in the collection
      const promises = coursesToSave.map(course => {
        const resultData = {
          studentUid: studentDoc.id,
          studentName: studentData.fullName || '',
          regNumber,
          semester,
          level: selectedLevel,
          ...course
        };
        return addDoc(resultsRef, resultData);
      });
      await Promise.all(promises);
      setStatus(`Successfully uploaded ${coursesToSave.length} courses for ${regNumber}!`, false);
    }

    setTimeout(hideAndResetForm, 1500);
  } catch (error) {
    console.error('Failed to save result(s):', error);
    setStatus('Something went wrong saving the result(s). Please try again.', true);
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

async function handleTableClick(event) {
  const button = event.target.closest('button');
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;
  if (!id) return;

  if (action === 'edit') {
    const result = allResults.find((r) => r.id === id);
    if (result) populateForm(result);
    return;
  }

  if (action === 'delete') {
    if (!confirm('Are you sure you want to delete this result record?')) return;
    try {
      await deleteDoc(doc(db, 'results', id));
    } catch (error) {
      console.error('Failed to delete result:', error);
      alert('Something went wrong deleting this result. Please try again.');
    }
  }
}

function initializeResultPage() {
  const tbody = document.getElementById('admin-results-tbody');
  if (!tbody) return;

  document.getElementById('upload-result-button')?.addEventListener('click', showForm);
  document.getElementById('cancel-result-form')?.addEventListener('click', hideAndResetForm);
  document.getElementById('admin-result-form')?.addEventListener('submit', handleFormSubmit);
  document.getElementById('add-course-row-btn')?.addEventListener('click', () => createCourseRow());
  document.getElementById('load-semester-courses-btn')?.addEventListener('click', loadSemesterCourses);
  tbody.addEventListener('click', handleTableClick);

  unsubscribe = onSnapshot(resultsRef, (snapshot) => {
    allResults = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    renderResults(allResults);
  }, (error) => {
    console.error('Failed to load results:', error);
    tbody.innerHTML = '<tr><td colspan="11">Could not load results. Please try again.</td></tr>';
  });
}

window.addEventListener('beforeunload', () => {
  if (unsubscribe) unsubscribe();
});

window.addEventListener('DOMContentLoaded', initializeResultPage);
