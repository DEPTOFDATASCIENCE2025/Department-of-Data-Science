import { postLocalContactMessage } from './contact.js';

async function handleContactSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const submitButton = form.querySelector('button[type="submit"]');

  const fullName = form.querySelector('input[type="text"]').value.trim();
  const senderEmail = form.querySelector('input[type="email"]').value.trim();
  const message = form.querySelector('textarea').value.trim();

  if (!fullName || !senderEmail || !message) {
    alert('Please fill in your name, email, and message.');
    return;
  }

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'Sending...';
  }
  const messageData = {
    name: fullName,
    email: senderEmail,
    message,
    createdAt: new Date().toISOString()
  };

  // Post locally and broadcast to any open admin page
  const posted = postLocalContactMessage(messageData);
  if (posted) {
    if (submitButton) submitButton.textContent = 'Message Sent';
    form.reset();
    setTimeout(() => {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Send Message';
      }
    }, 1500);
  } else {
    alert('Unable to save your message locally. Please try again.');
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Send Message';
    }
  }
}

function initializeContactForm() {
  const form = document.querySelector('.contact-grid form');
  if (form) {
    form.addEventListener('submit', handleContactSubmit);
  }
}

document.addEventListener('DOMContentLoaded', initializeContactForm);
