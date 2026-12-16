(() => {
  const canvas = document.querySelector('#bloomCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const count = document.querySelector('#flowerCount');
  const caption = document.querySelector('#flowerCaption');
  const reset = document.querySelector('#resetBloom');
  const exportButton = document.querySelector('#exportBloom');
  const STORAGE_KEY = 'zhuldyz:emotion-in-bloom:v1';
  const MAX_FLOWERS = 300;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const names = ['Daisy', 'Bloom', 'Star Flower', 'Layered Bloom', 'Sunflower', 'Wildflower'];
  const flowers = [];
  let width = 0, height = 0, dpr = 1, frame = 0;
  let pointer = { x: -1000, y: -1000, active: false };

  const palettes = [
    ['#f5f3ce', '#f5d84e', '#640011'],
    ['#640011', '#f5f3ce', '#f5d84e'],
    ['#f5d84e', '#f5f3ce', '#5b5e28'],
    ['#f5f3ce', '#640011', '#5b5e28'],
    ['#f5d84e', '#640011', '#460007'],
    ['#5b5e28', '#f5f3ce', '#640011']
  ];


  function updateReadout() {
    count.textContent = String(flowers.length).padStart(2, '0');
    if (!flowers.length) {
      caption.textContent = 'Waiting for the first bloom…';
      return;
    }
    const latest = flowers[flowers.length - 1];
    caption.textContent = names[latest.type] + ' · ' + String(flowers.length).padStart(2, '0') + ' BLOOMS';
  }

  function saveGarden() {
    try {
      const state = {
        version: 1,
        flowers: flowers.slice(-MAX_FLOWERS).map(({ x, y, type, size, rotation, seed }) => ({
          x, y, type, size, rotation, seed
        }))
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      caption.textContent = 'Garden is visible · browser storage unavailable';
    }
  }

  function loadGarden() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const state = JSON.parse(raw);
      if (!state || state.version !== 1 || !Array.isArray(state.flowers)) return;

      state.flowers.slice(-MAX_FLOWERS).forEach(item => {
        if (!item || !Number.isFinite(item.x) || !Number.isFinite(item.y)) return;
        const type = Number.isInteger(item.type) ? Math.max(0, Math.min(names.length - 1, item.type)) : 0;
        flowers.push({
          x: Math.max(0, Math.min(1, item.x)),
          y: Math.max(0, Math.min(1, item.y)),
          type,
          size: Number.isFinite(item.size) ? Math.max(12, Math.min(64, item.size)) : 24,
          rotation: Number.isFinite(item.rotation) ? item.rotation : 0,
          seed: Number.isFinite(item.seed) ? item.seed : 0,
          born: performance.now() - 900
        });
      });
      updateReadout();
    } catch (error) {
      try { window.localStorage.removeItem(STORAGE_KEY); } catch (storageError) {}
    }
  }

  function exportGarden() {
    const download = blob => {
      const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = 'emotion-in-bloom.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (blob) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    if (canvas.toBlob) canvas.toBlob(download, 'image/png');
    else download(null);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(performance.now());
  }

  function petal(type, size) {
    ctx.beginPath();
    if (type === 2) {
      const points = 10;
      for (let i = 0; i < points; i++) {
        const angle = i * Math.PI / 5 - Math.PI / 2;
        const radius = i % 2 === 0 ? size : size * .34;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else if (type === 1) {
      ctx.ellipse(0, -size * .53, size * .48, size * .54, 0, 0, Math.PI * 2);
    } else if (type === 5) {
      ctx.ellipse(0, -size * .55, size * .28, size * .6, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(0, -size * .58, size * (type === 4 ? .22 : .32), size * (type === 4 ? .7 : .62), 0, 0, Math.PI * 2);
    }
  }

  function drawStem(f, sway) {
    ctx.save();
    ctx.rotate(sway);
    ctx.strokeStyle = '#5b5e28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.quadraticCurveTo(-5, f.size * 1.25, Math.sin(f.seed) * 9, f.size * 2.35);
    ctx.stroke();
    ctx.fillStyle = '#5b5e28';
    ctx.beginPath();
    ctx.ellipse(-9, f.size * 1.35, 10, 4, -.5, 0, Math.PI * 2);
    ctx.ellipse(9, f.size * 1.8, 9, 4, .5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFlower(f, now) {
    const age = reduced ? 1 : Math.min(1, (now - f.born) / 620);
    const grow = .12 + .88 * (1 - Math.pow(1 - age, 3));
    const sway = reduced ? 0 : Math.sin(now / 950 + f.seed) * .045;
    const type = f.type;
    const palette = palettes[type];

    ctx.save();
    ctx.translate(f.x * width, f.y * height);
    ctx.rotate(f.rotation + sway);
    ctx.scale(grow, grow);
    drawStem(f, sway);

    const layers = type === 3 ? 2 : 1;
    for (let layer = layers - 1; layer >= 0; layer--) {
      const petals = type === 2 ? 10 : type === 4 ? 18 : type === 5 ? 7 : type === 1 ? 9 : 8;
      const radius = f.size * (layer === 0 ? 1 : .76);
      for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.rotate((i / petals) * Math.PI * 2 + (type === 5 ? Math.sin(i * 4 + f.seed) * .12 : 0) + (layer ? Math.PI / petals : 0));
        ctx.fillStyle = palette[(i + layer) % 2];
        petal(type, radius);
        ctx.fill();
        ctx.strokeStyle = 'rgba(70,0,7,.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.beginPath();
    ctx.arc(0, 0, f.size * (type === 4 ? .27 : .23), 0, Math.PI * 2);
    ctx.fillStyle = palette[2];
    ctx.fill();
    if (type === 4) {
      ctx.fillStyle = '#460007';
      for (let i = 0; i < 9; i++) {
        const a = i * Math.PI * 2 / 9;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * f.size * .13, Math.sin(a) * f.size * .13, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw(now = performance.now()) {
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#460007');
    bg.addColorStop(1, '#640011');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(245,243,206,.12)';
    ctx.lineWidth = 1;
    for (let x = 28; x < width; x += 44) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 28; y < height; y += 44) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    flowers.forEach(f => {
      if (pointer.active && !reduced) {
        const px = f.x * width, py = f.y * height;
        const distance = Math.hypot(pointer.x - px, pointer.y - py);
        const influence = Math.max(0, 1 - distance / 170);
        ctx.save();
        ctx.translate((pointer.x - px) * influence * .025, (pointer.y - py) * influence * .025);
        drawFlower(f, now);
        ctx.restore();
      } else {
        drawFlower(f, now);
      }
    });

    if (pointer.active && !reduced) {
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 18 + Math.sin(now * .004) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245,243,206,.55)';
      ctx.stroke();
    }

    if (!reduced && flowers.length) frame = requestAnimationFrame(draw);
  }

  function addFlower(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const type = flowers.length % names.length;
    flowers.push({
      x, y, type, size: 21 + (flowers.length % 3) * 4,
      rotation: (Math.random() - .5) * .22,
      seed: Math.random() * Math.PI * 2,
      born: performance.now()
    });
    if (flowers.length > MAX_FLOWERS) flowers.shift();
    updateReadout();
    saveGarden();
    cancelAnimationFrame(frame);
    draw(performance.now());
  }

  canvas.addEventListener('pointerdown', addFlower);
  canvas.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, active: true };
    if (reduced) draw(performance.now());
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    if (reduced) draw(performance.now());
  });
  reset.addEventListener('click', () => {
    flowers.length = 0;
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (error) {}
    updateReadout();
    cancelAnimationFrame(frame);
    draw(performance.now());
  });
  if (exportButton) exportButton.addEventListener('click', exportGarden);

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  loadGarden();
  resize();
  if (!reduced) frame = requestAnimationFrame(draw);
})();