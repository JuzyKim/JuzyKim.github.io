const canvas = document.querySelector('#portfolioModel');
const stage = canvas.parentElement;
const poster = stage.querySelector('img');
const rotate = document.querySelector('#toggleRotation');
const reset = document.querySelector('#resetView');
const zoom = document.querySelector('#zoomLevel');
const controls = document.querySelector('.viewer-controls');
const status = document.querySelector('#viewerStatus');

function fallback() {
  canvas.hidden = controls.hidden = true;
  poster.hidden = false;
  status.textContent = 'Still view · Interactive 3D is unavailable. Reload to try again.';
}

async function init() {
  const [THREE, { OrbitControls }, { loadWillow }] = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('./portfolio/models/willow.js?v=three-colours-1')
  ]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .01, 60);
  const model = await loadWillow(THREE, new URL('../models/Willow_01.glb', import.meta.url).href);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const span = Math.max(size.x, size.z);
  if (!(span > 0 && size.y > 0)) throw new Error('Invalid model bounds');
  model.position.sub(center);
  const tree = new THREE.Group();
  tree.add(model);
  tree.scale.setScalar(1 / size.y);
  scene.add(tree, new THREE.HemisphereLight(0xfffdea, 0xb68477, 1.6));
  const light = new THREE.DirectionalLight(0xfff8d5, 2.6);
  light.position.set(4, 5, 2);
  scene.add(light);

  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false;
  orbit.minPolarAngle = .17;
  orbit.maxPolarAngle = Math.PI * .77;
  orbit.autoRotateSpeed = .9;
  let fit, frame = 0, previous = 0, visible = false;
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || canvas.hidden) return;
    if (orbit.autoRotate) {
      if (now - previous < 32) return queue();
      orbit.update(Math.min(.1, (now - previous) / 1000));
      previous = now;
      queue();
    }
    renderer.render(scene, camera);
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function setDistance() {
    camera.position.setLength(fit * 100 / zoom.value);
    orbit.update();
    queue();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(1200000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const angle = THREE.MathUtils.degToRad(camera.fov / 2);
    fit = .59 * Math.max(1, span / (size.y * camera.aspect)) / Math.sin(angle);
    orbit.minDistance = fit / 2.5;
    orbit.maxDistance = fit / .8;
    setDistance();
  }
  function spin(on) {
    orbit.autoRotate = on;
    rotate.setAttribute('aria-pressed', String(on));
    rotate.textContent = on ? 'Stop rotation' : 'Auto-rotate';
    queue();
  }
  function home() {
    spin(false);
    camera.position.set(.12, .02, 1);
    zoom.value = 100;
    resize();
  }
  function changeZoom(amount) {
    zoom.value = Number(zoom.value) + amount;
    setDistance();
  }
  orbit.addEventListener('change', () => {
    if (fit) zoom.value = Math.round(100 * fit / camera.position.length());
    queue();
  });
  orbit.addEventListener('start', () => spin(false));
  zoom.addEventListener('input', setDistance);
  reset.addEventListener('click', home);
  rotate.addEventListener('click', () => spin(!orbit.autoRotate));
  canvas.addEventListener('keydown', event => {
    const step = Math.PI / 18;
    const action = {
      ArrowLeft: () => orbit.rotateLeft(step),
      ArrowRight: () => orbit.rotateLeft(-step),
      ArrowUp: () => orbit.rotateUp(step),
      ArrowDown: () => orbit.rotateUp(-step),
      '+': () => changeZoom(10), '=': () => changeZoom(10), '-': () => changeZoom(-10),
      Home: home
    }[event.key];
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    spin(false);
    action();
    orbit.update();
  });
  // Render on interaction only, unless the visitor opts into a turntable.
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) queue();
  }).observe(stage);
  new ResizeObserver(resize).observe(stage);
  document.addEventListener('visibilitychange', queue);
  canvas.addEventListener('webglcontextlost', fallback);
  canvas.hidden = controls.hidden = false;
  home();
  renderer.render(scene, camera);
  poster.hidden = true;
  status.textContent = 'Drag to orbit · Pinch or scroll to zoom';
}
init().catch(error => {
  console.warn('Could not show the interactive willow.', error);
  fallback();
});
