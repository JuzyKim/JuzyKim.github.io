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
    const alt = button.dataset.galleryAlt || button.dataset.galleryTitle || 'Portfolio image';
    title.textContent = button.dataset.galleryTitle || 'Portfolio image';
    count.textContent = `${active + 1} / ${buttons.length}`;
    image.hidden = true;
    message.hidden = false;
    message.textContent = `Loading ${src}…`;
    image.onload = () => { image.hidden = false; message.hidden = true; };
    image.onerror = () => { image.hidden = true; message.hidden = false; message.textContent = `Add your image file here: ${src}. Once the file is in the folder, it will open in this full-screen gallery.`; };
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
    image.removeAttribute('src');
    if (lastFocus) lastFocus.focus();
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(active - 1);
    if (event.key === 'ArrowRight') show(active + 1);
  });
  document.querySelectorAll('.media-preview img').forEach(img => {
    img.addEventListener('error', () => {
      const fallback = img.parentElement.querySelector('.media-placeholder');
      if (fallback) fallback.hidden = false;
      img.hidden = true;
    });
    img.addEventListener('load', () => {
      const fallback = img.parentElement.querySelector('.media-placeholder');
      if (fallback) fallback.hidden = true;
    });
  });
})();
