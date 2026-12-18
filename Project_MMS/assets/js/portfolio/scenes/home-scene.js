import { mountThreeScene } from "../core/scene-runtime.js";
import { createWillowLight } from "./willow-light.js?v=1";

const host = document.querySelector("[data-scene-host='home']");
const hero = document.querySelector(".s-home .hero");

// Keep scrolling native and use the visible portion of the opening scene
// to drive camera movement and the dissolve into the portfolio title.
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let sceneScroll = 0;
let scrollFrame = 0;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (min, max, value) => {
  const t = clamp01((value - min) / (max - min));
  return t * t * (3 - 2 * t);
};
const sceneHeader = document.querySelector(".bar");

function syncHomeScroll() {
  scrollFrame = 0;
  if (!hero) return;
  const rect = hero.getBoundingClientRect();
  const headerHeight = sceneHeader?.getBoundingClientRect().height || 48;
  hero.style.setProperty("--home-header-height", headerHeight + "px");
  sceneScroll = clamp01((headerHeight - rect.top) / Math.max(1, rect.height));
  const progress = motionPreference.matches ? 0 : sceneScroll;
  hero.style.setProperty("--scene-fade", String(1 - smooth(0.25, 0.88, progress)));
  hero.style.setProperty("--scene-travel", (progress * rect.height * 0.20) + "px");
  hero.style.setProperty("--poster-zoom", String(1 + smooth(0, 0.85, progress) * 0.65));
  hero.style.setProperty("--caption-fade", String(1 - smooth(0.08, 0.45, progress)));
}
function scheduleHomeScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(syncHomeScroll);
}
if (hero) {
  syncHomeScroll();
  window.addEventListener("scroll", scheduleHomeScroll, { passive: true });
  window.addEventListener("resize", scheduleHomeScroll, { passive: true });
  motionPreference.addEventListener?.("change", scheduleHomeScroll);
  window.addEventListener("pagehide", () => {
    window.removeEventListener("scroll", scheduleHomeScroll);
    window.removeEventListener("resize", scheduleHomeScroll);
    motionPreference.removeEventListener?.("change", scheduleHomeScroll);
    cancelAnimationFrame(scrollFrame);
  }, { once: true });
}

