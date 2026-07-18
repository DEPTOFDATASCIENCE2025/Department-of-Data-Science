// js/announcement.js
// Announcements backed by Firestore (collection "announcements"), newest first.

import { db } from './firebase-config.js';
import {
  collection,
  addDoc,
  onSnapshot,
  orderBy,
  query,
  doc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

(function () {
  const announcementsRef = collection(db, 'announcements');
  const announcementsQuery = query(announcementsRef, orderBy('date', 'desc'));
  let unsubscribe = null;
  let currentAnnouncements = [];

  // Helper to show custom, styled confirmation dialog on screen safely (bypasses iframe block on confirm())
  function showConfirmModal(title, message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'custom-modal-overlay';
    overlay.setAttribute('style', 'position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background-color: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 99999; backdrop-filter: blur(4px);');

    const modal = document.createElement('div');
    modal.className = 'dashboard-card';
    modal.setAttribute('style', 'width: 100%; max-width: 440px; padding: 24px; margin: 16px; border-radius: 12px; background-color: #ffffff; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04); border: 1px solid rgba(0,0,0,0.05);');

    const h3 = document.createElement('h3');
    h3.textContent = title;
    h3.setAttribute('style', 'margin: 0 0 12px 0; font-size: 1.25rem; font-weight: 600; color: #1e293b;');

    const p = document.createElement('p');
    p.textContent = message;
    p.setAttribute('style', 'margin: 0 0 24px 0; font-size: 0.95rem; color: #64748b; line-height: 1.5;');

    const actions = document.createElement('div');
    actions.setAttribute('style', 'display: flex; justify-content: flex-end; gap: 12px;');

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'button secondary';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.setAttribute('style', 'min-width: auto; padding: 8px 16px; margin: 0;');
    cancelBtn.addEventListener('click', () => {
      document.body.removeChild(overlay);
    });

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'button primary';
    confirmBtn.textContent = 'Delete';
    confirmBtn.setAttribute('style', 'min-width: auto; padding: 8px 16px; margin: 0; background-color: var(--accent); border-color: var(--accent); color: white;');
    confirmBtn.addEventListener('click', async () => {
      document.body.removeChild(overlay);
      await onConfirm();
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    modal.appendChild(h3);
    modal.appendChild(p);
    modal.appendChild(actions);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
  }

  // Helper to show styled on-screen notifications instead of window.alert()
  function showNotification(message, isError) {
    const statusDiv = document.getElementById('announcement-list-status');
    if (statusDiv) {
      statusDiv.textContent = message;
      statusDiv.className = isError ? 'form-message error' : 'form-message success';
      statusDiv.style.display = 'block';
      statusDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      
      setTimeout(() => {
        statusDiv.style.display = 'none';
      }, 6000);
    } else {
      console.log((isError ? 'ERROR: ' : 'SUCCESS: ') + message);
    }
  }

  function renderAdminAnnouncements(announcements) {
    const list = document.getElementById('admin-announcement-list');
    if (!list) return;

    const clearAllBtn = document.getElementById('clear-all-announcements-button');
    if (clearAllBtn) {
      if (announcements.length > 0) {
        clearAllBtn.style.display = 'inline-flex';
      } else {
        clearAllBtn.style.display = 'none';
      }
    }

    if (announcements.length === 0) {
      list.innerHTML = '<p style="text-align: center; color: var(--muted); padding: 40px 0;">No announcements available yet.</p>';
      return;
    }

    list.innerHTML = '';
    announcements.forEach((announcement) => {
      const article = document.createElement('article');
      article.className = 'announcement-item';

      const header = document.createElement('div');
      header.className = 'announcement-header';

      const titleWrapper = document.createElement('div');
      titleWrapper.innerHTML = `<h3 style="margin: 0 0 4px 0;">${announcement.title}</h3><span class="announcement-date">${announcement.date}</span>`;

      const deleteButton = document.createElement('button');
      deleteButton.className = 'button secondary delete-announcement-btn';
      deleteButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg> Delete`;
      
      deleteButton.addEventListener('click', () => {
        showConfirmModal(
          'Delete Announcement',
          `Are you sure you want to delete the announcement "${announcement.title}"?`,
          async () => {
            try {
              const docRef = doc(db, 'announcements', announcement.id);
              await deleteDoc(docRef);
              showNotification('Announcement deleted successfully.', false);
            } catch (error) {
              console.error('Failed to delete announcement:', error);
              showNotification('Failed to delete announcement. Please check permissions.', true);
            }
          }
        );
      });

      header.appendChild(titleWrapper);
      header.appendChild(deleteButton);

      const content = document.createElement('p');
      content.textContent = announcement.message;

      article.appendChild(header);
      article.appendChild(content);
      list.appendChild(article);
    });
  }

  function renderStudentAnnouncements(announcements) {
    const list = document.getElementById('student-announcement-list');
    if (!list) return;

    if (announcements.length === 0) {
      list.innerHTML = '<p>No announcements available yet.</p>';
      return;
    }

    list.innerHTML = '';
    announcements.forEach((announcement) => {
      const card = document.createElement('article');
      card.className = 'dashboard-card';
      card.innerHTML = `
        <h3>${announcement.title}</h3>
        <p>${announcement.message}</p>
        <small>${announcement.date}</small>
      `;
      list.appendChild(card);
    });
  }

  function formatDate(date) {
    return date.toISOString().split('T')[0];
  }

  function initializeAdminAnnouncementPage() {
    const button = document.getElementById('new-announcement-button');
    const formContainer = document.getElementById('announcement-form-container');
    const form = document.getElementById('admin-announcement-form');
    const status = document.getElementById('announcement-status');
    const clearAllBtn = document.getElementById('clear-all-announcements-button');

    if (!button || !formContainer || !form) return;

    button.addEventListener('click', () => {
      formContainer.classList.toggle('hidden');
    });

    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', () => {
        if (currentAnnouncements.length === 0) return;
        showConfirmModal(
          'Clear All Announcements',
          `Are you sure you want to delete all ${currentAnnouncements.length} announcements? This action cannot be undone.`,
          async () => {
            try {
              clearAllBtn.disabled = true;
              const promises = currentAnnouncements.map(announcement => {
                const docRef = doc(db, 'announcements', announcement.id);
                return deleteDoc(docRef);
              });
              await Promise.all(promises);
              showNotification('All announcements cleared successfully.', false);
            } catch (error) {
              console.error('Failed to clear announcements:', error);
              showNotification('Failed to clear some announcements. Please try again.', true);
            } finally {
              clearAllBtn.disabled = false;
            }
          }
        );
      });
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const titleInput = form.querySelector('[name="title"]');
      const messageInput = form.querySelector('[name="message"]');
      const title = titleInput.value.trim();
      const message = messageInput.value.trim();

      if (!title || !message) {
        status.textContent = 'Please add both a title and a message.';
        status.className = 'form-message error';
        return;
      }

      const submitButton = form.querySelector('button[type="submit"]');
      try {
        if (submitButton) submitButton.disabled = true;
        await addDoc(announcementsRef, {
          title,
          date: formatDate(new Date()),
          message
        });
        titleInput.value = '';
        messageInput.value = '';
        status.textContent = 'Announcement added successfully.';
        status.className = 'form-message success';
      } catch (error) {
        console.error('Failed to save announcement:', error);
        status.textContent = 'Something went wrong. Please try again.';
        status.className = 'form-message error';
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  function initializePages() {
    const isAdminPage = !!document.getElementById('admin-announcement-list');
    const isStudentPage = !!document.getElementById('student-announcement-list');

    if (isAdminPage) initializeAdminAnnouncementPage();
    if (!isAdminPage && !isStudentPage) return;

    // Live updates for both admin and student views — no manual refresh needed.
    unsubscribe = onSnapshot(announcementsQuery, (snapshot) => {
      const announcements = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      currentAnnouncements = announcements;
      if (isAdminPage) renderAdminAnnouncements(announcements);
      if (isStudentPage) renderStudentAnnouncements(announcements);
    }, (error) => {
      console.error('Failed to load announcements:', error);
    });
  }

  window.addEventListener('beforeunload', () => {
    if (unsubscribe) unsubscribe();
  });

  window.addEventListener('DOMContentLoaded', initializePages);
})();
