document.addEventListener('DOMContentLoaded', () => {
  const toggler = document.querySelector('.navbar-toggler');
  const offcanvas = document.querySelector('.offcanvas');

  if (!toggler || !offcanvas) {
    return;
  }

  const closeBtn = offcanvas.querySelector('.btn-close');
  let backdrop = document.querySelector('.offcanvas-backdrop');

  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.className = 'offcanvas-backdrop';
    document.body.appendChild(backdrop);
  }

  const openMenu = () => {
    offcanvas.classList.add('show');
    backdrop.classList.add('show');
    document.body.classList.add('offcanvas-open');
  };

  const closeMenu = () => {
    offcanvas.classList.remove('show');
    backdrop.classList.remove('show');
    document.body.classList.remove('offcanvas-open');
  };

  toggler.addEventListener('click', (event) => {
    event.preventDefault();
    if (offcanvas.classList.contains('show')) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  closeBtn?.addEventListener('click', (event) => {
    event.preventDefault();
    closeMenu();
  });

  backdrop.addEventListener('click', closeMenu);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeMenu();
    }
  });
});
