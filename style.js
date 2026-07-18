const form = document.getElementById('registrationForm');
const formMessage = document.getElementById('formMessage');

form.addEventListener('submit', event => {
  event.preventDefault();
  formMessage.textContent = '';
  formMessage.className = 'form-message';

  const password = form.password.value.trim();
  const confirmPassword = form.confirmPassword.value.trim();
  const phone = form.phone.value.trim();

  if (password !== confirmPassword) {
    formMessage.textContent = 'Passwords do not match. Please check and try again.';
    formMessage.classList.add('error');
    form.confirmPassword.focus();
    return;
  }

  if (phone.length < 7 || !/^[-+\s0-9]+$/.test(phone)) {
    formMessage.textContent = 'Please enter a valid phone number.';
    formMessage.classList.add('error');
    form.phone.focus();
    return;
  }

  formMessage.textContent = 'Registration submitted successfully. Redirecting to login...';
  formMessage.classList.add('success');

  setTimeout(() => {
    window.location.href = '../login.html';
  }, 1500);
});
