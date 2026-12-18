// The landscape is painted once per size. Only the lights and a few drifting
// sparks animate, separately from the 3D renderer so they work on the still too.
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

function paintHills(canvas) {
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
  haze(.81, .12, .26, .20, '#23030bea');
  haze(.52, .48, .32, .31, '#920419');

  // Layer distant folds behind the foreground ridge.
  const ridge = (path, y, bottom, colours) => {
    const g = ctx.createLinearGradient(0, y, 0, bottom);
    ctx.fillStyle = stops(g, colours);
    ctx.fill(new Path2D(path + ' L1 1 L0 1 Z'));
  };
  ridge('M0 .10 C.17 .21 .28 -.08 .40 .08 S.65 .18 .73 .29 S.94 .24 1 .28', .04, .74,
    [[0,'#1202054d'],[.12,'#110207b3'],[.28,'#4f031067'],[.65,'#130209a6'],[1,'#200509']]);
  haze(.36, .085, .13, .042, '#110305be');
  haze(.23, .055, .15, .022, '#720a1670');
  haze(.51, .15, .22, .10, '#29030781');
  haze(.73, .25, .21, .058, '#a309204b');
  haze(.49, .35, .26, .53, '#860618');
  haze(.72, .33, .15, .14, '#26010cd9');
  haze(.13, .24, .28, .30, '#0b0205bb');
  ridge('M0 .65 C.14 .62 .27 .65 .37 .40 S.59 .42 .73 .50 Q.85 .57 1 .46', .37, .88,
    [[0,'#5f0112'],[.37,'#360410'],[.52,'#790820'],[.75,'#29050d'],[1,'#510b15']]);
  haze(.13, .47, .23, .24, '#1e040dea');
  haze(.87, .49, .25, .29, '#2b070ddd');
  ridge('M0 .69 C.115 .60 .16 .675 .292 .52 S.5 .69 .647 .624 S.837 .795 1 .617', .52, 1,
    [[0,'#36010b'],[.12,'#710719'],[.30,'#590211'],[.49,'#7b0d1d'],[.73,'#521015'],[1,'#29040a']]);
  haze(.05, .67, .26, .095, '#4e080f82');
  haze(.22, .71, .20, .16, '#340209b9');
  haze(.52, .78, .36, .24, '#9e222656');
  haze(.80, .76, .19, .125, '#2c030bd9');
  haze(.20, .95, .45, .22, '#ac632e55');
  haze(.50, .95, .24, .052, '#160106ea');
  haze(.5, .025, .68, .12, '#1002057a');
  ctx.restore();

  // Long fibres and short flecks give the red slopes a worn paper texture.
  for (const [width, height, opacity] of [[62, 25, .24], [730, 112, .30], [w, h, .20]]) {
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
  const ball = ctx.createRadialGradient(-22, -30, 2, -7, -9, 77);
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

export function createLandscape(hero) {
  const terrain = hero.querySelector('.willow-hills');
  const lights = hero.querySelector('.willow-orbs');
  const ctx = lights.getContext('2d');
  if (!ctx) return;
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
    cancelAnimationFrame(frame);
    if (document.hidden || !visible) return;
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
    terrain.width = lights.width = Math.round(width * ratio);
    terrain.height = lights.height = Math.round(height * ratio);
    ctx.setTransform(lights.width / width, 0, 0, lights.height / height, 0, 0);
    paintHills(terrain);
    sync();
  }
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
}
