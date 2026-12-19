(() => {
  const canvas = document.querySelector('#bloomCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const count = document.querySelector('#flowerCount');
  const caption = document.querySelector('#flowerCaption');
  const reset = document.querySelector('#resetBloom');
  const exportButton = document.querySelector('#exportBloom');
  const smallerButton = document.querySelector('#bloomSmaller');
  const largerButton = document.querySelector('#bloomLarger');
  const deleteButton = document.querySelector('#bloomDelete');
  const STORAGE_KEY = 'zhuldyz:emotion-in-bloom:v1';
  const MAX_FLOWERS = 300;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const names = ['Daisy', 'Bloom', 'Star Flower', 'Layered Bloom', 'Sunflower', 'Wildflower'];
  const flowers = [];
  let width = 0, height = 0, dpr = 1, frame = 0;
  let visible = !('IntersectionObserver' in window);
  const heads = new WeakMap();
  const sharedHeads = new Map();

  function requestPaint() {
    if (!visible || document.hidden || frame) return;
    frame = requestAnimationFrame(now => {
      frame = 0;
      draw(now);
    });
  }

  function syncAnimation() {
    if (visible && !document.hidden) requestPaint();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  let pointer = { x: -1000, y: -1000, active: false };
  let selectedIndex = -1;
  let dragging = false;

  const palettes = [
      ["#f5f3ce", "#f5f3ce", "#640011"],
      ["#640011", "#f5f3ce", "#5b5e28"],
      ["#f5f3ce", "#5b5e28", "#640011"],
      ["#5b5e28", "#f5f3ce", "#f5f3ce"],
      ["#f5f3ce", "#f5f3ce", "#5b5e28"],
      ["#f5f3ce", "#640011", "#f5f3ce"]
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


  function syncSelectionUI() {
    const hasSelection = selectedIndex >= 0 && selectedIndex < flowers.length;
    if (smallerButton) smallerButton.disabled = !hasSelection;
    if (largerButton) largerButton.disabled = !hasSelection;
    if (deleteButton) deleteButton.disabled = !hasSelection;
    if (hasSelection) {
      caption.textContent = 'Selected ' + names[flowers[selectedIndex].type] + ' · drag to move';
    } else {
      selectedIndex = -1;
      updateReadout();
    }
  }

  function findFlowerAt(x, y) {
    let found = -1;
    let nearest = Infinity;
    flowers.forEach((flower, index) => {
      const distance = Math.hypot(flower.x * width - x, flower.y * height - y);
      const hitArea = Math.max(34, flower.size * 1.8);
      if (distance <= hitArea && distance < nearest) {
        nearest = distance;
        found = index;
      }
    });
    return found;
  }

  function resizeSelectedFlower(factor) {
    if (selectedIndex < 0 || !flowers[selectedIndex]) return;
    const flower = flowers[selectedIndex];
    flower.size = Math.max(12, Math.min(64, flower.size * factor));
    saveGarden();
    syncSelectionUI();
    requestPaint();
  }

  function deleteSelectedFlower() {
    if (selectedIndex < 0 || !flowers[selectedIndex]) return;
    flowers.splice(selectedIndex, 1);
    selectedIndex = -1;
    saveGarden();
    syncSelectionUI();
    requestPaint();
  }

  function handlePointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const found = findFlowerAt(x, y);

    if (found >= 0) {
      selectedIndex = found;
      dragging = true;
      pointer = { x, y, active: true };
      try { canvas.setPointerCapture(event.pointerId); } catch (error) {}
      syncSelectionUI();
      requestPaint();
      return;
    }

    selectedIndex = -1;
    dragging = false;
    syncSelectionUI();
    addFlower(event);
  }

  function handlePointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    pointer = { x, y, active: true };

    if (dragging && selectedIndex >= 0 && flowers[selectedIndex]) {
      flowers[selectedIndex].x = Math.max(0, Math.min(1, x / rect.width));
      flowers[selectedIndex].y = Math.max(0, Math.min(1, y / rect.height));
      requestPaint();
    }
  }

  function finishDragging() {
    if (!dragging) return;
    dragging = false;
    saveGarden();
    syncSelectionUI();
    requestPaint();
  }

  function handleCanvasKeydown(event) {
    if (selectedIndex < 0 || !flowers[selectedIndex]) return;
    const flower = flowers[selectedIndex];
    const step = event.shiftKey ? .035 : .012;
    let handled = true;

    if (event.key === 'ArrowLeft') flower.x = Math.max(0, flower.x - step);
    else if (event.key === 'ArrowRight') flower.x = Math.min(1, flower.x + step);
    else if (event.key === 'ArrowUp') flower.y = Math.max(0, flower.y - step);
    else if (event.key === 'ArrowDown') flower.y = Math.min(1, flower.y + step);
    else if (event.key === '+' || event.key === '=') flower.size = Math.min(64, flower.size * 1.12);
    else if (event.key === '-') flower.size = Math.max(12, flower.size * .88);
    else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      deleteSelectedFlower();
      return;
    } else if (event.key === 'Escape') {
      selectedIndex = -1;
      syncSelectionUI();
      requestPaint();
      return;
    } else handled = false;

    if (handled) {
      event.preventDefault();
      saveGarden();
      syncSelectionUI();
      requestPaint();
    }
  }

  function exportGarden() {
    draw(performance.now());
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
    requestPaint();
  }

  function petal(ctx, type, size) {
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
    const age = reduced ? 1 : Math.max(0, Math.min(1, (now - f.born) / 620));
    const grow = .12 + .88 * (1 - Math.pow(1 - age, 3));
    const sway = reduced ? 0 : Math.sin(now / 950 + f.seed) * .045;

    ctx.save();
    ctx.translate(f.x * width, f.y * height);
    ctx.rotate(f.rotation + sway);
    ctx.scale(grow, grow);
    drawStem(f, sway);

    // Cache the static petals per flower. The stem, growth and breeze stay live.
    const scale = Math.min(dpr, 1.5);
    // Only the wildflower petals depend on the individual seed.
    const key = f.type === 5 ? null : [f.type, f.size, scale].join('/');
    let head = key ? sharedHeads.get(key) : heads.get(f);
    if (!head || head.size !== f.size || head.scale !== scale) {
      const half = Math.ceil(f.size * 1.32 + 2);
      const tile = document.createElement('canvas');
      tile.width = tile.height = 2 * Math.ceil(half * scale);
      const brush = tile.getContext('2d');
      brush.translate(tile.width / 2, tile.height / 2);
      brush.scale(tile.width / (2 * half), tile.height / (2 * half));
      drawHead(brush, f);
      head = { tile, half, size: f.size, scale };
      if (key) {
        if (sharedHeads.size >= 64) sharedHeads.delete(sharedHeads.keys().next().value);
        sharedHeads.set(key, head);
      } else heads.set(f, head);
    }
    const { tile, half } = head;
    ctx.drawImage(tile, -half, -half, 2 * half, 2 * half);
    ctx.restore();
  }

  function drawHead(ctx, f) {
    const type = f.type;
    const palette = palettes[type];
    const layers = type === 3 ? 2 : 1;
    for (let layer = layers - 1; layer >= 0; layer--) {
      const petals = type === 2 ? 10 : type === 4 ? 18 : type === 5 ? 7 : type === 1 ? 9 : 8;
      const radius = f.size * (layer === 0 ? 1 : .76);
      for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.rotate((i / petals) * Math.PI * 2 + (type === 5 ? Math.sin(i * 4 + f.seed) * .12 : 0) + (layer ? Math.PI / petals : 0));
        ctx.fillStyle = palette[(i + layer) % 2];
        petal(ctx, type, radius);
        ctx.fill();
        ctx.strokeStyle = 'rgba(245,243,206,.55)';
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
      ctx.fillStyle = '#640011';
      for (let i = 0; i < 9; i++) {
        const a = i * Math.PI * 2 / 9;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * f.size * .13, Math.sin(a) * f.size * .13, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function draw(now = performance.now()) {
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#640011');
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

    flowers.forEach((f, index) => {
      if (pointer.active && !reduced && !dragging) {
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

      if (index === selectedIndex) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(f.x * width, f.y * height, f.size * 1.55, 0, Math.PI * 2);
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#f5f3ce';
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(f.x * width, f.y * height, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#f5f3ce';
        ctx.fill();
        ctx.restore();
      }
    });

    if (pointer.active && !reduced) {
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 18 + Math.sin(now * .004) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245,243,206,.55)';
      ctx.stroke();
    }

    if (!reduced && flowers.length) requestPaint();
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
    requestPaint();
  }

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', finishDragging);
  canvas.addEventListener('pointercancel', finishDragging);
  canvas.addEventListener('pointerleave', () => {
    if (!dragging) pointer.active = false;
  });
  canvas.addEventListener('keydown', handleCanvasKeydown);
  if (smallerButton) smallerButton.addEventListener('click', () => resizeSelectedFlower(.88));
  if (largerButton) largerButton.addEventListener('click', () => resizeSelectedFlower(1.14));
  if (deleteButton) deleteButton.addEventListener('click', deleteSelectedFlower);
  reset.addEventListener('click', () => {
    flowers.length = 0;
    selectedIndex = -1;
    dragging = false;
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (error) {}
    syncSelectionUI();
    requestPaint();
  });
  if (exportButton) exportButton.addEventListener('click', exportGarden);

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  loadGarden();
  syncSelectionUI();
  resize();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncAnimation();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', syncAnimation);
  motion.addEventListener?.('change', () => {
    reduced = motion.matches;
    requestPaint();
  });
})();