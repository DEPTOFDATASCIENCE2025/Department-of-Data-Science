// Operating in local-only mode for contact messages (no Firebase usage)

const CONTACT_DOC_ID = 'contact';
const STORAGE_KEY = 'dts-contact-details';

const defaultContactDetails = {
  email: 'support@dtswebsite.com',
  phone: '+1 234 567 890',
  campusOffice: 'Faculty of Computing, Opposite 1k Capacity, University of Uyo Permanent Site',
  officeHours: 'Mon - Fri, 8:00 AM - 5:00 PM'
};

function getStoredContactDetails() {
  try {
    const storedValue = localStorage.getItem(STORAGE_KEY);
    return storedValue ? JSON.parse(storedValue) : null;
  } catch (error) {
    console.warn('Unable to read contact details from local storage:', error);
    return null;
  }
}

function renderMessageInbox(messages) {
  const inbox = document.getElementById('contact-message-inbox');
  if (!inbox) return;

  if (!messages.length) {
    inbox.innerHTML = '<p class="empty-state">No messages yet.</p>';
    return;
  }

  inbox.innerHTML = messages.map((message) => {
    const timestamp = message.createdAt ? new Date(message.createdAt).toLocaleString() : 'Just now';
    return `
      <div class="dashboard-card message-item" style="margin-bottom: 12px; position: relative;">
        <button type="button" class="delete-message-btn" data-message-id="${message.id}" title="Delete message" style="position: absolute; top: 16px; right: 16px; border: none; background: transparent; color: #c0392b; font-size: 1.1rem; cursor: pointer;">🗑</button>
        <h3>${message.name || 'Anonymous'}</h3>
        <p><strong>Email:</strong> ${message.email || 'Not provided'}</p>
        <p><strong>Message:</strong> ${message.message || ''}</p>
        <p><strong>Received:</strong> ${timestamp}</p>
      </div>
    `;
  }).join('');
}

function saveContactDetailsLocally(details) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(details));
  } catch (error) {
    console.warn('Unable to save contact details locally:', error);
  }
}

function getContactValuesFromForm(form) {
  return {
    email: form.email.value.trim(),
    phone: form.phone.value.trim(),
    campusOffice: form.campusOffice.value.trim(),
    officeHours: form.officeHours.value.trim()
  };
}

function renderContactDetails(details) {
  const values = {
    ...defaultContactDetails,
    ...details
  };

  const emailNode = document.getElementById('contact-email');
  if (emailNode) emailNode.textContent = values.email;

  const phoneNode = document.getElementById('contact-phone');
  if (phoneNode) phoneNode.textContent = values.phone;

  const campusNode = document.getElementById('contact-campus');
  if (campusNode) campusNode.textContent = values.campusOffice;

  const hoursNode = document.getElementById('contact-hours');
  if (hoursNode) hoursNode.textContent = values.officeHours;

  const adminEmailInput = document.getElementById('contact-email-input');
  if (adminEmailInput) adminEmailInput.value = values.email;

  const adminPhoneInput = document.getElementById('contact-phone-input');
  if (adminPhoneInput) adminPhoneInput.value = values.phone;

  const adminCampusInput = document.getElementById('contact-campus-input');
  if (adminCampusInput) adminCampusInput.value = values.campusOffice;

  const adminHoursInput = document.getElementById('contact-hours-input');
  if (adminHoursInput) adminHoursInput.value = values.officeHours;
}

function loadContactDetails() {
  return new Promise((resolve) => {
    const storedDetails = getStoredContactDetails();
    if (storedDetails) {
      renderContactDetails(storedDetails);
      resolve(storedDetails);
      return;
    }

    renderContactDetails(defaultContactDetails);
    resolve(defaultContactDetails);
  });
}

async function saveContactDetails(event) {
  if (event) {
    event.preventDefault();
  }

  const form = document.getElementById('contact-details-form');
  if (!form) return;

  const details = getContactValuesFromForm(form);
  const statusNode = document.getElementById('contact-status');

  if (!details.email || !details.phone || !details.campusOffice || !details.officeHours) {
    if (statusNode) {
      statusNode.textContent = 'Please fill in all contact fields.';
      statusNode.className = 'form-message error';
    }
    return;
  }

  saveContactDetailsLocally(details);
  renderContactDetails(details);
  if (statusNode) {
    statusNode.textContent = 'Contact details saved locally.';
    statusNode.className = 'form-message success';
  }
}


// Local-only message queue and sync (for environments without Firebase)
const LOCAL_MESSAGES_KEY = 'localContactMessages';
const BROADCAST_CHANNEL = 'dts-contact-channel';

