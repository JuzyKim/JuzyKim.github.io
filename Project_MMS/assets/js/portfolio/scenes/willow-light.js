// The same moving patch of light drives the poster, WebGL foliage and sound hint.
// Work in CSS pixels so the soft edge lines up on high-DPI displays too.
export function createWillowLight(hero) {
  const light = hero.querySelector('.willow-light');
  const prompt = hero.querySelector('.willow-prompt');
  const host = hero.querySelector('.home-scene-host');
  const poster = host.querySelector('.willow-preview img');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const center = new Float32Array(4); // x, y, width and height in brush radii
  const breeze = new Float32Array(3); // direction and strength
  const pointer = { x: 0, y: 0 };
  const head = { x: 0, y: 0 };
  const middle = { x: 0, y: 0 };
  const tail = { x: 0, y: 0 };
  const label = { x: 0, y: 0 };
  let frame = 0, lastTime = 0, power = 0;
  let bounds, radius, labelWidth, labelHeight;

  function reset() {
    if (!bounds) return;
    cancelAnimationFrame(frame);
    frame = power = breeze[2] = 0;
    bounds = null;
    light.style.setProperty('--power', '0');
    hero.removeAttribute('data-show-prompt');
    poster.style.removeProperty('transform');
  }

  function begin() {
    bounds = hero.getBoundingClientRect();
    radius = Math.max(68, Math.min(210, bounds.height * .205, bounds.width * .27));
    labelWidth = prompt.offsetWidth;
    labelHeight = prompt.offsetHeight;
    light.style.setProperty('--diameter', 4 * radius + 'px');
    center[2] = bounds.width / radius;
    center[3] = bounds.height / radius;
  }

  function follow(point, target, lag, dt) {
    const k = 1 - Math.exp(-dt / lag);
    point.x += (target.x - point.x) * k;
    point.y += (target.y - point.y) * k;
  }

  // Keep the entire soft mask inside a small composited layer, even after a jump.
  function maskPosition(point) {
    const x = point.x - middle.x, y = point.y - middle.y;
    const scale = 25 / Math.max(radius, Math.hypot(x, y));
    return (50 + x * scale) + '% ' + (50 + y * scale) + '%';
  }

  function render(time) {
    const dt = Math.min(64, Math.max(1, time - lastTime));
    lastTime = time;
    follow(head, pointer, 24, dt);
    follow(middle, head, 65, dt);
    // A single missed frame should not strand the glow behind the cursor.
    const gap = Math.hypot(middle.x - head.x, middle.y - head.y);
    if (gap > radius) {
      middle.x = head.x + (middle.x - head.x) * radius / gap;
      middle.y = head.y + (middle.y - head.y) * radius / gap;
    }
    follow(tail, middle, 88, dt);
    follow(label, pointer, 78, dt);

    const dx = head.x - tail.x, dy = head.y - tail.y;
    const distance = Math.hypot(dx, dy);
    const speed = Math.min(1, distance / (radius * .72));
    power = Math.max(power * Math.exp(-dt / 155), Math.sqrt(speed));
    light.style.setProperty('--head', maskPosition(head));
    light.style.setProperty('--tail', maskPosition(tail));
    light.style.setProperty('--x', middle.x + 'px');
    light.style.setProperty('--y', middle.y + 'px');
    light.style.setProperty('--power', power);

    center[0] = middle.x / radius;
    center[1] = (bounds.height - middle.y) / radius;
    breeze[0] = dx / Math.max(radius, distance);
    breeze[1] = -dy / Math.max(radius, distance);
    breeze[2] = power;

    // The fallback still responds to the pointer when WebGL is unavailable.
    if (host.dataset.treeStatus !== 'ready' || host.dataset.sceneStatus !== 'ready') {
      const x = (0.5 - middle.x / bounds.width) * 1.6;
      const y = (0.5 - middle.y / bounds.height) * 1.2;
      poster.style.transform = `translate3d(${x}%, ${y}%, 0)`;
    }

    if (hero.hasAttribute('data-show-prompt') && hero.hasAttribute('data-sound-prompt')) {
      const x = Math.max(12, Math.min(bounds.width - labelWidth - 12, label.x + 18));
      const y = label.y + labelHeight + 43 > bounds.height ? label.y - labelHeight - 27 : label.y + 27;
      const angle = Math.max(-8, Math.min(8, -dx * .04 + dy * .022));
      prompt.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}deg)`;
    }

    if (power > .008) frame = requestAnimationFrame(render);
    else {
      frame = power = breeze[2] = 0;
      light.style.setProperty('--power', '0');
    }
  }

  function move(event) {
    if (!event.isPrimary || motion.matches || event.button > 0) return;
    if (event.target.closest('a,button,input,select,textarea')) return reset();
    const entering = !bounds;
    if (entering) begin();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
    const tap = event.pointerType === 'touch' && event.type === 'pointerdown';
    if (entering || tap) {
      for (const point of [head, middle, tail, label]) Object.assign(point, pointer);
      power = .48;
    }
    if (event.type === 'pointerdown') power = 1;
    hero.toggleAttribute('data-show-prompt', event.pointerType === 'mouse' && hero.hasAttribute('data-sound-prompt'));
    if (!frame) {
      lastTime = performance.now() - 16;
      frame = requestAnimationFrame(render);
    }
  }

  hero.addEventListener('pointermove', move, { passive: true });
  hero.addEventListener('pointerdown', move, { passive: true });
  hero.addEventListener('pointerleave', event => {
    // Touch dispatches pointerleave immediately after tap. Let its light fade.
    if (event.pointerType !== 'touch') reset();
  });
  hero.addEventListener('pointercancel', reset);
  window.addEventListener('scroll', reset, { passive: true });
  window.addEventListener('resize', reset);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  motion.addEventListener?.('change', reset);

  // Local wind pushes the leaf cards in the direction of travel. Work in
  // projected coordinates to keep the interaction aligned as the camera moves.
  return function bindLeaves(model) {
    model.traverse(mesh => {
      if (mesh.material?.name !== 'leaf_willow') return;
      mesh.material.onBeforeCompile = shader => {
        shader.uniforms.brush = { value: center };
        shader.uniforms.wind = { value: breeze };
        shader.vertexShader = `
          uniform vec4 brush;
          uniform vec3 wind;
        ` + shader.vertexShader.replace('#include <project_vertex>', `
          #include <project_vertex>
          if (wind.z > 0.0) {
            vec2 screen = 0.5 * (gl_Position.xy / gl_Position.w + 1.0);
            vec2 offset = screen * brush.zw - brush.xy;
            float influence = max(0.0, 1.0 - dot(offset, offset) * 0.42);
            vec2 sway = (wind.xy * 0.16 + offset * 0.23) * influence * influence * wind.z;
            // Bend toward the moving light in camera space, keeping the trunk fixed.
            vec2 projection = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
            mvPosition.xy += 2.0 * sway * gl_Position.w / (brush.zw * projection);
            mvPosition.z += 0.12 * influence * wind.z;
            gl_Position = projectionMatrix * mvPosition;
          }
        `);
      };
    });
  };
}
