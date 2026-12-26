'use strict';
// UI-only enhancements. All ordering and authentication remain in their own controllers.
(() => {
  const $ = selector => document.querySelector(selector);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const header = $('.site-header');
  const menu = $('.menu-toggle');
  const nav = $('#navigation');
  const topButton = $('#back-to-top');
  const closeMenu = (restoreFocus = false) => {
    if (!menu || !nav) return;
    const wasOpen = menu.getAttribute('aria-expanded') === 'true';
    menu.setAttribute('aria-expanded', 'false');
    nav.classList.remove('open');
    if (restoreFocus && wasOpen) menu.focus();
  };
  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    nav?.classList.toggle('open', open);
  });
  nav?.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('click', event => {
    if (!header?.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu(true);
  });
  matchMedia('(min-width: 851px)').addEventListener('change', () => closeMenu());
  // A single passive scroll listener, coalesced to one update per animation frame.
  let scrollPending = false;
  function paintScroll() {
    header?.classList.toggle('is-scrolled', scrollY > 32);
    if (topButton) topButton.hidden = scrollY < 650;
    scrollPending = false;
  }
  window.addEventListener('scroll', () => {
    if (!scrollPending) { scrollPending = true; requestAnimationFrame(paintScroll); }
  }, { passive: true });
  paintScroll();
  topButton?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' });
    $('.brand')?.focus({ preventScroll: true });
  });

  // Gallery browsing respects the selected filter and supports keyboard navigation.
  const photos = [...document.querySelectorAll('.gallery-item')];
  const lightbox = $('#lightbox');
  let visiblePhotos = [...photos];
  let photoIndex = 0;
  let opener = null;
  function showPhoto(index) {
    if (!visiblePhotos.length) return;
    photoIndex = (index + visiblePhotos.length) % visiblePhotos.length;
    const card = visiblePhotos[photoIndex];
    const image = card.querySelector('img');
    const large = $('#lightbox-image');
    large.src = image.currentSrc || image.src;
    large.alt = image.alt;
    $('#lightbox-title').textContent = card.dataset.title;
    $('#photo-count').textContent = `${photoIndex + 1} / ${visiblePhotos.length}`;
    const customLink = lightbox.querySelector('a[href^="order.html"]');
    const colour = { Pink: 'Pastel pink', Blue: 'Blue', Red: 'Red' }[card.dataset.colour];
    if (customLink && colour) customLink.href = `order.html?colour=${encodeURIComponent(colour)}`;
  }
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-filter]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      photos.forEach(card => { card.hidden = button.dataset.filter !== 'All' && card.dataset.colour !== button.dataset.filter; });
      visiblePhotos = photos.filter(card => !card.hidden);
      $('#gallery-count').textContent = `${visiblePhotos.length} ${visiblePhotos.length === 1 ? 'design' : 'designs'} · ${button.dataset.filter === 'All' ? 'all colours' : button.dataset.filter.toLowerCase()}`;
    });
  });
  photos.forEach(card => card.addEventListener('click', () => {
    opener = card;
    showPhoto(visiblePhotos.indexOf(card));
    lightbox.showModal();
  }));
  $('#photo-prev')?.addEventListener('click', () => showPhoto(photoIndex - 1));
  $('#photo-next')?.addEventListener('click', () => showPhoto(photoIndex + 1));
  lightbox?.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(photoIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  lightbox?.addEventListener('close', () => opener?.focus({ preventScroll: true }));

  // Section links keep every form field available; no wizard step can hide validation errors.
  const sections = [...document.querySelectorAll('.order-step')];
  const links = [...document.querySelectorAll('[data-order-step]')];
  function selectStep(id) {
    links.forEach(link => {
      if (link.getAttribute('href') === '#' + id) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
  }
  if (sections.length && 'IntersectionObserver' in window) {
    selectStep(sections[0].id);
    const observer = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting).forEach(entry => selectStep(entry.target.id));
    }, { rootMargin: '-15% 0px -55% 0px', threshold: 0 });
    sections.forEach(section => observer.observe(section));
    links.forEach(link => link.addEventListener('click', () => selectStep(link.hash.slice(1))));
  }
  if ($('#estimate-total') && $('#mobile-price')) {
    const updatePrice = () => { $('#mobile-price').textContent = $('#estimate-total').textContent; };
    new MutationObserver(updatePrice).observe($('#estimate-total'), { childList: true, characterData: true, subtree: true });
    updatePrice();
  }
  const showPassword = $('.password-toggle');
  showPassword?.addEventListener('click', () => {
    const input = $('#login-form input[name="password"]');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    showPassword.textContent = show ? 'Hide password' : 'Show password';
    showPassword.setAttribute('aria-pressed', String(show));
  });
  $('#login-form')?.addEventListener('submit', () => {
    const input = $('#login-form input[name="password"]');
    if (input) input.type = 'password';
    if (showPassword) { showPassword.textContent = 'Show password'; showPassword.setAttribute('aria-pressed', 'false'); }
  });
  document.querySelectorAll('[data-calendar-view]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-calendar-view]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    $('.calendar-scroll').hidden = button.dataset.calendarView === 'list';
  }));
})();