if (host && hero) {
  const bindLeaves = createWillowLight(hero);
  mountThreeScene(host, ({ THREE, scene, camera, renderer, mobile }) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const startTime = performance.now();

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dragPlaneNormal = new THREE.Vector3(0, 0, 1);
    const dragPoint = new THREE.Vector3();
    const floaters = [];
    let draggedObject = null;
    let dragOffset = new THREE.Vector3();
    let dragStart = null;
    let hoveredObject = null;
    let pulseStartedAt = -10000;

    scene.background = new THREE.Color("#640011");
    const cameraTarget = new THREE.Vector3(0, 0, 0);
    camera.fov = 38;
    camera.updateProjectionMatrix();
    const cameraEndZ = 8.5;
    const cameraBaseY = 0.68;
    let modelLoadedAt = -10000;
    let scrollDamped = sceneScroll;
    camera.position.set(0, cameraBaseY, cameraEndZ);
    camera.lookAt(cameraTarget);

    scene.fog = new THREE.FogExp2("#640011", 0.026);
    scene.add(new THREE.HemisphereLight("#f5f3ce", "#640011", 1.15));
    const keyLight = new THREE.DirectionalLight("#f5f3ce", 1.95);
    keyLight.position.set(-3.5, 5, 5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight("#f5f3ce", 0.8);
    fillLight.position.set(4, 1, -3);
    scene.add(fillLight);

    // Maintain a separate, permanent animation pivot. The imported mesh's
    // centering and unit conversion must never be overwritten by animation.
    const tree = new THREE.Group();
    const normalized = new THREE.Group();
    tree.add(normalized);
    scene.add(tree);
    let proportions = null;
    let disposed = false;
    let lastFrame = startTime;
    let actualHeight = 1;

    // Original portfolio colors make a continuous ground plane; its soft
    // illumination and foreshortening supply depth as the camera moves.
    const floorCanvas = document.createElement("canvas");
    floorCanvas.width = floorCanvas.height = 512;
    const floorCtx = floorCanvas.getContext("2d");
    const floorLight = floorCtx.createRadialGradient(258, 256, 8, 256, 256, 250);
    floorLight.addColorStop(0, "#5b5e28");
    floorLight.addColorStop(.16, "#640011");
    floorLight.addColorStop(1, "#640011");
    floorCtx.fillStyle = floorLight;
    floorCtx.fillRect(0, 0, 512, 512);
    const floorTexture = new THREE.CanvasTexture(floorCanvas);
    floorTexture.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ map: floorTexture }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -2.6, -2);
    scene.add(floor);

    // Two small brand-mark sculptures establish a second plane of depth.
    const pedestalMaterial = new THREE.MeshStandardMaterial({
      color: "#640011", roughness: 0.87, metalness: 0.04
    });
    const markMaterial = new THREE.MeshStandardMaterial({
      color: "#f5f3ce", roughness: 0.55, metalness: 0.12
    });
    function makeMark(x, z, height, angle) {
      const group = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(.65, .72, .22, 48), pedestalMaterial);
      base.position.y = .11;
      group.add(base);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(.055, .08, height, 18), markMaterial);
      stem.position.y = .22 + height / 2;
      group.add(stem);
      const mark = new THREE.Group();
      for (const rotation of [-Math.PI / 4, Math.PI / 4]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(.16, 1.12, .14), markMaterial);
        arm.rotation.z = rotation;
        mark.add(arm);
      }
      mark.position.y = .22 + height + .45;
      mark.rotation.y = angle;
      group.add(mark);
      group.position.set(x, -2.6, z);
      scene.add(group);
      return group;
    }
    const distantForms = [
      makeMark(-5.3, -3.7, 0.95, .24),
      makeMark(5.0, -3.1, 0.65, -.32)
    ];

    // A soft contact shadow grounds the original mesh in the composition.
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const ctx = shadowCanvas.getContext("2d");
    const gradient = ctx.createRadialGradient(64, 64, 5, 64, 64, 64);
    gradient.addColorStop(0, "rgba(100,0,17,.85)");
    gradient.addColorStop(0.4, "rgba(100,0,17,.5)");
    gradient.addColorStop(1, "rgba(100,0,17,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas),
        transparent: true, depthWrite: false })
    );
    shadow.material.map.colorSpace = THREE.SRGBColorSpace;
    shadow.rotation.x = -Math.PI / 2;
    shadow.visible = false;
    scene.add(shadow);

    function fitTree() {
      if (!proportions) return;
      const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const aspect = camera.aspect;
      const margin = aspect < 1.15 ? 1.12 : 1.18;
      const fitVertical = 2 * slope * cameraEndZ * margin /
        (1 + slope * proportions.z * margin);
      const fitHorizontal = 2 * slope * cameraEndZ * aspect * margin /
        (proportions.x + slope * aspect * proportions.z * margin);
      actualHeight = Math.min(fitVertical, fitHorizontal);
      tree.scale.setScalar(actualHeight);
      tree.position.y = -actualHeight / 2;
      floor.position.y = tree.position.y - 0.025;
      shadow.position.y = tree.position.y - 0.012;
      shadow.scale.set(actualHeight * 0.72, actualHeight * 0.65, 1);
      distantForms.forEach(form => form.position.y = floor.position.y);
    }

    const treeAssetUrl = new URL("../../../models/Willow_01.glb", import.meta.url).href;
    host.dataset.treeStatus = "loading";
    import("../models/willow.js?v=three-colours-1").then(({ loadWillow }) =>
      loadWillow(THREE, treeAssetUrl)).then((model) => {
      if (disposed) {
        model.traverse((o) => {
          if (o.isMesh) { o.geometry.dispose(); o.material.alphaMap?.dispose(); o.material.dispose(); }
        });
        return;
      }
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      if (!(size.y > 0 && Number.isFinite(size.y))) throw new Error("Invalid Willow model bounds.");
      const center = bounds.getCenter(new THREE.Vector3());
      // Unit-height tree with its base centred at the origin.
      normalized.scale.setScalar(1 / size.y);
      normalized.position.set(-center.x / size.y, -bounds.min.y / size.y, -center.z / size.y);
      proportions = { x: size.x / size.y, z: size.z / size.y };
      bindLeaves(model);
      normalized.add(model);
      fitTree();
      shadow.visible = true;
      modelLoadedAt = performance.now();
      if (!reducedMotion.matches) camera.position.z = cameraEndZ + (1 - sceneScroll) * 0.7;
      renderer.render(scene, camera);
      host.dataset.treeStatus = "ready";
      window.dispatchEvent(new CustomEvent("portfolio:authored-tree-ready", {
        detail: { available: true, url: treeAssetUrl }
      }));
      // The intro reports the actual tree becoming visible.
      window.dispatchEvent(new CustomEvent("portfolio:home-scene-ready", {
        detail: { available: true }
      }));
    }).catch((error) => {
      if (disposed) return;
      host.dataset.treeStatus = "fallback";
      console.error("Willow model could not be loaded.", error);
      window.dispatchEvent(new CustomEvent("portfolio:home-scene-ready", {
        detail: { available: false }
      }));
    });

    const floaterMaterials = [
      new THREE.MeshStandardMaterial({ color: "#f5f3ce", metalness: 0.08, roughness: 0.42 }),
      new THREE.MeshStandardMaterial({ color: "#5b5e28", metalness: 0.03, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: "#640011", metalness: 0.08, roughness: 0.4 })
    ];
    const floaterDefinitions = mobile
      ? [
          { geometry: new THREE.OctahedronGeometry(0.14, 0), position: [-1.05, 1.75, -0.7], material: 0 },
          { geometry: new THREE.TorusGeometry(0.14, 0.025, 8, 28), position: [.87, -1.42, 1.18], material: 1 }
        ]
      : [
          { geometry: new THREE.OctahedronGeometry(0.37, 0), position: [-4.0, 1.45, 1.0], material: 0 },
          { geometry: new THREE.TorusGeometry(0.38, 0.055, 12, 48), position: [3.85, -1.32, 1.1], material: 1 },
          { geometry: new THREE.IcosahedronGeometry(0.44, 0), position: [3.65, 2.1, -3.0], material: 2 }
        ];

    floaterDefinitions.forEach((definition, index) => {
      const object = new THREE.Mesh(definition.geometry, floaterMaterials[definition.material]);
      object.position.set(...definition.position);
      object.userData.basePosition = object.position.clone();
      object.userData.baseScale = object.scale.clone();
      object.userData.colorIndex = definition.material;
      object.userData.draggable = true;
      object.userData.floatPhase = index * 1.7;
      scene.add(object);
      floaters.push(object);
    });

    function updateRay(event) {
      const rect = host.getBoundingClientRect();
      pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
    }

    function onPointerMove(event) {
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      pointer.targetX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
      pointer.targetY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));

      updateRay(event);
      const intersections = raycaster.intersectObjects(floaters, false);
      hoveredObject = intersections[0]?.object || null;

      if (draggedObject) {
        const dragPlane = new THREE.Plane(
          dragPlaneNormal,
          -draggedObject.position.z
        );
        if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {
          draggedObject.position.copy(dragPoint.sub(dragOffset));
        }
      }
    }

    function onPointerDown(event) {
      if (!hero || event.button > 0) return;
      if (event.target.closest("a,button,input,select,textarea")) return;
      updateRay(event);
      const intersections = raycaster.intersectObjects(floaters, false);
      const hit = intersections[0]?.object;

      if (hit?.userData.draggable) {
        draggedObject = hit;
        dragStart = { x: event.clientX, y: event.clientY, moved: false };
        const dragPlane = new THREE.Plane(dragPlaneNormal, -hit.position.z);
        if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {
          dragOffset.copy(dragPoint).sub(hit.position);
        }
      } else {
        pulseStartedAt = performance.now();
      }
    }

    function onPointerUp(event) {
      if (!draggedObject || !dragStart) return;
      const distance = Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y);
      if (distance < 7) {
        draggedObject.userData.colorIndex = (draggedObject.userData.colorIndex + 1) % floaterMaterials.length;
        draggedObject.material = floaterMaterials[draggedObject.userData.colorIndex];
        draggedObject.userData.clickPulseAt = performance.now();
      }
      draggedObject = null;
      dragStart = null;
    }

    function onPointerLeave() {
      pointer.targetX = 0;
      pointer.targetY = 0;
      hoveredObject = null;
    }

    hero?.addEventListener("pointermove", onPointerMove, { passive: true });
    hero?.addEventListener("pointerdown", onPointerDown);
    hero?.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });

    const finishForReducedMotion = () => {
      if (!reducedMotion.matches) return;
      fitTree();
      camera.position.set(0, cameraBaseY, cameraEndZ);
      camera.lookAt(cameraTarget);
      tree.rotation.set(0, 0, 0);
      floaters.forEach((object) => object.position.copy(object.userData.basePosition));
    };

    if (reducedMotion.matches) finishForReducedMotion();
    reducedMotion.addEventListener?.("change", finishForReducedMotion);

    return {
      update(time) {
        const elapsed = Math.max(0, (time - startTime) / 1000);
        const pulse = Math.max(0, 1 - (time - pulseStartedAt) / 760);
        const elapsedFrame = Math.max(0, Math.min(0.1, (time - lastFrame) / 1000));
        lastFrame = time;
        const damping = 1 - Math.exp(-4.2 * elapsedFrame);
        pointer.x += (pointer.targetX - pointer.x) * damping;
        pointer.y += (pointer.targetY - pointer.y) * damping;

        scrollDamped += (sceneScroll - scrollDamped) * (1 - Math.exp(-9 * elapsedFrame));
        const approach = smooth(0, 0.8, scrollDamped);
        tree.rotation.y = pointer.x * 0.25 + Math.sin(elapsed * 0.32) * 0.018 + pulse * 0.045;
        // Rotate about the grounded base; vertical movement comes from the camera.
        tree.rotation.x = 0;
        tree.rotation.z = 0;

        floaters.forEach((object) => {
          if (object !== draggedObject) {
            const base = object.userData.basePosition;
            object.position.y = base.y + Math.sin(elapsed * 0.82 + object.userData.floatPhase) * 0.12;
            object.position.x = base.x + Math.cos(elapsed * 0.48 + object.userData.floatPhase) * 0.045;
          }
          const pulseAge = (time - (object.userData.clickPulseAt || -10000)) / 420;
          const clickScale = pulseAge >= 0 && pulseAge < 1 ? 1 + Math.sin(pulseAge * Math.PI) * 0.55 : 1;
          const hoverScale = object === hoveredObject && object !== draggedObject ? 1.18 : 1;
          object.scale.copy(object.userData.baseScale).multiplyScalar(clickScale * hoverScale);
          object.rotation.x += object === draggedObject ? 0 : 0.002;
          object.rotation.y += object === draggedObject ? 0 : 0.004;
        });

        camera.position.x += (pointer.x * (mobile ? 0.37 : 1.30) - camera.position.x) * damping;
        camera.position.y += (cameraBaseY - pointer.y * (mobile ? 0.22 : 0.68) + approach * 0.22 - camera.position.y) * damping;
        const entrance = 1 - smooth(0, 1400, time - modelLoadedAt);
        const targetZ = cameraEndZ + entrance * 0.7 - approach * (mobile ? 2.3 : 3.2) - pulse * 0.25;
        camera.position.z += (targetZ - camera.position.z) * damping;
        camera.lookAt(
          cameraTarget.x + pointer.x * (mobile ? 0.08 : 0.16),
          cameraTarget.y - pointer.y * (mobile ? 0.08 : 0.17) + approach * 0.2,
          cameraTarget.z
        );
      },
      resize() {
        fitTree();
      },
      dispose() {
        disposed = true;
        hero?.removeEventListener("pointermove", onPointerMove);
        hero?.removeEventListener("pointerdown", onPointerDown);
        hero?.removeEventListener("pointerleave", onPointerLeave);
        window.removeEventListener("pointerup", onPointerUp);
        reducedMotion.removeEventListener?.("change", finishForReducedMotion);
      }
    };
  }).then((sceneApi) => {
    if (!sceneApi) {
      host.dataset.treeStatus = "fallback";
      window.dispatchEvent(new CustomEvent("portfolio:home-scene-ready", { detail: { available: false } }));
    }
  }).catch((error) => {
    host.dataset.treeStatus = "fallback";
    console.warn("Home scene initialisation failed.", error);
    window.dispatchEvent(new CustomEvent("portfolio:home-scene-ready", {
      detail: { available: false }
    }));
  });
}
