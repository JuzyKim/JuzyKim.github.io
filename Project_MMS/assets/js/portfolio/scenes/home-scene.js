import { cameraZ as cameraEndZ, verticalFov, frameHeight, panRange, liftRange, frameWillow } from "./willow-camera.js?v=crimson-1";
import { mountThreeScene } from "../core/scene-runtime.js?v=trackpad-2";
import { bindLeaves, attachLens, meadowBrush } from "./willow-light.js?v=scroll-3";
import { sunlight } from "./terrain.js?v=scroll-3";
import { createLandscape } from "./willow-landscape.js?v=scroll-3";

const host = document.querySelector("[data-scene-host='home']");
const hero = document.querySelector(".s-home .hero");

// Keep the entire transition, including the live canvas, on one scroll timeline.
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let sceneScroll = 0;
let lastScroll = -Infinity;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (min, max, value) => {
  const t = clamp01((value - min) / (max - min));
  return t * t * (3 - 2 * t);
};
if (hero) {
  const header = document.querySelector(".bar");
  const title = document.querySelector("#homeTitle");
  const scrollTimeline = CSS.supports("animation-timeline: scroll(root block)") &&
    CSS.supports("animation-range: 0px 100px");
  let height, start;

  function syncScroll(measuring = false) {
    const progress = motionPreference.matches ? 0 : clamp01((scrollY - start) / height);
    if (!measuring && progress === sceneScroll) return;
    sceneScroll = progress;
    if (!measuring) lastScroll = performance.now();
    // The compositor handles the entire transition on supported browsers.
    if (scrollTimeline) return;
    hero.style.setProperty("--scene-travel", progress * height * .48 + "px");
    hero.style.setProperty("--scene-fade", String(1 - smooth(.24, .98, progress)));
    hero.style.setProperty("--caption-fade", String(1 - smooth(.06, .54, progress)));
    hero.style.setProperty("--poster-zoom", String(1 + smooth(0, .9, progress) * .22));
    const enter = motionPreference.matches ? 1 : smooth(0, .63, progress);
    title.style.transform = enter === 1 ? "" : `translateY(${20 * (1 - enter)}px)`;
    title.style.opacity = enter === 1 ? "" : String(.35 + enter * .65);
  }

  function measure() {
    const bar = header?.getBoundingClientRect().height || 48;
    hero.style.setProperty("--home-header-height", bar + "px");
    const rect = hero.getBoundingClientRect();
    height = Math.max(1, rect.height);
    hero.parentElement.style.setProperty("--scene-height", height + "px");
    start = rect.top + scrollY - bar;
    syncScroll(true);
  }
  measure();
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    if (header) observer.observe(header);
  } else window.addEventListener("resize", measure);
  window.addEventListener("scroll", () => syncScroll(), { passive: true });
  motionPreference.addEventListener?.("change", measure);
  window.addEventListener("pageshow", measure);
}

