(() => {
  const dialog = document.querySelector('#lightbox');
  if (!dialog) return;
  const image = dialog.querySelector('#lightboxImage');
  const title = dialog.querySelector('#lightboxTitle');
  const message = dialog.querySelector('#lightboxMessage');
  const count = dialog.querySelector('#lightboxCount');
  const prev = dialog.querySelector('#lightboxPrev');
  const next = dialog.querySelector('#lightboxNext');
  const close = dialog.querySelector('#lightboxClose');
  const cursor = document.querySelector('.flower-cursor');
  const buttons = [...document.querySelectorAll('[data-gallery-src]')];
  let active = 0;
  let lastFocus = null;

  function show(index) {
    active = (index + buttons.length) % buttons.length;
    const button = buttons[active];
    const src = button.dataset.gallerySrc;
    const alt = button.querySelector('img').alt;
    title.textContent = button.dataset.galleryTitle || 'Portfolio image';
    count.textContent = `${active + 1} / ${buttons.length}`;
    image.hidden = true;
    message.hidden = false;
    message.textContent = 'Loading image…';
    image.onload = () => { image.hidden = false; message.hidden = true; };
    image.onerror = () => {
      image.hidden = true;
      message.hidden = false;
      message.textContent = 'Could not load this image. Try another frame or reopen the gallery.';
    };
    image.alt = alt;
    image.src = src;
    prev.disabled = buttons.length < 2;
    next.disabled = buttons.length < 2;
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    lastFocus = button;
    if (!dialog.open) {
      dialog.showModal();
      // A modal sits above every page layer, including the fixed flower cursor.
      if (cursor) dialog.appendChild(cursor);
    }
    show(index);
    close.focus();
  }));
  prev.addEventListener('click', () => show(active - 1));
  next.addEventListener('click', () => show(active + 1));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (cursor) document.body.appendChild(cursor);
    image.onerror = image.onload = null;
    image.removeAttribute('src');
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(active - 1);
    if (event.key === 'ArrowRight') show(active + 1);
  });
  // Only a horizontal single-finger gesture changes frames. Keep pinch zoom available.
  const stage = dialog.querySelector('.lightbox-stage');
  let origin;
  stage.addEventListener('touchstart', event => {
    origin = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  stage.addEventListener('touchcancel', () => { origin = null; });
  stage.addEventListener('touchend', event => {
    if (!origin) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - origin.clientX;
    const dy = touch.clientY - origin.clientY;
    origin = null;
    if (window.visualViewport?.scale > 1) return;
    if (Math.abs(dx) > Math.max(50, 1.6 * Math.abs(dy))) show(active + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
