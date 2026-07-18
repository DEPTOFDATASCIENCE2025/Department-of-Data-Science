// js/results-student.js
// Shows only the logged-in student's own results, queried by their Auth uid.

import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {
  collection,
  onSnapshot,
  getDoc,
  doc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const resultsRef = collection(db, 'results');
let unsubscribe = null;
let currentUid = null;
let currentStudentProfile = null;

function getProfileRegNumber() {
  const regNumberInput = document.getElementById('reg-number-input');
  const typedRegNumber = regNumberInput ? regNumberInput.value.trim().toUpperCase() : '';
  const profileRegNumber = currentStudentProfile?.regNumber?.trim().toUpperCase() || '';
  const sessionRegNumber = (sessionStorage.getItem('dtsStudentRegNumber') || '').trim().toUpperCase();

  return typedRegNumber || profileRegNumber || sessionRegNumber;
}

function getSelectedFilters() {
  const levelSelect = document.getElementById('level-select');
  const semesterSelect = document.getElementById('semester-select');

  return {
    regNumber: getProfileRegNumber(),
    level: levelSelect ? levelSelect.value.trim() : '',
    semester: semesterSelect ? semesterSelect.value.trim() : ''
  };
}

function normalizeText(value) {
  return (value || '').toString().trim().toLowerCase();
}

function normalizeSemester(value) {
  const normalized = normalizeText(value);
  if (!normalized) return '';
  if (normalized.includes('first semester')) return 'first semester';
  if (normalized.includes('second semester')) return 'second semester';
  return normalized;
}

function matchesSelection(result, filters) {
  const selectedSemester = normalizeText(filters.semester);
  const selectedRegNumber = normalizeText(filters.regNumber);
  const resultRegNumber = normalizeText(result.regNumber);
  const resultSemester = normalizeSemester(result.semester);
  const normalizedSelectedSemester = normalizeSemester(selectedSemester);

  if (!selectedRegNumber) {
    return false;
  }

  if (resultRegNumber && resultRegNumber.includes(selectedRegNumber)) {
    if (!selectedSemester || !resultSemester || resultSemester === normalizedSelectedSemester) {
      return true;
    }
  }

  if (currentStudentProfile?.regNumber) {
    const profileRegNumber = normalizeText(currentStudentProfile.regNumber);
    if (profileRegNumber && profileRegNumber.includes(selectedRegNumber)) {
      if (!selectedSemester || !resultSemester || resultSemester === normalizedSelectedSemester) {
        return true;
      }
    }
  }

  return false;
}

function renderResults(results) {
  const tbody = document.getElementById('student-results-tbody');
  if (!tbody) return;

  if (!results.length) {
    tbody.innerHTML = '<tr><td colspan="10">No results match your selected level and semester.</td></tr>';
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
      </tr>
    `)
    .join('');
}

async function loadStudentProfile(uid) {
  try {
    const snapshot = await getDoc(doc(db, 'students', uid));
    currentStudentProfile = snapshot.exists() ? snapshot.data() : null;

    if (!currentStudentProfile?.regNumber) {
      const fallbackRegNumber = (sessionStorage.getItem('dtsStudentRegNumber') || '').trim();
      if (fallbackRegNumber) {
        currentStudentProfile = { ...(currentStudentProfile || {}), regNumber: fallbackRegNumber };
      }
    }
  } catch (error) {
    console.error('Failed to load student profile:', error);
    const fallbackRegNumber = (sessionStorage.getItem('dtsStudentRegNumber') || '').trim();
    currentStudentProfile = fallbackRegNumber ? { regNumber: fallbackRegNumber } : null;
  }
}

function clearResults() {
  const tbody = document.getElementById('student-results-tbody');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="10">Enter your registration number and choose a semester, then click Load Results.</td></tr>';
  }
}

function loadResultsForStudent(uid) {
  currentUid = uid;
  const tbody = document.getElementById('student-results-tbody');
  const { regNumber, level, semester } = getSelectedFilters();

  if (!regNumber) {
    clearResults();
    return;
  }

  if (unsubscribe) {
    unsubscribe();
  }

  const studentResultsQuery = regNumber
    ? query(resultsRef, where('regNumber', '==', regNumber.toUpperCase()))
    : resultsRef;

  unsubscribe = onSnapshot(studentResultsQuery, (snapshot) => {
    const results = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    const filteredResults = results.filter((result) => {
      const sameStudent = !result.studentUid || result.studentUid === uid || normalizeText(result.regNumber) === normalizeText(regNumber);
      return sameStudent && matchesSelection(result, { regNumber, level, semester });
    });

    if (filteredResults.length) {
      renderResults(filteredResults);
    } else {
      tbody.innerHTML = '<tr><td colspan="10">No results found for the selected registration number and semester.</td></tr>';
    }
  }, (error) => {
    console.error('Failed to load results:', error);
    if (tbody) tbody.innerHTML = '<tr><td colspan="10">Could not load your results. Please try again.</td></tr>';
  });
}

window.addEventListener('beforeunload', () => {
  if (unsubscribe) unsubscribe();
});

window.addEventListener('DOMContentLoaded', () => {
  const loadButton = document.getElementById('load-results-btn');

  if (loadButton) {
    loadButton.addEventListener('click', async () => {
      if (!currentUid) {
        return;
      }
      await loadStudentProfile(currentUid);
      loadResultsForStudent(currentUid);
    });
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user || !user.emailVerified) {
      window.location.href = '../login.html';
      return;
    }
    currentUid = user.uid;
    await loadStudentProfile(user.uid);
    clearResults();
  });
});
