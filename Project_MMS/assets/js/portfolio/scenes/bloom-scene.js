import { startGrowth, advanceGrowth, growthAt, petalOpening } from "../bloom-growth.js?v=grow-1";
import { mountThreeScene } from "../core/scene-runtime.js";

const host = document.querySelector("[data-scene-host='bloom']");
const readout = document.querySelector("#bloomReadout");
const status = document.querySelector("#bloomSceneStatus");
const STORAGE_KEY = "zhuldyz:emotion-in-bloom:v1";
const MAX_FLOWERS = 300;

const controls = {
  add: document.querySelector("#bloomAdd"),
  smaller: document.querySelector("#bloomSmaller"),
  larger: document.querySelector("#bloomLarger"),
  remove: document.querySelector("#bloomDelete"),
  dayNight: document.querySelector("#bloomDayNight"),
  wind: document.querySelector("#bloomWind"),
  sound: document.querySelector("#bloomSound"),
  reset: document.querySelector("#bloomReset"),
  export: document.querySelector("#bloomExport")
};

if (host) {
  mountThreeScene(host, ({ THREE, scene, camera, renderer, mobile }) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    const flowers = [];
    const particlesCount = mobile ? 30 : 64;
    let selected = null;
    let dragging = false;
    let dayMode = true;
    let windEnabled = true;
    let soundEnabled = false;
    let audioContext = null;
    let flowerSequence = 0;
    const palettes = [
      ["#f5f3ce", "#f5f3ce", "#640011"],
      ["#640011", "#f5f3ce", "#5b5e28"],
      ["#f5f3ce", "#5b5e28", "#640011"],
      ["#5b5e28", "#f5f3ce", "#f5f3ce"],
      ["#f5f3ce", "#f5f3ce", "#5b5e28"],
      ["#f5f3ce", "#640011", "#f5f3ce"]
    ];
    const names = ["Daisy", "Star flower", "Layered bloom", "Wildflower", "Sunflower", "Bell flower"];

    scene.background = new THREE.Color("#5b5e28");
    scene.fog = new THREE.Fog("#5b5e28", 15, 30);
    camera.position.set(0, 7.2, 10.8);
    camera.lookAt(0, 1.05, 0);
    camera.fov = mobile ? 39 : 34;
    camera.updateProjectionMatrix();

    const ambient = new THREE.HemisphereLight("#f5f3ce", "#640011", 2.05);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight("#f5f3ce", 2.4);
    sun.position.set(-4, 8, 5);
    scene.add(sun);

    const fill = new THREE.DirectionalLight("#f5f3ce", 0.9);
    fill.position.set(5, 3, -4);
    scene.add(fill);

    const soilMaterial = new THREE.MeshStandardMaterial({
      color: "#640011",
      roughness: 0.96,
      metalness: 0
    });
    const soil = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), soilMaterial);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = -0.035;
    soil.name = "GardenSoil";
    scene.add(soil);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: "#f5f3ce",
      transparent: true,
      opacity: 0.16
    });
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.1 + i * 0.72, 1.105 + i * 0.72, 80), ringMaterial);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.005 + i * 0.0005, 0);
      ring.scale.set(1.25, 0.72, 1);
      scene.add(ring);
    }

    const particlePositions = new Float32Array(particlesCount * 3);
    const particleSpeeds = [];
    for (let i = 0; i < particlesCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 13;
      particlePositions[i * 3 + 1] = 0.25 + Math.random() * 4.8;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
      particleSpeeds.push(0.15 + Math.random() * 0.35);
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    const particleMaterial = new THREE.PointsMaterial({
      color: "#f5f3ce",
      size: mobile ? 0.055 : 0.065,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    });
    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    const selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.43, 0.47, 48),
      new THREE.MeshBasicMaterial({ color: "#f5f3ce", transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.y = 0.035;
    selectionRing.visible = false;
    scene.add(selectionRing);

    function playBloomSound() {
      if (!soundEnabled) return;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioContext ||= new AudioContextClass();
        if (audioContext.state === "suspended") audioContext.resume();
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(520 + Math.random() * 260, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(760, audioContext.currentTime + 0.18);
        gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.055, audioContext.currentTime + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.42);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.44);
      } catch (error) {
        console.warn("Bloom sound could not start.", error);
      }
    }

    // Stage transforms live below the editable group. Resizing or dragging
    // the plant never changes the time or the location of its roots.
    const pose = new THREE.Object3D();
    const closedBud = new THREE.Color("#82843d");
    const adult = growthAt(Infinity);

    function poseFlower(group, stage) {
      const { stem, leaves, head, petals, center, heart, type } = group.userData;
      const tip = .015 + stage.stem * 1.005;
      const root = soil.position.y / group.scale.y;
      const thickness = .48 + .52 * stage.stem;
      stem.scale.set(thickness, tip - root, thickness);
      stem.position.y = (tip + root) / 2;
      head.position.y = tip;
      head.visible = stage.bud > 0;

      // The local origin of each leaf is its joint with the stem.
      for (let i = 0; i < leaves.length; i++) {
        const leaf = leaves[i];
        const amount = i ? stage.upperLeaf : stage.lowerLeaf;
        leaf.visible = amount > 0;
        leaf.scale.set(.18 * amount, .038 * amount, .092 * amount);
        leaf.rotation.z = 1.24 - 1.55 * amount + .14 * Math.sin(amount * Math.PI);
      }
      if (!head.visible) return;

      // The green bud becomes the central disk as the petals peel away.
      const radius = type === 4 ? .14 : .115;
      const swell = stage.bud * (1 + .17 * Math.sin(stage.bloom * Math.PI));
      const height = radius * swell * (1.44 - .44 * stage.center);
      center.material.color.copy(closedBud).lerp(heart, stage.center);
      center.scale.set(radius * swell, height, radius * swell);
      center.position.y = height * (.8 - .52 * stage.center);

      const unfurl = stage.bud * (.48 + .52 * stage.bloom);
      const length = type === 4 ? .21 : .19;
      const width = Math.min(.145, 1.25 / petals.count);
      for (let i = 0; i < petals.count; i++) {
        const angle = 2 * Math.PI * i / petals.count;
        const open = petalOpening(stage.bloom, i, petals.count);
        const lift = (1 - open) * 1.57 + .075 + (i % 2) * .09 - .24 * Math.sin(Math.PI * open);
        // Rotate about the base, not the petal centre, so it stays attached.
        const reach = length * unfurl;
        const radial = (.092 - .06 * open) * stage.bud + reach * Math.cos(lift);
        pose.position.set(radial * Math.cos(angle), reach * Math.sin(lift), radial * Math.sin(angle));
        pose.rotation.set(0, -angle, lift, "YZX");
        pose.scale.set(reach, .055 * unfurl, width * unfurl);
        pose.updateMatrix();
        petals.setMatrixAt(i, pose.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    }

    function createFlower(x, z, type = flowerSequence % names.length, scale = 1, rotation = 0, seed = Math.random() * 6.28) {
      const group = new THREE.Group();
      const flowerScale = Math.max(0.55, Math.min(1.85, scale));
      const palette = palettes[type];
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(.026, .052, 1, mobile ? 6 : 9),
        new THREE.MeshStandardMaterial({ color: "#5b5e28", roughness: .8 })
      );
      group.add(stem);
      const leafGeometry = new THREE.SphereGeometry(1, mobile ? 7 : 10, mobile ? 5 : 7);
      leafGeometry.translate(1, 0, 0);
      const leafMaterial = new THREE.MeshStandardMaterial({ color: "#5b5e28", roughness: .72 });
      const leaves = [0, 1].map(i => {
        const leaf = new THREE.Mesh(leafGeometry, leafMaterial);
        leaf.position.y = i ? .55 : .32;
        leaf.rotation.order = "YZX";
        leaf.rotation.y = i ? -.36 : Math.PI + .25;
        group.add(leaf);
        return leaf;
      });
      const head = new THREE.Group();
      group.add(head);
      const petalCount = type === 1 ? 10 : type === 4 ? 16 : type === 2 ? 12 : 8;
      // A single draw per corolla, even when the petals open individually.
      const petals = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, mobile ? 7 : 10, mobile ? 5 : 8),
        new THREE.MeshStandardMaterial({ roughness: .46 }),
        petalCount
      );
      const tint = new THREE.Color();
      for (let i = 0; i < petalCount; i++) petals.setColorAt(i, tint.set(palette[i % 2]));
      // The closed bud is much smaller than the opened flower.
      petals.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .56);
      const center = new THREE.Mesh(
        new THREE.SphereGeometry(1, mobile ? 8 : 12, mobile ? 6 : 9),
        new THREE.MeshStandardMaterial({ roughness: .5 })
      );
      head.add(petals, center);
      group.position.set(x, 0, z);
      group.rotation.y = rotation;
      group.scale.setScalar(flowerScale);
      Object.assign(group.userData, {
        flowerId: ++flowerSequence, type, scale: flowerScale, seed, stem, leaves, head, petals, center,
        heart: new THREE.Color(palette[2]), sway: .02 + (seed % .06)
      });
      poseFlower(group, adult);
      flowers.push(group);
      scene.add(group);
      return group;
    }

    function plantFlower(x, z) {
      const flower = createFlower(x, z);
      if (!reducedMotion.matches) {
        flower.userData.growth = startGrowth();
        poseFlower(flower, growthAt(0));
      }
      setSelection(flower);
      saveGarden();
      playBloomSound();
      if (status) status.textContent = "THE GARDEN IS READY";
    }

    // The shared runtime pauses its animation loop for reduced motion.
    function renderStill() {
      if (reducedMotion.matches) renderer.render(scene, camera);
    }

    function finishGrowth() {
      if (!reducedMotion.matches) return;
      for (const flower of flowers) {
        if (!flower.userData.growth) continue;
        poseFlower(flower, adult);
        flower.userData.growth = null;
      }
      renderStill();
    }

    function serializeGarden() {
      return {
        version: 1,
        flowers: flowers.slice(-MAX_FLOWERS).map(group => ({
          x: Math.max(0, Math.min(1, group.position.x / 8 + 0.5)),
          y: Math.max(0, Math.min(1, group.position.z / 5 + 0.5)),
          type: group.userData.type,
          size: Math.max(12, Math.min(64, group.userData.scale * 25)),
          rotation: group.rotation.y,
          seed: group.userData.seed
        }))
      };
    }

    function saveGarden() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeGarden()));
      } catch (error) {
        if (readout) readout.textContent = "GARDEN ACTIVE / STORAGE UNAVAILABLE";
      }
    }

    function updateControls() {
      const hasSelection = Boolean(selected);
      controls.smaller.disabled = !hasSelection;
      controls.larger.disabled = !hasSelection;
      controls.remove.disabled = !hasSelection;
      if (readout) {
        readout.textContent = hasSelection
          ? names[selected.userData.type] + " SELECTED / " + flowers.length + " BLOOMS"
          : flowers.length + " BLOOMS / SELECT A FLOWER TO EDIT";
      }
    }

    function loadGarden() {
      let hasStoredGarden = false;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const state = JSON.parse(raw);
          if (state?.version === 1 && Array.isArray(state.flowers)) {
            hasStoredGarden = true;
            state.flowers.slice(0, MAX_FLOWERS).forEach(item => {
              if (!Number.isFinite(item.x) || !Number.isFinite(item.y)) return;
              createFlower(
                (Math.max(0, Math.min(1, item.x)) - 0.5) * 8,
                (Math.max(0, Math.min(1, item.y)) - 0.5) * 5,
                Number.isInteger(item.type) ? Math.max(0, Math.min(5, item.type)) : 0,
                Number.isFinite(item.size) ? item.size / 25 : 1,
                Number.isFinite(item.rotation) ? item.rotation : 0,
                Number.isFinite(item.seed) ? item.seed : Math.random() * 6.28
              );
            });
          }
        }
      } catch (error) {
        try { window.localStorage.removeItem(STORAGE_KEY); } catch (storageError) {}
      }

      if (!hasStoredGarden) {
        createFlower(-2.8, -0.8, 0, 1.15, 0, 0.4);
        createFlower(-1.5, 0.9, 2, 0.9, 0.2, 1.3);
        createFlower(0.1, -1.1, 4, 1.28, 0.4, 2.2);
        createFlower(1.7, 0.75, 3, 0.95, -0.15, 3.1);
        createFlower(3.0, -0.45, 1, 1.05, 0.1, 4.2);
        saveGarden();
      }
      updateControls();
    }

    function setSelection(group) {
      selected = group;
      selectionRing.visible = Boolean(group);
      if (group) {
        selectionRing.position.set(group.position.x, .035, group.position.z);
        selectionRing.scale.setScalar(group.userData.scale * 1.25);
      }
      renderStill();
      updateControls();
    }

    function eventToRay(event) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
    }

    function selectedFromHit(object) {
      let current = object;
      while (current && !current.userData.flowerId) current = current.parent;
      return current || null;
    }

    function onPointerDown(event) {
      if (event.button !== undefined && event.button !== 0) return;
      eventToRay(event);
      const hit = raycaster.intersectObjects(flowers, true).find(({ object }) =>
        object.visible && object.parent.visible
      );
      const hitFlower = hit && selectedFromHit(hit.object);

      if (hitFlower) {
        setSelection(hitFlower);
        dragging = true;
        renderer.domElement.setPointerCapture?.(event.pointerId);
        return;
      }

      const groundHits = raycaster.intersectObject(soil, false);
      if (groundHits.length) {
        const point = groundHits[0].point;
        plantFlower(Math.max(-6.7, Math.min(6.7, point.x)), Math.max(-4.1, Math.min(4.1, point.z)));
      } else {
        setSelection(null);
      }
    }

    function onPointerMove(event) {
      if (!dragging || !selected) return;
      eventToRay(event);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        selected.position.x = Math.max(-6.7, Math.min(6.7, hitPoint.x));
        selected.position.z = Math.max(-4.1, Math.min(4.1, hitPoint.z));
        selectionRing.position.x = selected.position.x;
        selectionRing.position.z = selected.position.z;
        renderStill();
      }
    }

    function finishDrag() {
      if (!dragging) return;
      dragging = false;
      saveGarden();
    }

    function addRandomFlower() {
      // Keep the new sprout in view on narrow screens and clear of older blooms.
      const p = new THREE.Vector3();
      let bestX = 0, bestZ = 0, clearance = -Infinity;
      for (let attempt = 0; attempt < 12; attempt++) {
        const z = (Math.random() - .5) * 4.9;
        const halfWidth = (camera.position.z - z) * Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
        const x = (Math.random() * 2 - 1) * Math.min(4, halfWidth * .8);
        p.set(x, 0, z).project(camera);
        let space = Infinity;
        for (const other of flowers) {
          const distance = Math.hypot(x - other.position.x, z - other.position.z);
          space = Math.min(space, distance - .5 * other.userData.scale);
        }
        if (Math.abs(p.y) < .9 && space > clearance) {
          bestX = x;
          bestZ = z;
          clearance = space;
          if (space > .65) break;
        }
      }
      plantFlower(bestX, bestZ);
    }

    function disposeFlower(group) {
      scene.remove(group);
      group.userData.petals.dispose();
      group.traverse(part => {
        if (!part.isMesh || part === group.userData.leaves[1]) return;
        part.geometry.dispose();
        part.material.dispose();
      });
    }

    function removeSelected() {
      if (!selected) return;
      const index = flowers.indexOf(selected);
      if (index >= 0) flowers.splice(index, 1);
      disposeFlower(selected);
      setSelection(null);
      saveGarden();
    }

    function resizeSelected(factor) {
      if (!selected) return;
      selected.userData.scale = Math.max(0.55, Math.min(1.85, selected.userData.scale * factor));
      selected.scale.setScalar(selected.userData.scale);
      const { growth } = selected.userData;
      poseFlower(selected, growth ? growthAt(growth.elapsed) : adult);
      selectionRing.scale.setScalar(selected.userData.scale * 1.25);
      renderStill();
      saveGarden();
      updateControls();
    }

    function resetGarden() {
      flowers.forEach(disposeFlower);
      flowers.length = 0;
      setSelection(null);
      saveGarden();
      if (status) status.textContent = "EMPTY GARDEN / READY TO GROW";
    }

    function setDayMode(isDay) {
      dayMode = isDay;
      const background = isDay ? "#5b5e28" : "#640011";
      scene.background.set(background);
      scene.fog.color.set(background);
      ambient.intensity = isDay ? 2.05 : 0.72;
      sun.intensity = isDay ? 2.4 : 0.28;
      fill.intensity = isDay ? 0.9 : 0.38;
      soilMaterial.color.set(isDay ? "#640011" : "#5b5e28");
      controls.dayNight.textContent = isDay ? "Switch to Night" : "Switch to Day";
      renderStill();
    }

    function exportGarden() {
      renderer.render(scene, camera);
      renderer.domElement.toBlob(blob => {
        if (!blob) {
          if (status) status.textContent = "PNG EXPORT UNAVAILABLE";
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "emotion-in-bloom-3d.png";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1200);
        if (status) status.textContent = "GARDEN EXPORTED / PNG";
      }, "image/png");
    }

    controls.add.addEventListener("click", addRandomFlower);
    controls.smaller.addEventListener("click", () => resizeSelected(0.88));
    controls.larger.addEventListener("click", () => resizeSelected(1.14));
    controls.remove.addEventListener("click", removeSelected);
    controls.dayNight.addEventListener("click", () => setDayMode(!dayMode));
    controls.wind.addEventListener("click", () => {
      windEnabled = !windEnabled;
      controls.wind.textContent = windEnabled ? "Wind: On" : "Wind: Off";
      controls.wind.setAttribute("aria-pressed", String(windEnabled));
    });
    controls.sound.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      controls.sound.textContent = soundEnabled ? "Sound FX: On" : "Sound FX: Off";
      controls.sound.setAttribute("aria-pressed", String(soundEnabled));
      if (soundEnabled) playBloomSound();
    });
    controls.reset.addEventListener("click", resetGarden);
    controls.export.addEventListener("click", exportGarden);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", finishDrag);
    renderer.domElement.addEventListener("pointercancel", finishDrag);

    reducedMotion.addEventListener("change", finishGrowth);
    loadGarden();

    if (status) status.textContent = "THE GARDEN IS READY";
    setDayMode(true);

    return {
      update(time) {
        const seconds = time * 0.001;
        flowers.forEach(group => {
          const { head, growth } = group.userData;
          if (growth) {
            const growing = advanceGrowth(growth, time);
            poseFlower(group, growing ? growthAt(growth.elapsed) : adult);
            if (!growing) group.userData.growth = null;
          }
          const amount = windEnabled && !reducedMotion.matches ? group.userData.sway : 0.012;
          head.rotation.z = Math.sin(seconds * 0.75 + group.userData.seed) * amount;
          head.rotation.x = Math.cos(seconds * 0.55 + group.userData.seed) * amount * 0.6;
        });

        const positions = particleGeometry.attributes.position.array;
        for (let i = 0; i < particlesCount; i++) {
          const offset = i * 3;
          positions[offset + 1] += particleSpeeds[i] * 0.004;
          positions[offset] += windEnabled ? Math.sin(seconds + i) * 0.001 : 0;
          if (positions[offset + 1] > 5.5) {
            positions[offset + 1] = 0.25;
            positions[offset] = (Math.random() - 0.5) * 13;
          }
        }
        particleGeometry.attributes.position.needsUpdate = true;

        if (selected) {
          selectionRing.position.x = selected.position.x;
          selectionRing.position.z = selected.position.z;
          selectionRing.rotation.z = Math.sin(seconds * 0.4) * 0.05;
        }
      },
      dispose() {
        reducedMotion.removeEventListener("change", finishGrowth);
        flowers.forEach(group => group.userData.petals.dispose());
        controls.add.removeEventListener("click", addRandomFlower);
        controls.smaller.replaceWith(controls.smaller.cloneNode(true));
        controls.larger.replaceWith(controls.larger.cloneNode(true));
        controls.remove.replaceWith(controls.remove.cloneNode(true));
        controls.dayNight.replaceWith(controls.dayNight.cloneNode(true));
        controls.wind.replaceWith(controls.wind.cloneNode(true));
        controls.sound.replaceWith(controls.sound.cloneNode(true));
        controls.reset.replaceWith(controls.reset.cloneNode(true));
        controls.export.replaceWith(controls.export.cloneNode(true));
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("pointerup", finishDrag);
        renderer.domElement.removeEventListener("pointercancel", finishDrag);
        audioContext?.close();
      }
    };
  }).then(sceneApi => {
    if (!sceneApi && status) {
      status.textContent = "WEBGL UNAVAILABLE / RETURN TO HOME FOR THE 2D GARDEN";
      host.classList.add("bloom-stage-fallback");
    }
  }).catch(error => {
    console.warn("Emotion in Bloom 3D scene failed.", error);
    if (status) status.textContent = "3D UNAVAILABLE / RETURN TO HOME FOR THE 2D GARDEN";
  });
}
