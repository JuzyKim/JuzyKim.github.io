(() => {
  const canvas = document.querySelector('#bloomCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const pauseButton = document.querySelector('#pauseBloom');
  const regenerateButton = document.querySelector('#regenerateBloom');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0, height = 0, frame = 0, paused = reduced;
  let pointer = { x: -1000, y: -1000, active: false };
  let blooms = [];
  const palette = ['#f5f3ce', '#640011', '#5b5e28', '#e5dca5'];
  const rand = (min, max) => min + Math.random() * (max - min);

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width; height = rect.height;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed(); draw(0);
  }
  function seed() {
    blooms = Array.from({ length: Math.max(9, Math.floor(width / 58)) }, () => ({
      x: rand(30, Math.max(31, width - 30)), y: rand(35, Math.max(36, height - 35)),
      size: rand(9, 25), petals: Math.random() > .5 ? 6 : 8,
      phase: rand(0, Math.PI * 2), speed: rand(.08, .35), color: palette[Math.floor(rand(0, palette.length))]
    }));
  }
  function flower(x, y, size, petals, rotation, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rotation);
    for (let i = 0; i < petals; i++) {
      ctx.rotate(Math.PI * 2 / petals);
      ctx.beginPath(); ctx.ellipse(0, -size * .68, size * .34, size * .68, 0, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.globalAlpha = .88; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, size * .28, 0, Math.PI * 2);
    ctx.fillStyle = '#5b5e28'; ctx.globalAlpha = 1; ctx.fill();
    ctx.restore();
  }
  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#460007'); bg.addColorStop(1, '#640011');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = .16; ctx.strokeStyle = '#f5f3ce'; ctx.lineWidth = 1;
    for (let x = 24; x < width; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 24; y < height; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    blooms.forEach((b, i) => {
      const drift = paused ? 0 : time * b.speed;
      const px = b.x + Math.sin(drift + b.phase) * 10;
      const py = b.y + Math.cos(drift * .8 + b.phase) * 8;
      const dx = pointer.active ? (pointer.x - px) : 0;
      const dy = pointer.active ? (pointer.y - py) : 0;
      const influence = pointer.active ? Math.max(0, 1 - Math.hypot(dx, dy) / 190) : 0;
      flower(px - dx * influence * .08, py - dy * influence * .08, b.size * (1 + influence * .4), b.petals, b.phase + drift * .12, b.color);
    });
    if (pointer.active) {
      ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 22 + Math.sin(time * .005) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#f5f3ce'; ctx.lineWidth = 1; ctx.globalAlpha = .7; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  function tick(time) { draw(time); if (!paused) frame = requestAnimationFrame(tick); }
  function setPaused(value) {
    paused = value;
    if (pauseButton) { pauseButton.textContent = paused ? 'Resume motion' : 'Pause motion'; pauseButton.setAttribute('aria-pressed', String(paused)); }
    cancelAnimationFrame(frame);
    if (!paused) frame = requestAnimationFrame(tick); else draw(performance.now());
  }
  canvas.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect(); pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, active: true };
    if (paused) draw(performance.now());
  });
  canvas.addEventListener('pointerleave', () => { pointer.active = false; if (paused) draw(performance.now()); });
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    blooms.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, size: rand(13, 27), petals: 8, phase: rand(0, 6), speed: .15, color: '#f5f3ce' });
    if (paused) draw(performance.now());
  });
  if (pauseButton) pauseButton.addEventListener('click', () => setPaused(!paused));
  if (regenerateButton) regenerateButton.addEventListener('click', () => { seed(); draw(performance.now()); });
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas); else window.addEventListener('resize', resize);
  resize(); setPaused(reduced);
})();
