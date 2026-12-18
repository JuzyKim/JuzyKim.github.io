// Under the Willow — optional music, independent from the garden's Sound FX.
(() => {
  const bar = document.querySelector('header.bar');
  if (!bar || bar.querySelector('.sound-switch')) return;

  const tools = document.createElement('div');
  tools.className = 'sound-tools';
  const note = bar.querySelector('.top-note');
  if (note) tools.append(note);
  const button = document.createElement('button');
  button.className = 'sound-switch';
  button.type = 'button';
  button.setAttribute('aria-label', 'Background music');
  button.innerHTML = '<span class="sound-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="sound-label"></span>';
  const label = button.querySelector('.sound-label');
  tools.append(button);
  bar.append(tools);
  bar.classList.add('has-sound');

  const hero = document.querySelector('.s-home .hero');
  const hint = hero?.querySelector('.hero-interaction-hint');
  const defaultHint = hint?.textContent;
  const key = 'zt:willow-music:v1';
  const track = new Audio();
  track.loop = true;
  track.preload = 'none';
  const url = new URL('../../audio/under-the-willow.mp3', document.currentScript.src);
  const level = 0.32;
  let choice = null;
  let offset = 0;
  let revision = 0;
  let frame;
  let retry = false;
  let context, gain;

  function restore() {
    try {
      const data = JSON.parse(sessionStorage.getItem(key));
      if (data && typeof data.enabled === 'boolean') {
        choice = data.enabled;
        offset = Number.isFinite(data.seconds) ? Math.max(0, data.seconds) : 0;
      }
    } catch { /* Private browsing can disable storage. */ }
  }

  function save() {
    if (choice === null) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({
        enabled: choice, seconds: track.readyState ? track.currentTime : offset
      }));
    } catch { /* Playback is still available on this page. */ }
  }

  function display(state) {
    const active = choice && !retry;
    button.dataset.state = state;
    button.setAttribute('aria-pressed', String(Boolean(active)));
    label.textContent = ({
      off: 'Sound off', on: 'Sound on', loading: 'Loading…',
      paused: 'Paused', retry: 'Retry sound', blocked: 'Resume'
    })[state];
    button.title = active ? 'Turn off background music' : 'Play Under the Willow';
    const prompt = choice === null || retry;
    hero?.toggleAttribute('data-sound-prompt', prompt);
    if (hint) {
      const touch = window.matchMedia('(pointer: coarse)').matches;
      hint.textContent = touch ? (prompt ? 'TAP FOR SOUND' : 'TOUCH TO EXPLORE')
        : (prompt ? 'MOVE / DRAG / CLICK FOR SOUND' : defaultHint);
    }
  }

  // Some mobile browsers only support hardware volume for media elements.
  // In that case route the music through a gain node for the same quiet level.
  function setUpVolume() {
    if (gain) return;
    track.volume = 0;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (track.volume !== 0 && AudioCtx) {
      context = new AudioCtx();
      gain = context.createGain();
      gain.gain.value = 0;
      context.createMediaElementSource(track).connect(gain).connect(context.destination);
    }
  }

  function fade(target, ms, done) {
    cancelAnimationFrame(frame);
    const start = performance.now();
    const initial = gain ? gain.gain.value : track.volume;
    const tick = () => {
      const t = ms ? Math.min(1, (performance.now() - start) / ms) : 1;
      const volume = initial + (target - initial) * t;
      if (gain) gain.gain.value = volume;
      else track.volume = volume;
      if (t < 1) frame = requestAnimationFrame(tick);
      else done?.();
    };
    tick();
  }

  const projects = [...document.querySelectorAll('audio, video')];
  function busy() {
    return document.hidden || projects.some(media => !media.paused && !media.ended && !media.error);
  }

  function quiet(immediate = false) {
    revision++;
    display(choice ? 'paused' : 'off');
    fade(0, immediate || track.paused ? 0 : 240, () => {
      track.pause();
      save();
    });
  }

  async function play() {
    if (!choice || busy()) return quiet(true);
    const id = ++revision;
    cancelAnimationFrame(frame);
    retry = false;
    display('loading');
    try {
      if (!track.src || track.error) {
        setUpVolume();
        track.src = url.href;
      }
      const resumed = context?.resume();
      await Promise.all([track.play(), resumed]);
      if (id !== revision) return;
      display('on');
      fade(level, 720);
      save();
    } catch (error) {
      if (id !== revision) return;
      track.pause();
      retry = true;
      display(error.name === 'NotAllowedError' ? 'blocked' : 'retry');
    }
  }

  track.addEventListener('loadedmetadata', () => {
    if (offset > 0 && Number.isFinite(track.duration)) {
      track.currentTime = offset % track.duration;
    }
  });

  function toggle() {
    choice = retry || !choice;
    retry = false;
    save();
    if (choice) play();
    else quiet();
  }
  button.addEventListener('click', toggle);

  // The first deliberate tap on the opening scene can also enable music.
  // Never undo a visitor's explicit mute, or treat a drag as consent.
  let start;
  hero?.addEventListener('pointerdown', e => {
    start = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
  });
  hero?.addEventListener('pointermove', e => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) >= 7) start = null;
  }, { passive: true });
  hero?.addEventListener('pointercancel', () => { start = null; });
  hero?.addEventListener('click', e => {
    if (!start || (choice !== null && !retry) || e.target.closest('button,a,input,select,textarea')) return;
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7) toggle();
    start = null;
  });

  // A new document can require a fresh gesture even after opt-in.
  document.addEventListener('click', event => {
    if (button.dataset.state !== 'blocked' || !choice || busy()) return;
    if (event.target.closest('a,button,audio,video,input,select,textarea')) return;
    play();
  });

  function sync() {
    if (!choice || retry) return;
    if (busy()) quiet(true);
    else if (track.paused) play();
  }
  for (const media of projects) {
    for (const event of ['play', 'pause', 'ended', 'error', 'emptied']) media.addEventListener(event, sync);
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { quiet(true); save(); });
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    restore();
    if (track.readyState && Number.isFinite(track.duration)) track.currentTime = offset % track.duration;
    retry = false;
    display('off');
    sync();
  });
  restore();
  display('off');
  sync();
})();
