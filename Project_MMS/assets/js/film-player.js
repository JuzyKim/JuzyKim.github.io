(() => {
  const films = [...document.querySelectorAll('.work video')];
  const dialog = document.querySelector('#cinema');
  if (!films.length || !dialog?.showModal || !window.IntersectionObserver) return;

  const video = dialog.querySelector('video');
  const toggle = dialog.querySelector('.cinema-toggle');
  const seek = dialog.querySelector('input');
  const elapsed = dialog.querySelector('.elapsed');
  const duration = dialog.querySelector('.duration');
  const error = dialog.querySelector('.cinema-error');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const cover = document.querySelector('#filmCover').content.firstElementChild.cloneNode(true);
  let trigger, closing = false, visible = false;
  let waitTimer;

  // The silent loop is separate from the actual film and its soundtrack.
  const loop = document.createElement('video');
  loop.loop = loop.muted = loop.playsInline = true;
  loop.setAttribute('aria-hidden', 'true');
  loop.preload = 'none';
  loop.hidden = true;
  loop.addEventListener('playing', () => { loop.hidden = false; });
  loop.addEventListener('error', () => { loop.hidden = true; });
  function previewMotion() {
    if (reduced.matches || navigator.connection?.saveData || document.hidden || !visible || dialog.open) {
      loop.pause();
      if (reduced.matches) loop.hidden = true;
      return;
    }
    if (!loop.src) loop.src = films[0].dataset.preview || films[0].src;
    loop.play().catch(() => { if (loop.paused) loop.hidden = true; });
  }

  function time(seconds) {
    const n = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
    return [Math.floor(n / 60), n % 60].map(i => String(i).padStart(2, '0')).join(':');
  }

  function progress() {
    const length = video.duration;
    seek.disabled = !(length > 0 && Number.isFinite(length));
    const fraction = seek.disabled ? 0 : video.currentTime / length;
    seek.value = Math.round(fraction * seek.max);
    seek.style.setProperty('--played', fraction * 100 + '%');
    if (!seek.disabled) duration.textContent = time(Math.round(length));
    elapsed.textContent = video.ended ? duration.textContent : time(video.currentTime);
    seek.setAttribute('aria-valuetext', elapsed.textContent + ' of ' + duration.textContent);
  }

  function buffering(on) {
    clearTimeout(waitTimer);
    if (on) {
      waitTimer = setTimeout(() => {
        if (!video.paused && !closing && dialog.open) dialog.classList.add('waiting');
      }, 180);
    } else dialog.classList.remove('waiting');
  }

  function sync() {
    const playing = !video.paused && !video.ended;
    toggle.classList.toggle('playing', playing);
    toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    if (!playing) buffering(false);
    progress();
  }

  function reportError() {
    if (!dialog.open || closing) return;
    buffering(false);
    error.hidden = false;
    toggle.hidden = true;
    dialog.querySelector('.cinema-close').focus({ preventScroll: true });
  }

  function play() {
    video.play().catch(reason => {
      if (reason.name === 'NotSupportedError') reportError();
      else sync();
    });
  }

  // Use the CSS animation's actual end time, including reduced motion.
  function afterWipe(callback) {
    const wipe = dialog.getAnimations().find(a => a.animationName?.startsWith('cinema-'));
    if (!wipe) { callback(); return; }
    wipe.finished.then(callback, callback); // A change to reduced motion cancels the wipe.
  }

  function openFilm(film, button, title, length) {
    if (dialog.open) return;
    trigger = button;
    dialog.setAttribute('aria-label', title);
    error.hidden = true;
    toggle.hidden = false;
    error.querySelector('a').href = film.src;
    video.poster = film.poster;
    video.src = film.src;
    duration.textContent = length;
    document.documentElement.classList.add('film-open');
    dialog.showModal();
    previewMotion();
    sync();
    buffering(true);
    // Request playback within the tap. Hold the opening frame for short films
    // if they load before the dark curtain has finished covering the page.
    play();
    afterWipe(() => {
      if (closing || !dialog.open) return;
      dialog.classList.add('shown');
      if (video.paused && !video.error) play();
    });
  }

  function closeFilm() {
    if (closing || !dialog.open) return;
    closing = true;
    video.pause();
    buffering(false);
    dialog.classList.remove('shown');
    dialog.classList.add('closing');
    afterWipe(() => {
      dialog.close();
      dialog.classList.remove('closing');
      document.documentElement.classList.remove('film-open');
      video.removeAttribute('src');
      video.load();
      closing = false;
      trigger.focus({ preventScroll: true });
      previewMotion();
    });
  }

  function flip() {
    if (closing || !dialog.classList.contains('shown') || video.error) return;
    if (video.paused) play();
    else video.pause();
  }

  video.addEventListener('playing', () => {
    buffering(false);
    if (!dialog.classList.contains('shown') && !closing) {
      video.pause();
      video.currentTime = 0;
    }
  });
  video.addEventListener('waiting', () => buffering(true));
  video.addEventListener('error', reportError);
  for (const event of ['play', 'pause', 'ended', 'loadedmetadata', 'timeupdate', 'seeked']) {
    video.addEventListener(event, sync);
  }
  toggle.addEventListener('click', flip);
  video.addEventListener('click', flip);
  dialog.querySelector('.cinema-close').addEventListener('click', closeFilm);
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeFilm(); });
  seek.addEventListener('input', () => {
    if (!seek.disabled) video.currentTime = video.duration * seek.value / seek.max;
    progress();
  });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === ' ' && !event.target.matches('button, a')) {
      event.preventDefault();
      if (!event.repeat) flip();
    } else if (['ArrowLeft', 'ArrowRight'].includes(event.key) && !seek.disabled) {
      event.preventDefault();
      const jump = Math.min(5, video.duration / 10);
      video.currentTime += event.key === 'ArrowLeft' ? -jump : jump;
    }
  });

  // The triangle starts in the centre, follows a mouse, and rests again on exit.
  function follow(button) {
    let frame;
    const triangle = button.querySelector('.film-triangle');
    function reset() {
      cancelAnimationFrame(frame);
      button.classList.remove('tracking');
      triangle.style.removeProperty('--dx');
      triangle.style.removeProperty('--dy');
    }
    button.addEventListener('pointermove', e => {
      if (reduced.matches || !fine.matches || e.pointerType !== 'mouse' || dialog.open) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = button.getBoundingClientRect();
        const edge = triangle.offsetHeight * .65;
        const x = Math.max(edge, Math.min(rect.width - edge, e.clientX - rect.left));
        const y = Math.max(edge, Math.min(rect.height - edge, e.clientY - rect.top));
        button.classList.add('tracking');
        triangle.style.setProperty('--dx', x - rect.width / 2 + 'px');
        triangle.style.setProperty('--dy', y - rect.height / 2 + 'px');
      });
    });
    button.addEventListener('pointerleave', reset);
    button.addEventListener('click', reset);
    button.addEventListener('pointercancel', reset);
  }

  films.forEach((film, i) => {
    const work = film.closest('.work');
    const title = work.querySelector('h2,h3').textContent.trim();
    const length = work.querySelector('.film-label').textContent.split('/')[1].trim();
    const button = document.querySelector('#filmPreview').content.firstElementChild.cloneNode(true);
    button.setAttribute('aria-label', 'Play ' + title);
    const image = button.querySelector('img');
    image.width = film.width;
    image.height = film.height;
    image.loading = i ? 'lazy' : 'eager';
    image.src = film.poster;
    if (work.id === 'crow') {
      const preview = document.createElement('video');
      preview.muted = true;
      preview.playsInline = true;
      preview.preload = 'auto';
      preview.addEventListener('loadedmetadata', () => { preview.currentTime = Math.min(1, preview.duration / 2); }, { once: true });
      preview.addEventListener('seeked', () => {
        const canvas = document.createElement('canvas');
        canvas.width = preview.videoWidth; canvas.height = preview.videoHeight;
        canvas.getContext('2d').drawImage(preview, 0, 0);
        image.src = film.poster = canvas.toDataURL('image/jpeg', .85);
        image.width = canvas.width; image.height = canvas.height;
        preview.removeAttribute('src'); preview.load();
      }, { once: true });
      preview.src = film.src;
    }
    if (!i) {
      const name = document.createElement('span');
      name.className = 'film-name d';
      name.textContent = title;
      image.after(loop, name);
      cover.id = work.id;
      work.removeAttribute('id');
      cover.prepend(button);
      document.querySelector('#main').prepend(cover);
      film.remove();
    } else film.replaceWith(button);
    follow(button);
    button.addEventListener('click', () => openFilm(film, button, title, length));
  });

  document.body.classList.add('has-films', 'on-cover');
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    document.body.classList.toggle('on-cover', entry.intersectionRatio > .2);
    previewMotion();
  }, { threshold: [0, .2] }).observe(cover);
  reduced.addEventListener('change', previewMotion);
  document.addEventListener('visibilitychange', previewMotion);
})();
