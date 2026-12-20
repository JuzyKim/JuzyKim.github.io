(() => {
  const toggle = document.querySelector('#menuToggle');
  const menu = document.querySelector('#siteMenu');
  const close = document.querySelector('#menuClose');
  let returnFocus = null;
  let closeTimer = null;
  // Let the browser handle both axes of precision trackpad gestures, including inertia.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    // Keep the Home cursor on its own layer. Moving it should not trigger
    // layout when the scene reads its bounds for the next pointer event.
    const translateCursor = currentPage === 'home' && 'translate' in flowerCursor.style;
    if (translateCursor) {
      flowerCursor.style.left = flowerCursor.style.top = '0';
      flowerCursor.style.willChange = 'translate, transform';
      flowerCursor.style.translate = '-40px -40px';
    }
    document.addEventListener('pointermove', event => {
      if (translateCursor) {
        flowerCursor.style.translate = event.clientX + 'px ' + event.clientY + 'px';
      } else {
        flowerCursor.style.left = event.clientX + 'px';
        flowerCursor.style.top = event.clientY + 'px';
      }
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
