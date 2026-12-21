// The waveform shows peak amplitude per interval, measured from each MP3.
// Keep native audio controls if scripting is unavailable.
const players = [...document.querySelectorAll('.track-player')];
for (const player of players) {
  const media = player.querySelector('audio');
  const controls = player.querySelector('.sound-controls');
  const button = controls.querySelector('button');
  const wave = controls.querySelector('.sound-wave');
  const slider = wave.querySelector('input');
  const time = controls.querySelector('.sound-time');
  const title = media.getAttribute('aria-label');
  const peaks = wave.dataset.peaks.split(',').map(Number);
  const bars = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  bars.setAttribute('viewBox', '0 0 ' + peaks.length * 3 + ' 100');
  bars.setAttribute('preserveAspectRatio', 'none');
  bars.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(bars.namespaceURI, 'path');
  path.setAttribute('d', peaks.map((height, i) =>
    'M' + (i * 3) + ' ' + (50 - height / 2) + 'h2v' + height + 'h-2Z').join(''));
  bars.append(path);
  const played = bars.cloneNode(true);
  played.classList.add('played');
  wave.prepend(bars, played);
  const format = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function sync() {
    const duration = media.duration;
    if (!Number.isFinite(duration) || !duration) return;
    const position = media.ended ? duration : media.currentTime;
    slider.disabled = false;
    slider.value = Math.round(position * 1000 / duration);
    const total = format(Math.round(duration));
    time.textContent = (media.ended ? total : format(position)) + ' / ' + total;
    slider.setAttribute('aria-valuetext', time.textContent);
    wave.style.setProperty('--played', (slider.value / 10) + '%');
  }
  function state() {
    const active = !media.paused && !media.ended;
    button.classList.toggle('playing', active);
    button.setAttribute('aria-label', (active ? 'Pause ' : 'Play ') + title);
    sync();
  }
  function fallback() {
    controls.hidden = true;
    media.controls = true;
    media.hidden = false;
    player.querySelector('.track-error').hidden = false;
  }
  button.addEventListener('click', () => {
    if (!media.paused) return media.pause();
    media.play().catch(error => { if (error.name !== 'AbortError') fallback(); });
  });
  media.addEventListener('play', () => {
    for (const other of players) if (player !== other) other.querySelector('audio').pause();
    state();
  });
  slider.addEventListener('input', () => {
    media.currentTime = media.duration * slider.value / 1000;
    sync();
  });
  for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked']) media.addEventListener(event, sync);
  for (const event of ['pause', 'ended']) media.addEventListener(event, state);
  media.addEventListener('error', fallback);
  if (media.error) { fallback(); continue; }
  media.hidden = true;
  media.controls = controls.hidden = false;
  sync();
}