if (host && hero) {
  const mountLandscape = createLandscape(hero);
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

    camera.fov = verticalFov;
    let cameraBaseY = frameWillow(camera);
    const cameraTarget = new THREE.Vector3(0, cameraBaseY, 0);
    let modelLoadedAt = -10000;
    camera.position.set(0, cameraBaseY, cameraEndZ);
    camera.lookAt(cameraTarget);

    scene.fog = new THREE.FogExp2("#1c1028", .022);
    // Light from high on the right, slightly behind the canopy. Its direction
    // stays fixed in world space as the camera pans around the tree.
    scene.add(new THREE.HemisphereLight("#bcaadf", "#491625", .29));
    const keyLight = new THREE.DirectionalLight("#ffe5b4", 2.05);
    keyLight.position.set(...sunlight).multiplyScalar(1.65);
    keyLight.castShadow = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const shadow = keyLight.shadow;
    const resolution = mobile ? 768 : 1536;
    shadow.mapSize.set(resolution, resolution);
    Object.assign(shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 35 });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = -.00045;
    shadow.normalBias = .021;
    shadow.radius = mobile ? 3 : 5;
    shadow.intensity = .96;
    // Only the rooted forms cast shadows. Cache their map through camera
    // motion and the small, local leaf movements from the pointer.
    shadow.autoUpdate = false;
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight("#8d8fc2", .14);
    fillLight.position.set(-1.8, 2.2, 5.3);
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
    let entranceDistance = 0;
    let slowFrames = 0;
    let lighterScene = false;
    let sceneWidth, sceneHeight;

    function fitResolution() {
      // Bound fill cost on high-density displays. Keep the same CSS size and framing.
      const budget = lighterScene ? (mobile ? 460000 : 1050000) : (mobile ? 750000 : 1850000);
      const ratio = Math.min(window.devicePixelRatio || 1, mobile ? 1.35 : 1.5,
        Math.sqrt(budget / (sceneWidth * sceneHeight)));
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    }

    let actualHeight = 1;

    const tulips = createTulips(THREE);
    scene.add(...tulips);

    const landscape = mountLandscape(THREE, scene, meadowBrush);
    const crownHeight = { value: 1 };
    const detachLens = attachLens(scene, renderer);

    function fitTree() {
      const level = frameWillow(camera);
      camera.position.y += level - cameraBaseY;
      cameraBaseY = level;
      cameraTarget.y = level;
      if (!proportions) return;
      const slope = frameHeight / 2;
      const aspect = camera.aspect;
      const margin = aspect < 1.15 ? 1.06 : 1.01;
      const fitVertical = 2 * slope * cameraEndZ * margin /
        (1 + slope * proportions.z * margin);
      const fitHorizontal = 2 * slope * cameraEndZ * aspect * margin /
        (proportions.x + slope * aspect * proportions.z * margin);
      actualHeight = Math.min(fitVertical, fitHorizontal);
      crownHeight.value = actualHeight;
      shadow.needsUpdate = true;
      tree.scale.setScalar(actualHeight);
      tree.position.y = -actualHeight / 2 - .055;
      // The lowest trunk vertices sit slightly below the crest, even as the crown sways.
      landscape.fit(tree.position.y + actualHeight * .024, aspect, cameraEndZ, cameraBaseY, slope);
      // Keep the tulips between the branches and the two near lights.
      const spacing = Math.min(1.09, Math.max(Math.min(.79, aspect * .47), aspect / 2.74));
      tulips.forEach((form, index) => {
        form.scale.setScalar(Math.min(1, aspect / 1.8));
        form.position.x = (index ? 5 : -5.3) * spacing;
        form.position.y = landscape.heightAt(form.position.x, form.position.z) - .018;
        form.visible = aspect > 1.32;
      });
      // The lower viewpoint brings the right plinth in front of the ring.
      // Move the ring into the open strip above it on narrower screens.
      const side = Math.min(1, aspect / 1.96);
      floaters.forEach((item, index) => {
        const [x, y] = floaterDefinitions[index].position;
        const base = item.userData.basePosition;
        const span = (cameraEndZ - base.z) * 2 * slope;
        const portrait = aspect < 1.32;
        base.x = mobile ? x : x * side;
        base.y = y;
        // Keep portrait framing consistent when resizing the window.
        item.visible = !portrait || index !== 2;
        let size = 1;
        if (portrait && index === 0) {
          base.x = -.34 * span * aspect;
          base.y = base.z * level / cameraEndZ + span * .28;
          size = mobile ? 1 : .43;
        }
        if (index === 1) {
          const narrow = aspect < 1.78;
          base.x = span * aspect * (narrow ? .388 : .365);
          const drop = portrait ? .175 : narrow ? .077 : .304;
          base.y = base.z * level / cameraEndZ - span * drop;
          if (!mobile && narrow) size = portrait ? .41 : .64;
        }
        item.userData.baseScale.setScalar(size);
        item.scale.copy(item.userData.baseScale);
        if (item !== draggedObject) item.position.copy(base);
      });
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
      model.traverse(part => {
        if (!part.isMesh) return;
        part.castShadow = true;
        part.receiveShadow = true;
      });
      bindLeaves(model, crownHeight);
      normalized.add(model);
      fitTree();
      modelLoadedAt = performance.now();
      entranceDistance = reducedMotion.matches ? 0 : (1 - sceneScroll) * 0.7;
      camera.position.z = cameraEndZ + entranceDistance;
      // Let the runtime submit a single first frame, with its usual GPU fence.
      // Retain the preview until that frame has actually been drawn.
      const afterRender = scene.onAfterRender;
      scene.onAfterRender = function (...args) {
        scene.onAfterRender = afterRender;
        afterRender.apply(this, args);
        host.dataset.treeStatus = "ready";
        window.dispatchEvent(new CustomEvent("portfolio:authored-tree-ready", {
          detail: { available: true, url: treeAssetUrl }
        }));
        window.dispatchEvent(new CustomEvent("portfolio:home-scene-ready", {
          detail: { available: true }
        }));
      };
      if (reducedMotion.matches) renderer.render(scene, camera);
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
          { geometry: new THREE.IcosahedronGeometry(0.44, 0), position: [3.65, 2.62, -3.0], material: 2 }
        ];

    floaterDefinitions.forEach((definition, index) => {
      const object = new THREE.Mesh(definition.geometry, floaterMaterials[definition.material]);
      object.position.set(...definition.position);
      if (!mobile && definition.geometry.type === "TorusGeometry") {
        object.rotation.set(1.06, -.51, 0);
      }
      object.userData.basePosition = object.position.clone();
      object.userData.baseScale = object.scale.clone();
      object.userData.colorIndex = definition.material;
      object.userData.draggable = true;
      object.userData.floatPhase = index * 1.7;
      scene.add(object);
      floaters.push(object);
    });

    function updateRay(event) {
      const rect = renderer.domElement.getBoundingClientRect();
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
      hoveredObject = intersections.find(hit => hit.object.visible)?.object || null;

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
      const hit = intersections.find(entry => entry.object.visible)?.object;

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

    function cancelDrag() {
      draggedObject = dragStart = null;
      onPointerLeave();
    }

    hero?.addEventListener("pointermove", onPointerMove, { passive: true });
    hero?.addEventListener("pointerdown", onPointerDown);
    hero?.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    hero.addEventListener("pointercancel", cancelDrag);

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
      limitQueuedFrames: true,
      update(time) {
        if (!proportions) return false;
        const interval = time - lastFrame;
        // The scroll zoom runs independently at display speed. Leave some
        // GPU time for compositing during a swipe, without pausing the scene.
        if (!draggedObject && time - lastScroll < 100 && interval < 32) return false;
        if (!lighterScene && time - modelLoadedAt > 800) {
          // Ignore an isolated hitch or a tab returning from the background.
          slowFrames = interval > 42 ? slowFrames + 1 : 0;
          if (slowFrames >= 6) {
            lighterScene = true;
            landscape.simplifyGrass();
            fitResolution();
          }
        }
        const elapsed = Math.max(0, (time - startTime) / 1000);
        landscape.update(elapsed);
        const pulse = Math.max(0, 1 - (time - pulseStartedAt) / 760);
        const elapsedFrame = Math.max(0, Math.min(0.1, (time - lastFrame) / 1000));
        lastFrame = time;
        const damping = 1 - Math.exp(-4.2 * elapsedFrame);
        pointer.x += (pointer.targetX - pointer.x) * damping;
        pointer.y += (pointer.targetY - pointer.y) * damping;

        tree.rotation.y = pointer.x * 0.095 + Math.sin(elapsed * 0.32) * 0.018 + pulse * 0.045;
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
          object.rotation.x += object === draggedObject ? 0 : .12 * elapsedFrame;
          object.rotation.y += object === draggedObject ? 0 : .24 * elapsedFrame;
        });

        camera.position.x += (pointer.x * (mobile ? .34 : panRange) - camera.position.x) * damping;
        camera.position.y += (cameraBaseY - pointer.y * (mobile ? .16 : liftRange) - camera.position.y) * damping;
        const entrance = 1 - smooth(0, 1400, time - modelLoadedAt);
        const targetZ = cameraEndZ + entrance * entranceDistance - pulse * 0.25;
        camera.position.z += (targetZ - camera.position.z) * damping;
        camera.lookAt(
          cameraTarget.x + pointer.x * (mobile ? .05 : .09),
          cameraTarget.y - pointer.y * (mobile ? .045 : .075),
          cameraTarget.z
        );
      },
      resize({ width, height }) {
        sceneWidth = width;
        sceneHeight = height;
        fitResolution();
        fitTree();
      },
      dispose() {
        disposed = true;
        detachLens();
        shadow.dispose();
        landscape.dispose();
        hero?.removeEventListener("pointermove", onPointerMove);
        hero?.removeEventListener("pointerdown", onPointerDown);
        hero?.removeEventListener("pointerleave", onPointerLeave);
        window.removeEventListener("pointerup", onPointerUp);
        hero.removeEventListener("pointercancel", cancelDrag);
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

function createTulips(THREE) {
  // Sample a curved sheet from its centre vein to either edge. The two
  // flowers share the same geometry, including the inner whorl of petals.
  function sheet(sample) {
    const points = [], faces = [];
    const rows = 12, columns = 10;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        points.push(...sample(2*i/columns - 1, j/rows));
        if (i && j) {
          const a = j*(columns + 1) + i, b = a - columns - 1;
          faces.push(b-1, b, a, b-1, a, a-1);
        }
      }
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    mesh.setIndex(faces);
    mesh.computeVertexNormals();
    return mesh;
  }

  const petal = sheet((u, v) => {
    const theta = u * 1.18 * (1 - .80 * v**4);
    const radius = .035 + .40 * Math.sin(v * 2.72)**.73 + .065 * v**5 + .024 * u**2;
    return [radius*Math.sin(theta), v*(.95 - .18*u**2), radius*Math.cos(theta)];
  });
  const leaf = sheet((u, v) => {
    const width = Math.sin(Math.PI * v)**.82;
    return [.61*v, .50*v**1.75 + .055*Math.abs(u)*width, u*.16*width - .13*v];
  });
  const satin = (color) => new THREE.MeshStandardMaterial({
    color, side: THREE.DoubleSide, roughness: .64, metalness: .12
  });
  const ivory = satin('#d6ae77');
  const honey = satin('#d9b074');
  const olive = satin('#888141');
  const plinth = new THREE.MeshStandardMaterial({color: '#640011', roughness: .87});
  const base = new THREE.CylinderGeometry(.65, .72, .22, 40);
  const stem = new THREE.CylinderGeometry(.034, .052, 1, 10);

  function tulip(x, z, height, tilt) {
    const plant = new THREE.Group();
    plant.position.set(x, -2.6, z);
    const foot = new THREE.Mesh(base, plinth);
    foot.position.y = .11;
    const stalk = new THREE.Mesh(stem, olive);
    stalk.scale.y = height;
    stalk.position.y = .22 + height/2;
    plant.add(foot, stalk);
    for (const side of [-1,1]) {
      const blade = new THREE.Mesh(leaf, olive);
      const inner = side * tilt < 0;
      blade.scale.set(side * (inner ? .94 : .75), inner ? 1.1 : .89, 1);
      blade.position.y = .22 + height * (inner ? .24 : .09);
      blade.rotation.y = side * .25;
      plant.add(blade);
    }
    const bloom = new THREE.Group();
    bloom.position.y = .18 + height;
    bloom.rotation.set(.10, tilt * 2.3, tilt);
    for (let i = 0; i < 6; i++) {
      const inner = i % 2 === 1;
      const cup = new THREE.Mesh(petal, inner ? honey : ivory);
      cup.rotation.y = i * Math.PI / 3;
      if (inner) cup.scale.set(.78, 1.09, .78);
      bloom.add(cup);
    }
    plant.add(bloom);
    plant.traverse(part => { if (part.isMesh) part.castShadow = true; });
    return plant;
  }

  return [tulip(-5.3, -3.7, .88, -.15), tulip(5, -3.1, .67, .19)];
}