function queueLocalMessage(messageData) {
  try {
    const stored = localStorage.getItem(LOCAL_MESSAGES_KEY);
    const arr = stored ? JSON.parse(stored) : [];
    const item = { id: `local-${Date.now()}`, ...messageData };
    arr.unshift(item);
    localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(arr));
    return item;
  } catch (error) {
    console.warn('Failed to queue local message:', error);
    return null;
  }
}

function loadLocalMessages() {
  try {
    const stored = localStorage.getItem(LOCAL_MESSAGES_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.warn('Unable to read local messages:', error);
    return [];
  }
}

function broadcastLocalMessage(message) {
  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL);
      bc.postMessage(message);
      bc.close();
    } else {
      // Fallback: write to localStorage to trigger storage events
      const key = `__${BROADCAST_CHANNEL}`;
      localStorage.setItem(key, JSON.stringify({ ...message, _ts: Date.now() }));
      // remove quickly to avoid accumulation
      setTimeout(() => localStorage.removeItem(key), 500);
    }
  } catch (error) {
    console.warn('Failed to broadcast local message:', error);
  }
}

function deleteMessage(messageId) {
  try {
    const messages = loadLocalMessages();
    const filtered = messages.filter((message) => message.id !== messageId);
    localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(filtered));
    broadcastLocalMessage({ action: 'delete', messageId });
    renderMessageInbox(filtered);
  } catch (error) {
    console.warn('Failed to delete message:', error);
  }
}

function clearAllMessages() {
  try {
    localStorage.removeItem(LOCAL_MESSAGES_KEY);
    broadcastLocalMessage({ action: 'clear' });
    renderMessageInbox([]);
  } catch (error) {
    console.warn('Failed to clear all messages:', error);
  }
}

// Public API used by the contact form when Firebase is not desired
export function postLocalContactMessage(messageData) {
  const item = queueLocalMessage({ ...messageData, createdAt: new Date().toISOString() });
  if (item) broadcastLocalMessage(item);
  return item;
}

// Try to send queued local messages to Firestore. Keeps admin inbox synced after deploy.
// No remote sync: messages remain local-only in `localContactMessages`.

function initializeMessageInbox() {
  const inbox = document.getElementById('contact-message-inbox');
  if (!inbox) return;

  // Render only local messages
  renderMessageInbox(loadLocalMessages());

  // Listen for cross-tab local message broadcasts
  if ('BroadcastChannel' in window) {
    try {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL);
      bc.onmessage = (ev) => {
        const msg = ev.data;
        if (msg && msg.action === 'clear') {
          renderMessageInbox([]);
          return;
        }
        if (msg && msg.action === 'delete') {
          const existing = loadLocalMessages().filter((m) => m.id !== msg.messageId);
          localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(existing));
          renderMessageInbox(existing);
          return;
        }

        const existing = loadLocalMessages();
        if (!existing.find((m) => m.id === msg.id)) {
          existing.unshift(msg);
          localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(existing));
        }
        renderMessageInbox(existing);
      };
    } catch (error) {
      console.warn('BroadcastChannel unavailable:', error);
    }
  }

  // Fallback: listen for storage events (other tabs writing to localStorage)
  window.addEventListener('storage', (ev) => {
    if (ev.key === LOCAL_MESSAGES_KEY) {
      renderMessageInbox(loadLocalMessages());
    }
    if (ev.key && ev.key.startsWith(`__${BROADCAST_CHANNEL}`)) {
      const payload = JSON.parse(ev.newValue || '{}');
      if (payload.action === 'clear') {
        renderMessageInbox([]);
        return;
      }
      if (payload.action === 'delete') {
        const existing = loadLocalMessages().filter((m) => m.id !== payload.messageId);
        localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(existing));
        renderMessageInbox(existing);
        return;
      }
      renderMessageInbox(loadLocalMessages());
    }
  });

  if (inbox) {
    inbox.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-message-id]');
      if (button) {
        const messageId = button.dataset.messageId;
        deleteMessage(messageId);
      }
    });
  }

  const clearButton = document.getElementById('clear-messages-btn');
  if (clearButton) {
    clearButton.addEventListener('click', () => {
      if (confirm('Clear all messages? This cannot be undone.')) {
        clearAllMessages();
      }
    });
  }
}

export function initializeContactEditor() {
  const form = document.getElementById('contact-details-form');
  if (form) {
    form.addEventListener('submit', saveContactDetails);
  }

  loadContactDetails().catch((error) => {
    console.warn('Unable to initialize contact details:', error);
  });

  initializeMessageInbox();
}

window.addEventListener('DOMContentLoaded', initializeContactEditor);

