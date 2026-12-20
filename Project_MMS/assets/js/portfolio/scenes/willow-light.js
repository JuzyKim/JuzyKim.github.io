import { createFluidBlur, CFG } from './crystal-lens.js?v=fluid-1';
import { createBackdrop } from './crystal-backdrop.js?v=fluid-1';

const hero = document.querySelector('.s-home .hero');
const prompt = hero?.querySelector('.willow-prompt');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const light = document.createElement('div');
light.className = 'willow-light';
light.setAttribute('aria-hidden', 'true');
light.style.setProperty('--clarity', '.9');
document.body.append(light);

const center = new Float32Array(4);
const breeze = new Float32Array(3);
export const meadowBrush = { center, breeze };
const pointer = { tx: .5, ty: .5, x: .5, y: .5, px: .5, py: .5, vx: 0, vy: 0, active: false };
const label = { x: 0, y: 0, rot: 0 };
let bounds, surface, backdrop, radius, labelWidth, labelHeight;
let inScene = false, drawing = false, clear = true;
let frame = 0, lastTime = 0, lastMove = 0;
let rendererReady = false;

// Both output paths use the same normalized stroke and fixed simulation step.
// The prompt, leaves and meadow retain their gentler, damped movement.
const flow = { x: .5, y: .5, fx: 0, fy: 0, steps: 0, fade: 0, clear: true };
let remainder = 0;
const trailMs = 2900;
const demo = { active: false, start: 0, duration: 2400 };
let interacted = false;
let demoTimer = 0;

function reset() {
  demo.active = false;
  clearTimeout(demoTimer);
  cancelAnimationFrame(frame);
  frame = 0;
  breeze[2] = 0;
  bounds = null;
  drawing = false;
  clear = true;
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
  if (inScene) {
    labelWidth = prompt.offsetWidth;
    labelHeight = prompt.offsetHeight;
  }
  surface = useScene() ? hero.querySelector('.portfolio-scene-canvas').getBoundingClientRect() : bounds;
  center[2] = surface.width / radius;
  center[3] = surface.height / radius;
}

function updateLabel() {
  if (!hero.hasAttribute('data-show-prompt') || !hero.hasAttribute('data-sound-prompt')) return;
  const tx = surface.left - bounds.left + pointer.tx * surface.width + 18;
  const ty = surface.top - bounds.top + (1 - pointer.ty) * surface.height - 12;
  label.x += (tx - label.x) * .12;
  label.y += (ty - label.y) * .12;
  const rot = Math.max(-14, Math.min(14, (tx - label.x) * .18));
  label.rot += (rot - label.rot) * .14;
  const x = Math.max(12, Math.min(bounds.width - labelWidth - 12, label.x));
  const y = Math.max(12, Math.min(bounds.height - labelHeight - 12, label.y));
  prompt.style.transform = `translate3d(${x}px,${y}px,0) rotate(${label.rot}deg)`;
}

function useScene() {
  return inScene && rendererReady && hero.classList.contains('has-terrain');
}

// Preserve pointer travel on high refresh displays until the next fluid step.
function advanceFlow(dt, now, render) {
  remainder += Math.min(dt, .1);
  flow.steps = Math.floor(remainder / CFG.dt);
  remainder -= flow.steps * CFG.dt;
  // Discard stale simulation work after a late frame.
  flow.steps = Math.min(flow.steps, 3);
  flow.clear = clear;
  flow.fade = Math.max(0, Math.min(1, (trailMs - (now - lastMove)) / 750));
  if (flow.steps) {
    // A delayed sample must not turn a fast swipe into a full-screen smear.
    const dx = pointer.tx - flow.x;
    const dy = (pointer.ty - flow.y) * surface.height / surface.width;
    const force = Math.min(CFG.mouseForce, 6 / Math.max(.001, Math.hypot(dx, dy)));
    flow.fx = dx * force;
    flow.fy = dy * force;
    flow.x = pointer.tx;
    flow.y = pointer.ty;
  }
  render(flow);
}

