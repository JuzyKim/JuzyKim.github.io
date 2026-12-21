// The Cycles films are the default. Only load a model on request.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const panels = [...document.querySelectorAll('[data-studio]')];
let selected = null;
const visible = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const panel = entry.target;
    if (!entry.isIntersecting) panel.querySelector('video').pause();
    if (selected?.panel === panel) selected.view?.observe(entry.isIntersecting);
  }
});

function showFilm(panel) {
  if (selected?.panel === panel) {
    selected.view?.dispose();
    selected = null;
  }
  panel.querySelector('.product-mount').hidden = true;
  panel.querySelector('video').hidden = false;
  panel.querySelector('.play-loop').hidden = !panel.querySelector('video').paused;
  panel.querySelector('.model-keys').hidden = true;
  panel.querySelector('[data-mode="film"]').setAttribute('aria-pressed', 'true');
  panel.querySelector('[data-mode="model"]').setAttribute('aria-pressed', 'false');
  panel.querySelector('.product-status').textContent = 'Blender · Cycles / 24 fps';
}

async function explore(panel) {
  if (selected?.panel === panel) return;
  if (selected) showFilm(selected.panel);
  const state = selected = { panel };
  const film = panel.querySelector('video');
  film.pause();
  const message = panel.querySelector('.product-status');
  message.textContent = 'Loading the model…';
  panel.querySelector('.play-loop').hidden = true;
  try {
    const { inspect } = await import('./studio-model.js?v=studio-1');
    if (state !== selected) return;
    const view = await inspect(panel, () => selected === state);
    if (selected !== state) { view?.dispose(); return; }
    state.view = view;
    panel.querySelector('[data-mode="film"]').setAttribute('aria-pressed', 'false');
    panel.querySelector('[data-mode="model"]').setAttribute('aria-pressed', 'true');
    panel.querySelector('.model-keys').hidden = false;
    panel.querySelector('.play-loop').hidden = true;
    film.hidden = true;
    panel.querySelector('.product-mount').hidden = false;
    view.start(!reduced.matches);
    message.textContent = 'Drag to rotate · Scroll or pinch to zoom';
  } catch (error) {
    if (selected !== state) return;
    console.warn('3D view unavailable', error);
    showFilm(panel);
    message.textContent = '3D unavailable on this device. The film is still available.';
  }
}

for (const panel of panels) {
  const play = panel.querySelector('.play-loop');
  const video = panel.querySelector('video');
  const status = panel.querySelector('.product-status');
  video.controls = false;
  play.hidden = false;
  panel.querySelector('.model-tools').hidden = false;
  panel.querySelector('[data-mode="model"]').onclick = () => explore(panel);
  panel.querySelector('[data-mode="film"]').onclick = () => {
    showFilm(panel);
    video.play().catch(() => { video.controls = true; });
  };
  play.onclick = () => video.play().catch(() => { video.controls = true; });
  video.addEventListener('play', () => {
    for (const other of panels) if (other !== panel) other.querySelector('video').pause();
    if (selected) showFilm(selected.panel);
    play.hidden = true;
    video.controls = true;
  });
  video.addEventListener('pause', () => {
    if (!video.hidden && selected?.panel !== panel) {
      video.controls = false;
      play.hidden = false;
    }
  });
  video.addEventListener('error', () => {
    if (video.hidden) return;
    const link = document.createElement('a');
    link.href = video.src;
    link.textContent = 'Open the MP4 film ↗';
    status.replaceChildren(link);
  });
  visible.observe(panel);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) panels.forEach(panel => panel.querySelector('video').pause());
  selected?.view?.observe(!document.hidden && selected.panel.getBoundingClientRect().bottom > 0 &&
    selected.panel.getBoundingClientRect().top < innerHeight);
});

// Defer the heavier botanical study until it approaches the viewport.
const willow = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) {
    willow.disconnect();
    import('./viewer.js?v=willow-1');
  }
}, { rootMargin: '300px' });
willow.observe(document.querySelector('#willow'));

