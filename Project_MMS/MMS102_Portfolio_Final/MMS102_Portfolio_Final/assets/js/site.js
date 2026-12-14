(() => {
  const toggle = document.querySelector('#menuToggle');
  const menu = document.querySelector('#siteMenu');
  const close = document.querySelector('#menuClose');
  let returnFocus = null;
  let closeTimer = null;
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

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.endsWith('.html') || url.pathname === window.location.pathname) return;
    event.preventDefault();
    const overlay = document.querySelector('.page-transition');
    if (!overlay || reduceMotion) { window.location.href = url.href; return; }
    overlay.classList.add('is-active');
    window.setTimeout(() => { window.location.href = url.href; }, 250);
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