function advance(now, render) {
  if (demo.active) {
    const p = Math.min(1, (now - demo.start) / demo.duration);
    const ease = p * p * (3 - 2 * p);
    pointer.tx = .24 + ease * .34;
    pointer.ty = .45 + Math.sin(p * Math.PI) * .28;
    drawing = demo.active = p < 1;
    if (!demo.active) hero.removeAttribute("data-show-prompt");
    lastMove = now;
  }
  if (!bounds || (!drawing && now - lastMove >= trailMs)) {
    breeze[2] = 0;
    clear = true;
    light.style.setProperty('--power', '0');
    return false;
  }
  const elapsed = Math.max(.001, (now - lastTime) * .001);
  const dt = Math.min(.05, elapsed);
  lastTime = now;
  const follow = 1.0 - Math.pow(0.18, dt * 12.0);
  pointer.x += (pointer.tx - pointer.x) * follow;
  pointer.y += (pointer.ty - pointer.y) * follow;
  pointer.vx = pointer.x - pointer.px;
  pointer.vy = pointer.y - pointer.py;
  pointer.active = drawing;
  drawing = false;
  advanceFlow(elapsed, now, render);
  clear = false;
  pointer.px = pointer.x;
  pointer.py = pointer.y;
  if (inScene) {
    updateLabel();
    center[0] = pointer.x * center[2];
    center[1] = pointer.y * center[3];
    const dx = pointer.vx * center[2], dy = pointer.vy * center[3];
    const length = Math.hypot(dx, dy);
    breeze[0] = dx / Math.max(.25, length);
    breeze[1] = dy / Math.max(.25, length);
    breeze[2] = Math.max(breeze[2] * Math.exp(-dt / .134), Math.min(1, Math.sqrt(length * 5)));
  }
  return true;
}

function paintBackdrop(now) {
  frame = 0;
  if (useScene()) {
    light.style.setProperty('--power', '0');
    return;
  }
  if (clear || now - lastTime >= 1000 / 45) {
    if (!advance(now, backdrop.render)) return;
    light.style.setProperty('--power', String(flow.fade));
  }
  frame = requestAnimationFrame(paintBackdrop);
}

function startDemoSweep() {
  if (interacted || motion.matches || document.hidden || scrollY > 1 ||
      document.querySelector('.menu-overlay.is-open, dialog[open]')) return;
  inScene = true;
  begin();
  demo.active = true;
  demo.start = lastMove = performance.now();
  lastTime = lastMove - 16;
  pointer.x = pointer.px = pointer.tx = .24;
  pointer.y = pointer.py = pointer.ty = .45;
  flow.x = pointer.tx;
  flow.y = pointer.ty;
  remainder = 0;
  label.x = pointer.x * bounds.width + 18;
  label.y = (1 - pointer.y) * bounds.height - 10;
  hero.toggleAttribute('data-show-prompt', hero.hasAttribute('data-sound-prompt'));
  if (!useScene()) {
    backdrop ??= createBackdrop(light);
    backdrop.resize(bounds);
    frame = requestAnimationFrame(paintBackdrop);
  }
}

if (hero && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const loader = document.getElementById('portfolioLoader');
  const scheduleSweep = () => { demoTimer = setTimeout(startDemoSweep, 350); };
  if (loader && !loader.hidden) {
    const observer = new MutationObserver(() => {
      if (!loader.hidden) return;
      observer.disconnect();
      scheduleSweep();
    });
    observer.observe(loader, { attributes: true, attributeFilter: ['hidden'] });
  } else scheduleSweep();
}

function move(event) {
  interacted = true;
  demo.active = false;
  if (!event.isPrimary || motion.matches || event.button > 0) return;
  const target = event.target;
  if (target.closest('.bar,.menu-overlay,.portfolio-loader,dialog,button,input,select,textarea,audio,video,[contenteditable]')) return reset();
  const overTree = Boolean(hero?.contains(target));
  if (inScene !== overTree) {
    reset();
    inScene = overTree;
  }
  if (inScene && target.closest('a')) return reset();
  light.classList.toggle('is-subtle', Boolean(target.closest('a,p,h1,h2,h3,label,canvas,model-viewer,[role="button"],.bloom-stage')));
  const entering = !bounds;
  if (entering) begin();
  const nx = (event.clientX - surface.left) / surface.width;
  const ny = 1 - (event.clientY - surface.top) / surface.height;
  pointer.tx = nx;
  pointer.ty = ny;
  lastMove = performance.now();
  if (entering || (event.pointerType === 'touch' && event.type === 'pointerdown')) {
    pointer.x = pointer.px = nx;
    pointer.y = pointer.py = ny;
    label.x = event.clientX - bounds.left + 18;
    label.y = event.clientY - bounds.top - 12;
    clear = true;
  }
  if (entering || clear && !drawing) {
    flow.x = nx;
    flow.y = ny;
    remainder = 0;
    lastTime = lastMove - 16;
  }
  drawing = true;
  if (inScene) hero.toggleAttribute('data-show-prompt', event.pointerType === 'mouse' && hero.hasAttribute('data-sound-prompt'));
  if (!useScene() && !frame) {
    backdrop ??= createBackdrop(light);
    if (entering || clear) backdrop.resize(bounds);
    frame = requestAnimationFrame(paintBackdrop);
  }
}

