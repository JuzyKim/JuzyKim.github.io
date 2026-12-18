// Red and green encode the light's horizontal and vertical refraction. Bake
// the field once. The backdrop filter then samples the live scene underneath.
function createLens(light) {
  const filter = document.querySelector('#willow-glass');
  const offset = filter.querySelector('feOffset');
  const field = document.createElement('canvas');
  field.width = field.height = 96;
  const ctx = field.getContext('2d');
  const pixels = ctx.createImageData(96, 96);
  for (let i = 0; i < 96 * 96; i++) {
    const x = (i % 96 - 47.5) / 24;
    const y = (Math.floor(i / 96) - 47.5) / 24;
    const falloff = Math.exp(-(x * x + y * y) * .77);
    pixels.data[i * 4] = 128 + (Math.sin(5 * y + x) * 27 - x * 138) * falloff;
    pixels.data[i * 4 + 1] = 128 + (Math.sin(6 * x - y) * 32 - y * 132) * falloff;
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  filter.querySelector('feImage').setAttribute('href', field.toDataURL());
  light.style.setProperty('--glass', 'url(#willow-glass)');
  return {
    resize(radius) {
      filter.querySelector('feDisplacementMap').setAttribute('scale', radius * .88);
    },
    shift(dx, dy) {
      offset.setAttribute('dx', Math.round(dx * .18));
      offset.setAttribute('dy', Math.round(dy * .18));
    }
  };
}

// A single lens follows the pointer throughout the document. Inside Home the
// layer sits under the captions, with coordinates relative to the 3D canvas.
function createWillowLight(hero) {
  document.body.insertAdjacentHTML('beforeend', `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
      <defs>
        <filter id="willow-glass" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feImage preserveAspectRatio="none" width="100%" height="100%" result="flow"/>
          <feDisplacementMap in="SourceGraphic" in2="flow" xChannelSelector="R" yChannelSelector="G" scale="90"/>
          <feOffset/>
        </filter>
      </defs>
    </svg>`);
  const light = document.createElement('div');
  light.className = 'willow-light';
  light.setAttribute('aria-hidden', 'true');
  document.body.append(light);
  const prompt = hero?.querySelector('.willow-prompt');
  let inScene = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const center = new Float32Array(4); // x, y, width and height in brush radii
  const breeze = new Float32Array(3); // direction and strength
  const pointer = { x: 0, y: 0 };
  const head = { x: 0, y: 0 };
  const middle = { x: 0, y: 0 };
  const tail = { x: 0, y: 0 };
  const echo = { x: 0, y: 0 };
  let lens;
  const label = { x: 0, y: 0 };
  let frame = 0, lastTime = 0, power = 0;
  let bounds, radius, labelWidth, labelHeight;

  function reset() {
    if (!bounds) return;
    cancelAnimationFrame(frame);
    frame = power = breeze[2] = 0;
    bounds = null;
    light.style.setProperty('--power', '0');
    hero?.removeAttribute('data-show-prompt');
  }

  function begin() {
    const parent = inScene ? hero : document.body;
    if (light.parentElement !== parent) parent.append(light);
    bounds = inScene ? hero.getBoundingClientRect() : {
      width: document.documentElement.clientWidth, height: innerHeight, left: 0, top: 0
    };
    radius = Math.max(68, Math.min(210, bounds.height * .215, bounds.width * .28));
    // Touch gets a soft pulse without the moving refraction.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      lens ??= createLens(light);
      lens.resize(radius);
    }
    if (inScene) {
      labelWidth = prompt.offsetWidth;
      labelHeight = prompt.offsetHeight;
    }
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
    follow(head, pointer, 18, dt);
    follow(middle, head, 65, dt);
    // A single missed frame should not strand the glow behind the cursor.
    const gap = Math.hypot(middle.x - head.x, middle.y - head.y);
    if (gap > radius) {
      middle.x = head.x + (middle.x - head.x) * radius / gap;
      middle.y = head.y + (middle.y - head.y) * radius / gap;
    }
    follow(tail, middle, 62, dt);
    follow(echo, tail, 83, dt);
    follow(label, pointer, 78, dt);

    const dx = head.x - echo.x, dy = head.y - echo.y;
    const distance = Math.hypot(dx, dy);
    const speed = Math.min(1, distance / (radius * .85));
    power = Math.max(power * Math.exp(-dt / 134), Math.sqrt(speed));
    const stretch = radius / Math.max(distance, radius);
    lens?.shift(dx * stretch, dy * stretch);
    light.style.setProperty('--echo', maskPosition(echo));
    light.style.setProperty('--flare', maskPosition({
      x: head.x - dx * stretch * .2, y: head.y - dy * stretch * .2
    }));
    light.style.setProperty('--head', maskPosition(head));
    light.style.setProperty('--tail', maskPosition(tail));
    light.style.setProperty('--x', middle.x + 'px');
    light.style.setProperty('--y', middle.y + 'px');
    light.style.setProperty('--power', power);

    center[0] = middle.x / radius;
    center[1] = (bounds.height - middle.y) / radius;
    breeze[0] = dx / Math.max(radius, distance);
    breeze[1] = -dy / Math.max(radius, distance);
    breeze[2] = inScene ? power : 0;

    if (inScene && hero.hasAttribute('data-show-prompt') && hero.hasAttribute('data-sound-prompt')) {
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
    const target = event.target;
    if (target.closest('.bar,.menu-overlay,.portfolio-loader,dialog,button,input,select,textarea,audio,video,[contenteditable]')) return reset();
    const overTree = Boolean(hero?.contains(target));
    if (inScene !== overTree) {
      reset();
      inScene = overTree;
    }
    if (inScene && target.closest('a')) return reset();
    // Let links, gallery cards, the garden and 3D controls remain legible.
    light.classList.toggle('is-subtle', Boolean(target.closest('a,p,h1,h2,h3,label,canvas,model-viewer,[role="button"],.bloom-stage')));
    light.classList.toggle('on-cream', Boolean(target.closest('.home-title-panel, .s-image, .s-contrib, .contact-form-scene')));
    const entering = !bounds;
    if (entering) begin();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
    const tap = event.pointerType === 'touch' && event.type === 'pointerdown';
    if (entering || tap) {
      for (const point of [head, middle, tail, echo, label]) Object.assign(point, pointer);
      power = .48;
    }
    if (event.type === 'pointerdown') power = 1;
    if (inScene) hero.toggleAttribute('data-show-prompt', event.pointerType === 'mouse' && hero.hasAttribute('data-sound-prompt'));
    if (!frame) {
      lastTime = performance.now() - 16;
      frame = requestAnimationFrame(render);
    }
  }

  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerdown', move, { passive: true });
  document.addEventListener('pointerleave', event => {
    // Touch dispatches pointerleave immediately after tap. Let its light fade.
    if (event.pointerType !== 'touch') reset();
  });
  document.addEventListener('pointercancel', reset);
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

export const bindLeaves = createWillowLight(document.querySelector('.s-home .hero'));
