(() => {
  const toggle = document.querySelector('#menuToggle');
  const menu = document.querySelector('#siteMenu');
  const close = document.querySelector('#menuClose');
  let returnFocus = null;
  let closeTimer = null;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduceMotion = motion.matches;

  // Ease vertical wheel/trackpad input on the real document scroll position.
  // Touch keeps the platform's momentum, pinch zoom and pull-to-refresh.
  const root = document.scrollingElement;
  const nativeWheel = '.menu-overlay, dialog, model-viewer, video, audio, input, textarea, select, [contenteditable], .bloom-stage';
  let wheelFrame = 0;
  let position, lead, destination, lastTime;

  function stopWheel() {
    cancelAnimationFrame(wheelFrame);
    wheelFrame = 0;
  }

  function glide(time) {
    wheelFrame = 0;
    // Yield to the scrollbar, browser history or a link that moved the page.
    if (document.body.style.overflow === 'hidden' || Math.abs(scrollY - position) > 1) return;
    const dt = lastTime === null ? 16 : Math.max(0, Math.min(80, time - lastTime));
    lastTime = time;
    // Two short smoothing stages round off both ends without overshooting.
    lead += (destination - lead) * (1 - Math.exp(-dt / 52));
    position += (lead - position) * (1 - Math.exp(-dt / 82));
    if (Math.abs(destination - position) < .75) position = destination;
    window.scrollTo({ top: position, behavior: 'instant' });
    if (position !== destination) wheelFrame = requestAnimationFrame(glide);
  }

  function onWheel(event) {
    const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? innerHeight : 1;
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        document.body.style.overflow === 'hidden' || event.target.closest?.(nativeWheel)) {
      stopWheel();
      return;
    }
    const delta = event.deltaY * unit;
    const end = Math.max(0, root.scrollHeight - root.clientHeight);
    if (!wheelFrame || Math.abs(scrollY - position) > 1 || delta * (destination - position) < 0) {
      // A reversal should respond immediately, even mid-glide.
      position = lead = destination = scrollY;
      lastTime = null;
    }
    destination = Math.max(0, Math.min(end, destination + delta));
    if (destination === position && !wheelFrame) return;
    event.preventDefault();
    if (!wheelFrame) wheelFrame = requestAnimationFrame(glide);
  }

  function syncWheel() {
    stopWheel();
    if (motion.matches) window.removeEventListener('wheel', onWheel);
    else window.addEventListener('wheel', onWheel, { passive: false });
  }
  if (root) {
    syncWheel();
    motion.addEventListener?.('change', syncWheel);
    for (const name of ['pointerdown', 'touchstart', 'keydown', 'hashchange', 'pagehide', 'blur']) {
      window.addEventListener(name, stopWheel, { passive: true, capture: true });
    }
  }

  if (toggle && menu && close) {
    const openMenu = () => {
      returnFocus = document.activeElement;
      menu.hidden = false;
      menu.setAttribute('aria-hidden', 'false');
      toggle.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => menu.classList.add('is-open'));
      const firstLink = menu.querySelector('a');
      if (firstLink) firstLink.focus();
    };
    const closeMenu = () => {
      menu.classList.remove('is-open');
      menu.setAttribute('aria-hidden', 'true');
      toggle.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(() => { menu.hidden = true; }, reduceMotion ? 0 : 320);
      if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
    };
    toggle.addEventListener('click', () => menu.hidden ? openMenu() : closeMenu());
    close.addEventListener('click', closeMenu);
    menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) closeMenu();
      if (event.key === 'Tab' && !menu.hidden) {
        const focusable = [...menu.querySelectorAll('a,button')].filter(el => !el.disabled);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
  }

  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach(item => observer.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add('is-visible'));
  }

  const transitionStorageKey = 'portfolio:page-transition:v1';

  function pageKey(pathname, hash = '') {
    const file = pathname.split('/').pop() || 'index.html';
    const key = file.replace('.html', '');
    if (key === 'index' && hash === '#emotion-in-bloom') return 'emotion-in-bloom';
    return key === 'index' ? 'home' : key;
  }

  function transitionKind(from, to, hash = '') {
    if (to === 'home' && hash === '#emotion-in-bloom') return 'bloom';
    if (to === 'portfolio') return 'portfolio';
    if (from === 'portfolio' && to === 'home') return 'home';
    if (from === 'home' && to === 'about') return 'about';
    if (from === 'about' && to === 'home') return 'home';
    if (to === 'emotion-in-bloom') return 'bloom';
    if (from === 'emotion-in-bloom' && to === 'about') return 'about';
    if (to === 'contact') return 'contact';
    if (from === 'emotion-in-bloom' && to === 'portfolio') return 'garden';
    return 'default';
  }

  const currentPage = pageKey(window.location.pathname, window.location.hash);
  try {
    const pending = sessionStorage.getItem(transitionStorageKey);
    if (pending) {
      sessionStorage.removeItem(transitionStorageKey);
      const transition = JSON.parse(pending);
      const isFresh = Date.now() - transition.time < 10000;
      if (isFresh && transition.to === currentPage && !reduceMotion) {
        document.body.dataset.transitionFrom = transition.from;
        document.body.dataset.transitionTo = transition.to;
        document.body.dataset.transitionKind = transition.kind || 'default';
        document.body.classList.add('page-entering');
        const incoming = document.querySelector('.page-transition');
        if (incoming) incoming.dataset.transitionKind = transition.kind || 'default';
        window.requestAnimationFrame(() => {
          if (incoming) incoming.classList.add('is-entering');
        });
        window.setTimeout(() => {
          document.body.classList.remove('page-entering');
          delete document.body.dataset.transitionFrom;
          delete document.body.dataset.transitionTo;
          delete document.body.dataset.transitionKind;
          if (incoming) {
            incoming.classList.remove('is-entering');
            delete incoming.dataset.transitionKind;
          }
        }, 820);
      }
    }
  } catch (error) {
    console.warn('Page transition state could not be restored.', error);
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.endsWith('.html') || url.pathname === window.location.pathname) return;

    const from = currentPage;
    const to = pageKey(url.pathname, url.hash);
    const kind = transitionKind(from, to, url.hash);
    try {
      sessionStorage.setItem(transitionStorageKey, JSON.stringify({
        from,
        to,
        kind,
        time: Date.now()
      }));
    } catch (error) {
      // Navigation still works when session storage is unavailable.
    }

    event.preventDefault();
    const overlay = document.querySelector('.page-transition');
    if (!overlay || reduceMotion) {
      window.location.href = url.href;
      return;
    }
    overlay.dataset.transitionKind = kind;
    overlay.classList.add('is-active');
    window.setTimeout(() => { window.location.href = url.href; }, 500);
  });

  // Custom flower cursor for mouse and trackpad users.
  if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const flowerCursor = document.createElement('span');
    flowerCursor.className = 'flower-cursor';
    flowerCursor.setAttribute('aria-hidden', 'true');
    document.body.appendChild(flowerCursor);
    let cursorX = 0, cursorY = 0;
    document.addEventListener('pointermove', event => {
      cursorX = event.clientX;
      cursorY = event.clientY;
      flowerCursor.style.left = cursorX + 'px';
      flowerCursor.style.top = cursorY + 'px';
      flowerCursor.classList.add('is-visible');
    }, { passive: true });
    document.addEventListener('pointerdown', () => {
      flowerCursor.classList.remove('is-clicking');
      void flowerCursor.offsetWidth;
      flowerCursor.classList.add('is-clicking');
    });
    flowerCursor.addEventListener('animationend', () => flowerCursor.classList.remove('is-clicking'));
    document.addEventListener('pointerleave', () => flowerCursor.classList.remove('is-visible'));
    document.addEventListener('pointerenter', () => flowerCursor.classList.add('is-visible'));
  }

})();
