import { createTerrain, createGroundPreview, mountTerrain, terrainHeight } from './terrain.js?v=crimson-1';
import { mountMeadow } from './meadow.js?v=crimson-1';

const wide = [
  // x, y, radius in a 1900 × 852 scene, depth
  [.064, .350, 28, .40], [.322, .216, 21, .22], [.790, .389, 30, .53],
  [.679, .572, 16, .18], [.100, .642, 48, .74], [.919, .690, 64, 1]
];
const medium = [
  [.178, .315, 27, .40], [.336, .175, 21, .22], [.826, .324, 31, .53],
  [.769, .472, 15, .18], [.062, .445, 44, .74], [.927, .446, 55, 1]
];
const tall = [
  [.102, .322, 24, .40], [.345, .185, 22, .22], [.850, .239, 36, .53],
  [.945, .510, 16, .18], [.087, .715, 38, .74], [.870, .795, 55, 1]
];

function seededRandom(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function stops(gradient, colors) {
  for (const [at, color] of colors) gradient.addColorStop(at, color);
  return gradient;
}

// Distant sky texture shared by the Three.js scene and the canvas preview.
// Generate it on resize only, keeping the stars still as the foreground moves.
function paintSky(canvas, layout, pixelRatio) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d', { alpha: false });
  const random = seededRandom(1402);
  const portrait = layout === tall;
  const ratio = Math.max(1, pixelRatio);
  ctx.fillStyle = '#3c0d24';
  ctx.fillRect(0, 0, w, h);

  // Layer several scales of noise into an irregular band of distant stars.
  // The dark dust lane breaks up the light, leaving the right sky open.
  const tile = new Float32Array(256 * 256);
  for (let i = 0; i < tile.length; i++) tile[i] = random() - .5;
  function noise(x, y) {
    const u = Math.floor(x), v = Math.floor(y);
    const tx = x - u, ty = y - v;
    const fx = tx * tx * (3 - 2 * tx), fy = ty * ty * (3 - 2 * ty);
    const a = (v & 255) * 256, b = ((v + 1) & 255) * 256;
    const l = u & 255, r = (u + 1) & 255;
    return (tile[a+l] * (1-fx) + tile[a+r] * fx) * (1-fy) +
           (tile[b+l] * (1-fx) + tile[b+r] * fx) * fy;
  }
  const dust = document.createElement('canvas');
  dust.width = Math.min(1000, w);
  dust.height = Math.min(540, Math.ceil(h * .88));
  const g = dust.getContext('2d');
  const pixels = g.createImageData(dust.width, dust.height);
  const band = x => .47 - .92 * x + .04 * Math.sin(8.4 * x);
  const bell = x => Math.exp(-x * x);
  for (let j = 0; j < dust.height; j++) {
    const v = j / dust.height * .88;
    for (let i = 0; i < dust.width; i++) {
      const u = i / dust.width, x = u * w / h;
      let a = x * 6, b = v * 6, amplitude = .66, clouds = 0;
      for (let k = 0; k < 7; k++) {
        clouds += noise(a, b) * amplitude;
        const next = 1.69 * a - 1.27 * b + 3.8;
        b = 1.27 * a + 1.69 * b;
        a = next;
        amplitude *= .64;
      }
      const gap = (v - band(u)) / (portrait ? .105 : .079);
      const cloud = bell(gap + clouds * .88) * Math.max(0, .48 + clouds * 1.65);
      const lane = 1 - .79 * bell((gap + .16 + noise(x * 9, v * 11) * .92) / .32);
      const mist = cloud * lane;
      const low = Math.min(1, Math.max(0, (v + .045 * clouds) / .72));
      const grain = (random() - .5) * (3 + 12 * mist);
      const p = (j * dust.width + i) * 4;
      pixels.data[p] = 5 + 55 * low ** 1.56 + 52 * mist + grain + clouds * 6;
      pixels.data[p+1] = 6 + 7 * low + 39 * mist + grain + clouds * 6;
      pixels.data[p+2] = 18 + 18 * low + 56 * mist + grain + clouds * 11;
      pixels.data[p+3] = 255;
    }
  }
  g.putImageData(pixels, 0, 0);
  ctx.drawImage(dust, 0, 0, w, Math.ceil(h * .88));

  function halo(x, y, r, colour) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    ctx.fillStyle = stops(gradient, [[0, colour], [1, colour.slice(0, 7) + '00']]);
    ctx.fillRect(x-r, y-r, r*2, r*2);
  }
  const mx = w * (portrait ? .65 : layout === medium ? .837 : .793);
  const my = h * (portrait && w < h ? .164 : .15);
  const radius = portrait ? Math.min(w * .041, h * .036) : Math.min(h * .043, w * .021);
  ctx.globalCompositeOperation = 'screen';
  halo(mx, my, radius * 8, '#68648e48');
  halo(mx, my, radius * 3.6, '#f5e7c32b');

  const count = Math.round(w * h / (ratio * ratio) / 293);
  for (let i = 0; i < count; i++) {
    const u = random();
    const v = i < count * .67 ? random() * .77 : band(u) + (random() + random() - 1) * .12;
    if (v < 0 || v > .77) continue;
    const x = u * w, y = v * h;
    const luminance = random() ** 5;
    const r = (.25 + luminance * .78) * ratio;
    if (luminance > .92) halo(x, y, r * 4.5, '#ffefc452');
    ctx.fillStyle = i % 4 ? '#fff6d9' : '#d6deff';
    ctx.globalAlpha = (.23 + .76 * luminance) * Math.min(1, (.77 - v) * 6);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (luminance > .98) {
      ctx.globalAlpha = .54;
      ctx.fillRect(x - .32 * r, y - 3 * r, .64 * r, 6 * r);
      ctx.fillRect(x - 2 * r, y - .32 * r, 4 * r, .64 * r);
    }
    ctx.globalAlpha = 1;
  }

  // Small waxing moon above the right ridge, below the information line.
  halo(mx + radius * .35, my, radius * 1.78, '#fff2bd5c');
  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.translate(mx, my);
  ctx.scale(radius, radius);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = stops(ctx.createLinearGradient(-1, -.5, 1, .4), [
    [0, '#d8c59c'], [.60, '#fffbd9'], [1, '#fff6cd']
  ]);
  ctx.fillRect(-1, -1, 2, 2);
  ctx.fillStyle = '#78544222';
  for (let i = 0; i < 260; i++) {
    ctx.beginPath();
    ctx.arc(random()*2-1, random()*2-1, .01 + random() ** 3 * .073, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = stops(ctx.createRadialGradient(-.4, -.32, .15, -.4, -.32, 1.04), [
    [0, '#241d33'], [.94, '#33283e'], [1, '#574553']
  ]);
  ctx.beginPath();
  ctx.arc(-.40, -.32, 1.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Bake the falloff and surface shading once, then reuse the sprite at each depth.
function makeOrb() {
  const texture = document.createElement('canvas');
  texture.width = texture.height = 800;
  const ctx = texture.getContext('2d');
  ctx.translate(400, 400);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 400);
  ctx.fillStyle = stops(light, [
    [0,'#fff6bc'], [.15,'#fff5b6'], [.17,'#ffd682f9'], [.20,'#ffb165de'],
    [.26,'#ffa76193'], [.42,'#ec99534b'], [.66,'#ffbc6d1c'], [1,'#ffbe7a00']
  ]);
  ctx.fillRect(-400, -400, 800, 800);
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  const ball = ctx.createRadialGradient(26, -29, 2, 9, -9, 77);
  ctx.fillStyle = stops(ball, [[0,'#fffef0'], [.54,'#f5f3ce'], [.84,'#e7dfb8'], [1,'#bdaa84']]);
  ctx.fill();
  ctx.clip();
  const random = seededRandom(24);
  for (let i = 0; i < 46; i++) {
    ctx.beginPath();
    ctx.arc(128 * random() - 64, 128 * random() - 64, 1 + random() * 4, 0, 2 * Math.PI);
    ctx.fillStyle = '#5b5e280a';
    ctx.fill();
  }
  return texture;
}

// The stills contain their own cutout foliage. Modulate only the visible
// pixels, preserving the alpha from each device's matte and all live layers.
function lightPreview(host, poster) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 128;
  const ctx = sheet.getContext('2d');
  ctx.scale(128, 128);
  const maps = Array.from(host.querySelectorAll('filter[id^="willow-"][id$="matte"]'), filter => {
    const tall = filter.id === 'willow-mobile-matte';
    const gradient = tall
      ? ctx.createLinearGradient(.03, .57, .98, .41)
      : ctx.createLinearGradient(.27, .61, .77, .43);
    ctx.fillStyle = stops(gradient, [
      [0, '#655f58'], [.29, '#77736a'], [.50, '#979182'],
      [.72, '#c9bf9d'], [.91, '#f9edc2'], [1, '#fff3cb']
    ]);
    ctx.fillRect(0, 0, 1, 1);
    if (!tall) {
      // Keep detail on the light-coloured plinths at the edges of the still.
      ctx.fillStyle = stops(ctx.createLinearGradient(0, 0, 1, 0), [
        [0, '#948e82'], [.18, '#948e82ad'], [.31, '#948e8200'],
        [.70, '#baa99600'], [.82, '#baa996eb'], [1, '#baa996']
      ]);
      ctx.fillRect(0, 0, 1, 1);
    }
    filter.lastElementChild.setAttribute('result', 'cutout');
    filter.insertAdjacentHTML('beforeend', `
      <feImage x="0" y="0" result="lighting" preserveAspectRatio="none"/>
      <feComposite in="cutout" in2="lighting" operator="arithmetic" k1="1"/>
      <feComponentTransfer>
        <feFuncR type="linear" slope="1.62"/>
        <feFuncG type="linear" slope="1.62"/>
        <feFuncB type="linear" slope="1.62"/>
      </feComponentTransfer>`);
    const map = filter.querySelector('feImage');
    map.setAttribute('href', sheet.toDataURL());
    return map;
  });
  function fit() {
    const w = poster.clientWidth, h = poster.clientHeight;
    if (!w || !h) return;
    for (const map of maps) {
      map.setAttribute('width', w);
      map.setAttribute('height', h);
    }
  }
  fit();
  poster.addEventListener('load', fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(poster);
  else window.addEventListener('resize', fit);
}

export function createLandscape(hero) {
  const sky = hero.querySelector('.willow-sky');
  let skyTexture;
  const host = hero.querySelector('.home-scene-host');
  const poster = host.querySelector('.willow-preview img');
  lightPreview(host, poster);
  const field = createTerrain();
  const preview = createGroundPreview(hero.querySelector('.willow-ground'), poster, field);
  const lights = hero.querySelector('.willow-orbs');
  const ctx = lights.getContext('2d');

  const orb = makeOrb();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const random = seededRandom(55);
  const dust = Array.from({ length: 240 }, () => [random(), random(), random() * 6]);
  let width, height, layout, scale, frame, last = 0, visible = true;
  let x = 0, y = 0, targetX = 0, targetY = 0;

  function paint(ms) {
    const time = reduced.matches ? 0 : ms * .001;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-Math.min(ms - last, 100) / 165);
    x += ((reduced.matches ? 0 : targetX) - x) * ease;
    y += ((reduced.matches ? 0 : targetY) - y) * ease;
    last = ms;
    preview(x, y);
    ctx.clearRect(0, 0, width, height);
    for (const [u, v, radius, depth] of layout) {
      const phase = time * (.55 + depth * .24) + radius;
      const cx = u * width + scale * depth * (8 * Math.cos(phase) - x * 39);
      const cy = v * height + scale * depth * (13 * Math.sin(phase) - y * 30);
      const size = radius * 12.5 * scale * (1 + .033 * Math.cos(phase * 1.7));
      ctx.drawImage(orb, cx - size / 2, cy - size / 2, size, size);
    }
    ctx.fillStyle = '#f5f3ce';
    for (const [u, v, phase] of dust) {
      const px = u * width + 7 * Math.sin(time * .43 + phase) - x * phase * 3;
      const py = (v * height + height - (time * (phase + 1) % height)) % height - y * phase;
      const size = 1 + .34 * phase;
      ctx.globalAlpha = (.35 + .3 * Math.sin(time * 1.4 + phase * 8)) * Math.min(1, v * 4);
      ctx.fillRect(px - .55, py - size, 1.1, size * 2);
      ctx.fillRect(px - size, py - .55, size * 2, 1.1);
    }
    ctx.globalAlpha = 1;
  }
  function tick(ms) {
    if (ms - last >= 1000 / 32) paint(ms);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    const ready = host.dataset.treeStatus === 'ready' && host.dataset.sceneStatus === 'ready';
    hero.classList.toggle('has-terrain', ready);
    cancelAnimationFrame(frame);
    if (ready || document.hidden || !visible) return;
    paint(performance.now());
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  function resize() {
    if (width === hero.clientWidth && height === hero.clientHeight) return;
    width = hero.clientWidth;
    height = hero.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    layout = aspect < 1.32 ? tall : aspect < 1.99 ? medium : wide;
    scale = Math.min(width / (layout === tall ? 960 : 1570), height / 852);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 2048 / width, 1250 / height);
    sky.width = lights.width = Math.round(width * ratio);
    sky.height = lights.height = Math.round(height * ratio);
    ctx.setTransform(lights.width / width, 0, 0, lights.height / height, 0, 0);
    paintSky(sky, layout, ratio);
    if (skyTexture) {
      skyTexture.dispose();
      skyTexture.needsUpdate = true;
    }
    sync();
  }
  new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ['data-tree-status','data-scene-status'] });
  poster.addEventListener('load', sync);
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(hero);
  else window.addEventListener('resize', resize);
  if (window.IntersectionObserver) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener?.('change', sync);
  hero.addEventListener('pointermove', event => {
    if (reduced.matches || !event.isPrimary) return;
    const rect = hero.getBoundingClientRect();
    targetX = 2 * (event.clientX - rect.left) / width - 1;
    targetY = 2 * (event.clientY - rect.top) / height - 1;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { targetX = targetY = 0; });

  return (THREE, scene, brush) => {
    // Include the sky in the same framebuffer as the leaves and the hills.
    skyTexture = new THREE.CanvasTexture(sky);
    skyTexture.colorSpace = THREE.SRGBColorSpace;
    skyTexture.generateMipmaps = false;
    skyTexture.minFilter = THREE.LinearFilter;
    scene.background = skyTexture;
    const mesh = mountTerrain(THREE, scene, field);
    const grass = mountMeadow(THREE, mesh, field.meadow, field.values, brush);
    const texture = new THREE.CanvasTexture(orb);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false });
    const sprites = wide.map(() => {
      const sprite = new THREE.Sprite(material);
      scene.add(sprite);
      return sprite;
    });

    // Pin tiny, irregularly spaced highlights just above the actual slopes.
    const points = [], colors = [];
    for (let i = 0; i < 4400; i++) {
      const z = 3 - 23 * random() ** 1.6;
      const x = (random() - .5) * (8.5 - z) * 2.2;
      points.push(x, terrainHeight(x, z) + .015 + random() ** 4 * .2, z);
      const a = .2 + random() ** 4 * .7;
      colors.push(a, a * .72, a * .33);
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    dustGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const dustMaterial = new THREE.PointsMaterial({
      size: .035, vertexColors: true, transparent: true, opacity: .7, depthWrite: false
    });
    mesh.add(new THREE.Points(dustGeometry, dustMaterial));

    function update(time) {
      grass.update(time);
      sprites.forEach((sprite, i) => {
        const { start, depth, phase } = sprite.userData;
        if (!start) return;
        const t = phase + time * (.55 + depth * .24);
        sprite.position.copy(start);
        sprite.position.x += .062 * depth * Math.cos(t);
        sprite.position.y += .096 * depth * Math.sin(t);
      });
    }
    function fit(base, aspect, cameraZ, cameraY, slope) {
      mesh.position.y = base;
      mesh.scale.y = .35 + .65 * Math.min(1, -base / 2.12);
      grass.fit(aspect);
      const slots = aspect < 1.32 ? tall : aspect < 1.99 ? medium : wide;
      const unit = Math.min(aspect / (slots === tall ? 960 : 1570), 1 / 852);
      slots.forEach(([u,v,radius,depth], i) => {
        const sprite = sprites[i];
        // Keep the front lanterns clear of the hillside on tall screens.
        const z = slots === tall && v > .7 ? 3.6 : depth * 5.3 - 3.65;
        const planeHeight = (cameraZ - z) * 2 * slope;
        const start = new THREE.Vector3(
          (u - .5) * planeHeight * aspect,
          (.5 - v) * planeHeight + z * cameraY / cameraZ,
          z
        );
        start.y = Math.max(start.y, base + mesh.scale.y * terrainHeight(start.x, z) + .35);
        sprite.userData = { start, depth, phase: radius };
        sprite.scale.setScalar(radius * 12.5 * unit * planeHeight);
      });
      update(0);
    }
    return {
      fit,
      update,
      dispose() {
        skyTexture.dispose();
        skyTexture = null;
      },
      heightAt: (x, z) => mesh.position.y + mesh.scale.y * terrainHeight(x, z)
    };
  };
}
