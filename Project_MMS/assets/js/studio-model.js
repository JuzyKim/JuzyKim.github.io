import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Match the fixed Blender cameras at 800:620. glTF is Y-up.
const cameras = {
  samal:    { center: 1.83, eye: [2.2, 4.96, 13.5], width: 6.78 },
  famiglia: { center: 2.23, eye: [.38, 4.07, 13.8], width: 6.94 },
  adeni:    { center: 2.31, eye: [1.48, 2.96, 13.8], width: 6.43 }
};
let renderer;
function studioRenderer() {
  if (renderer) return renderer;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}

export async function inspect(panel, current) {
  const name = panel.dataset.studio;
  const element = panel.querySelector('.product-mount');
  const film = panel.querySelector('video');
  const scene = new THREE.Scene();
  const engine = studioRenderer();
  const file = new URL('../models/studio/' + name + '.glb', import.meta.url);
  const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file.href);
  const materials = new Set(), textures = new Set(), meshes = new Set();
  model.scene.traverse(obj => {
    if (!obj.isMesh) return;
    meshes.add(obj.geometry);
    obj.castShadow = obj.receiveShadow = true;
    // The Cycles version carries the transmission and fabric shaders.
    // Keep a single surface pass for each object in the orbitable view.
    const original = obj.material;
    const mat = new THREE.MeshPhongMaterial({
      color: original.color, map: original.map,
      side: original.side,
      specular: original.metalness > .5 ? 0xffdf91 : original.roughness < .28 ? 0xc6d5c4 : 0x262321,
      shininess: original.roughness < .3 ? 54 : 13
    });
    obj.material = mat;
    original.dispose();
    materials.add(mat);
    for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value);
    if (mat.map) mat.map.anisotropy = Math.min(engine.capabilities.getMaxAnisotropy(), 8);
  });
  function freeModel() {
    for (const object of [...meshes,...materials,...textures]) object.dispose();
  }
  if (!current()) { freeModel(); return; }
  const canvas = engine.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', panel.querySelector('h2').textContent +
    ' in 3D. Arrow keys rotate. Plus and minus zoom. Home resets the view.');
  element.replaceChildren(canvas);
  scene.add(model.scene);
  const key = new THREE.DirectionalLight(0xfff4e8, 2.04);
  key.position.set(-4, 7, 5);
  key.target.position.set(0,2,0);
  key.castShadow = true;
  key.shadow.mapSize.set(512,512);
  Object.assign(key.shadow.camera, { left: -3.3, right: 3.3, bottom: -3.3, top: 3.3, near: .1, far: 16 });
  key.shadow.normalBias = .009;
  key.shadow.bias = -.0002;
  const rim = new THREE.DirectionalLight(0xfff7e3, 1.5);
  rim.position.set(4, 4, -3);
  scene.add(key,key.target,rim,new THREE.HemisphereLight(0xfffdf5,0xffe6dd,1.35));
  const { center, eye, width } = cameras[name];
  const eyePos = new THREE.Vector3(...eye);
  const target = new THREE.Vector3(0,center,0);
  const distance = eyePos.distanceTo(target);
  const ratio = 800/620;
  const fov = 2 * Math.atan(width / (2 * ratio * distance)) * 180 / Math.PI;
  const camera = new THREE.PerspectiveCamera(fov,ratio,.1,60);
  camera.position.copy(eyePos);
  const orbit = new OrbitControls(camera,canvas);
  orbit.target.copy(target);
  orbit.minDistance = distance*.33;
  orbit.maxDistance = distance*1.8;
  orbit.enablePan = false;
  orbit.rotateSpeed = .75;
  orbit.update();
  orbit.saveState();

  const timeline = new THREE.AnimationMixer(model.scene);
  const clip = model.animations[0];
  if (clip) timeline.clipAction(clip).play();
  const motion = panel.querySelector('[data-key="motion"]');
  const grid = panel.querySelector('[data-key="mesh"]');
  const reset = panel.querySelector('[data-key="reset"]');
  let playing = false, visible = false, frame = 0, previous = 0, disposed = false;
  function draw(time) {
    frame = 0;
    if (!visible || disposed || document.hidden) return;
    if (playing && time - previous < 32) return queue();
    if (playing) {
      timeline.update(Math.min((time - previous)/1000,.09));
      previous = time;
    }
    engine.render(scene,camera);
    if (playing) queue();
  }
  function queue() {
    if (!frame && visible && !disposed && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const w = element.clientWidth, h = element.clientHeight;
    if (!w || !h) return;
    engine.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(775000/(w*h))));
    engine.setSize(w,h,false);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    queue();
  }
  function animate(on) {
    playing = on;
    motion.textContent = playing ? 'Pause' : 'Animate';
    previous = performance.now();
    queue();
  }
  function wireframe(on) {
    grid.setAttribute('aria-pressed',String(on));
    for (const m of materials) {
      m.wireframe = on;
      m.needsUpdate = true;
    }
    queue();
  }
  function home() {
    orbit.reset();
    wireframe(false);
    timeline.setTime(0);
    queue();
  }
  function keyboard(event) {
    const step = Math.PI / 16;
    const action = {
      ArrowLeft: () => orbit.rotateLeft(step),
      ArrowRight: () => orbit.rotateLeft(-step),
      ArrowUp: () => orbit.rotateUp(step),
      ArrowDown: () => orbit.rotateUp(-step),
      Home: home,
      '+': () => orbit.dollyIn(.88),
      '=': () => orbit.dollyIn(.88),
      '-': () => orbit.dollyOut(.88)
    }[event.key];
    if (action) {
      event.preventDefault();
      action();
      orbit.update();
      queue();
    }
  }
  const watch = new ResizeObserver(resize);
  return {
    start(autoplay) {
      visible = true;
      wireframe(false);
      animate(autoplay);
      canvas.addEventListener('keydown',keyboard);
      orbit.addEventListener('change',queue);
      watch.observe(element);
      resize();
      motion.onclick = () => animate(!playing);
      grid.onclick = () => wireframe(grid.getAttribute('aria-pressed') !== 'true');
      reset.onclick = home;
      timeline.setTime(film.currentTime || 0);
      engine.render(scene,camera);
    },
    observe(shown) { visible = shown; previous = performance.now(); queue(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      motion.onclick = grid.onclick = reset.onclick = null;
      canvas.removeEventListener('keydown',keyboard);
      orbit.dispose();
      timeline.stopAllAction();
      timeline.uncacheRoot(model.scene);
      key.shadow.dispose();
      freeModel();
      engine.renderLists.dispose();
      canvas.remove();
    }
  };
}

