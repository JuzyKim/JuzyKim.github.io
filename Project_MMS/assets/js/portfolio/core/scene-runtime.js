const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function disposeScene(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  scene.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach((material) => {
        materials.add(material);
        Object.values(material).forEach((value) => {
          if (value && value.isTexture) textures.add(value);
        });
      });
    }
  });

  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

export async function mountThreeScene(host, buildScene) {
  if (!host || typeof buildScene !== "function") return null;

  let THREE;
  try {
    THREE = await import("three");
  } catch (error) {
    host.dataset.sceneStatus = "unavailable";
    console.warn("Portfolio 3D scene could not load Three.js.", error);
    return null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !window.matchMedia("(max-width: 760px)").matches,
      powerPreference: "high-performance",
      preserveDrawingBuffer: host.dataset.preserveDrawingBuffer === "true"
    });
  } catch (error) {
    host.dataset.sceneStatus = "unavailable";
    console.warn("Portfolio 3D scene could not create a WebGL renderer.", error);
    return null;
  }

  const mobile = window.matchMedia("(max-width: 760px)").matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 0, 9);

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.35 : 1.8));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = "portfolio-scene-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  let sceneParts;
  try {
    sceneParts = buildScene({ THREE, scene, camera, renderer, host, mobile }) || {};
  } catch (error) {
    disposeScene(scene);
    renderer.dispose();
    renderer.domElement.remove();
    host.dataset.sceneStatus = "unavailable";
    console.warn("Portfolio 3D scene could not be constructed.", error);
    return null;
  }

  let frameId = 0;
  let isVisible = true;
  let isPageVisible = !document.hidden;
  let isDisposed = false;
  const hasAnimation = typeof sceneParts.update === "function";
  const gl = sceneParts.limitQueuedFrames ? renderer.getContext() : null;
  let pending = null;

  function releaseFrame() {
    if (pending) gl.deleteSync(pending);
    pending = null;
  }

  function renderFrame(time = 0) {
    if (isDisposed || !isVisible || !isPageVisible) return;
    // Never block the input thread or queue a backlog of expensive frames.
    // A zero timeout checks whether the GPU has finished the previous one.
    if (pending) {
      if (!reducedMotion.matches && gl.clientWaitSync(pending, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      releaseFrame();
    }
    // An expensive scene can reuse its last frame while the page is moving.
    if (hasAnimation && !reducedMotion.matches && sceneParts.update(time) === false) return;
    renderer.render(scene, camera);
    if (gl && !reducedMotion.matches) pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }

  function schedule() {
    if (isDisposed || !isVisible || !isPageVisible) return;
    cancelAnimationFrame(frameId);
    if (hasAnimation && !reducedMotion.matches) {
      const loop = (time) => {
        if (isDisposed || !isVisible || !isPageVisible) return;
        renderFrame(time);
        frameId = requestAnimationFrame(loop);
      };
      frameId = requestAnimationFrame(loop);
    } else {
      renderFrame();
    }
  }

  function resize() {
    if (isDisposed) return;
    releaseFrame();
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    sceneParts.resize?.({ width, height, mobile });
    schedule();
  }

  let resizeObserver = null;
  let visibilityObserver = null;
  const onWindowResize = () => resize();

  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
  } else {
    window.addEventListener("resize", onWindowResize);
  }

  if ("IntersectionObserver" in window) {
    visibilityObserver = new IntersectionObserver((entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (isVisible) schedule();
      else cancelAnimationFrame(frameId);
    }, { threshold: 0.01 });
    visibilityObserver.observe(host);
  }

  const onPageVisibility = () => {
    isPageVisible = !document.hidden;
    if (isPageVisible) schedule();
    else cancelAnimationFrame(frameId);
  };

  const onMotionChange = () => schedule();
  const onContextLost = (event) => {
    event.preventDefault();
    pending = null;
    cancelAnimationFrame(frameId);
    host.dataset.sceneStatus = "context-lost";
  };
  const onContextRestored = () => {
    host.dataset.sceneStatus = "ready";
    resize();
  };

  document.addEventListener("visibilitychange", onPageVisibility);
  reducedMotion.addEventListener?.("change", onMotionChange);
  renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    releaseFrame();
    cancelAnimationFrame(frameId);
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    window.removeEventListener("resize", onWindowResize);
    document.removeEventListener("visibilitychange", onPageVisibility);
    reducedMotion.removeEventListener?.("change", onMotionChange);
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
    sceneParts.dispose?.();
    disposeScene(scene);
    renderer.dispose();
    renderer.domElement.remove();
    host.dataset.sceneStatus = "disposed";
  }

  window.addEventListener("pagehide", dispose, { once: true });
  host.dataset.sceneStatus = "ready";
  resize();

  return {
    scene,
    camera,
    renderer,
    invalidate: schedule,
    dispose
  };
}
