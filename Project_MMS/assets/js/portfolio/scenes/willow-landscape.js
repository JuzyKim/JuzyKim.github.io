import { createTerrain, createGroundPreview, mountTerrain, terrainHeight } from './terrain.js?v=sun-1';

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

function paintSky(canvas) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d', { alpha: false });
  const random = seededRandom(102);
  ctx.save();
  ctx.scale(w, h);
  const fill = (colour) => {
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, 1, 1);
  };
  function haze(x, y, rx, ry, shade) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    ctx.fillStyle = stops(g, [[0, shade], [1, shade.slice(0, 7) + '00']]);
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  fill(stops(ctx.createLinearGradient(0, 0, 0, 1), [
    [0,'#0e0206'], [.36,'#21030c'], [.68,'#31050f'], [1,'#100307']
  ]));
  haze(.63, .03, .51, .57, '#760514');
  haze(.67, .23, .28, .15, '#97091fb8');
  haze(.81, .12, .26, .20, '#60071678');
  haze(.52, .48, .32, .31, '#920419');

  // Keep only the sky in this layer. The land is projected separately.
  haze(.36, .085, .13, .042, '#110305be');
  haze(.23, .055, .15, .022, '#720a1670');
  haze(.51, .15, .22, .10, '#29030781');
  haze(.73, .25, .21, .058, '#a309204b');
  haze(.49, .35, .26, .53, '#860618');
  haze(.13, .24, .28, .30, '#0b0205bb');
  haze(.5, .025, .68, .12, '#1002057a');

  ctx.restore();

  // Long fibres and short flecks give the red slopes a worn paper texture.
  for (const [width, height, opacity] of [[62, 25, .24], [730, 112, .23], [w, h, .20]]) {
    const layer = document.createElement('canvas');
    layer.width = width; layer.height = height;
    const g = layer.getContext('2d');
    const pixels = g.createImageData(width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const value = random() * 255;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
      pixels.data[i + 3] = 255;
    }
    g.putImageData(pixels, 0, 0);
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(layer, 0, 0, w, h);
  }
  ctx.save();
  ctx.scale(w, h);
  ctx.globalAlpha = 1;
  // Broad, feathered shafts from an off-screen source. The sky becomes a
  // scene texture, so the crystal lens refracts the sunlit dust as well.
  ctx.globalCompositeOperation = 'screen';
  haze(1.04, -.04, .58, .54, '#ffb96581');
  haze(.89, .16, .43, .46, '#ff884129');
  const shafts = ctx.createLinearGradient(.31, .08, .74, .78);
  fill(stops(shafts, [
    [0,'#ffdf9a00'], [.15,'#ffdf9a00'], [.28,'#ffdf9a21'], [.32,'#ffdf9a12'],
    [.38,'#ffdf9a32'], [.49,'#ffdf9a09'], [.54,'#ffdf9a15'], [.68,'#ffdf9a00']
  ]));
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#f5f3ce';
  for (let i = 0; i < w * h / 157; i++) {
    const x = random() * w, y = random() * h;
    const size = .75 + random() ** 3 * 2.25;
    ctx.globalAlpha = (.072 + random() * .32) * Math.min(1, y / h * 4, (1 - y / h) * 5);
    ctx.beginPath();
    ctx.moveTo(x, y - size); ctx.lineTo(x + size * .85, y);
    ctx.lineTo(x, y + size); ctx.lineTo(x - size * .85, y);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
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
    paintSky(sky);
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

  return (THREE, scene) => {
    // Include the sky in the same framebuffer as the leaves and the hills.
    skyTexture = new THREE.CanvasTexture(sky);
    skyTexture.colorSpace = THREE.SRGBColorSpace;
    skyTexture.generateMipmaps = false;
    skyTexture.minFilter = THREE.LinearFilter;
    scene.background = skyTexture;
    const mesh = mountTerrain(THREE, scene, field);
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