document.addEventListener('pointermove', move, { passive: true });
document.addEventListener('pointerdown', move, { passive: true });
document.addEventListener('pointerleave', event => {
  if (event.pointerType !== 'touch') reset();
});
document.addEventListener('pointercancel', reset);
window.addEventListener('scroll', reset, { passive: true });
window.addEventListener('resize', reset);
window.addEventListener('blur', reset);
document.addEventListener('visibilitychange', reset);
motion.addEventListener?.('change', reset);

// Run the original passes after Three.js finishes the live frame. Release
// GL state on both sides so the willow's attributes and blending stay intact.
export function attachLens(scene, renderer) {
  let lens;
  const canvas = renderer.domElement;
  function restore() {
    reset();
    lens = null;
    rendererReady = true;
  }
  rendererReady = true;
  canvas.addEventListener('webglcontextrestored', restore);
  scene.onAfterRender = () => {
    if (!rendererReady || motion.matches || !hero.classList.contains('has-terrain')) return;
    const active = bounds && useScene() && (!clear || drawing);
    if (!lens && !active) return;
    renderer.resetState();
    try {
      lens ??= createFluidBlur(renderer.getContext());
      const now = performance.now();
      lens.drawDust(now);
      if (active) advance(now, lens.render);
    } catch (error) {
      console.warn('Switching to the backdrop lens.', error);
      rendererReady = false;
      lens?.dispose();
      lens = null;
      reset();
    } finally {
      renderer.resetState();
    }
  };
  return () => {
    rendererReady = false;
    lens?.dispose();
    canvas.removeEventListener('webglcontextrestored', restore);
  };
}

// Local wind pushes the leaf cards in the direction of travel. Work in
// projected coordinates to keep the interaction aligned as the camera moves.
export function bindLeaves(model, crownHeight) {
  model.traverse(mesh => {
    if (mesh.material?.name !== 'leaf_willow') return;
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.crownHeight = crownHeight;
      shader.uniforms.brush = { value: center };
      shader.uniforms.wind = { value: breeze };
      shader.vertexShader = `
        uniform float crownHeight;
        varying vec3 leafP;
        varying float transmitted;
        uniform vec4 brush;
        uniform vec3 wind;
      ` + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        // Normalized crown coordinates keep the warm rim in place on resize.
        leafP = (modelMatrix * vec4(transformed, 1.0)).xyz / crownHeight;
        transmitted = smoothstep(-.24, .5, dot(leafP, vec3(.94, .47, -.18)));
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
      shader.fragmentShader = 'varying vec3 leafP; varying float transmitted;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
          // A dim violet fill keeps the silhouette legible. Backlit edges
          // pick up gold, broken up by the depth and position of each tip.
          float wash = pow(transmitted, 1.75);
          float lace = .72 + .26 * cos(leafP.x * 24. + 2. * sin(leafP.y * 9.) + leafP.z * 15.);
          float rim = 1. - smoothstep(.008, .34, leafP.z);
          rim *= rim * smoothstep(-.32, .28, leafP.x + .33 * leafP.y);
          float upper = smoothstep(.27, .5, leafP.y + .06 * leafP.x);
          vec3 night = mix(vec3(.58, .42, .27), vec3(.93, .57, .21), transmitted);
          outgoingLight *= night * (.56 + .92 * wash);
          outgoingLight += diffuseColor.rgb * (
            vec3(.27, .16, .04) * wash * (.26 + .78 * lace) +
            vec3(1.15, .85, .53) * (.73 * rim + .32 * upper) * lace
          ) + vec3(.002, .0015, .004);
          #include <opaque_fragment>
        `);
    };
  });
}
