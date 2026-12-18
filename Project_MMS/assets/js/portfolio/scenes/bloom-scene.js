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

    function createFlower(x, z, type = flowerSequence % names.length, scale = 1, rotation = 0, seed = Math.random() * 6.28) {
      const group = new THREE.Group();
      const flowerScale = Math.max(0.55, Math.min(1.85, scale));
      const palette = palettes[type % palettes.length];
      const stemMaterial = new THREE.MeshStandardMaterial({ color: "#5b5e28", roughness: 0.8 });
      const leafMaterial = new THREE.MeshStandardMaterial({ color: "#5b5e28", roughness: 0.72 });
      const petalMaterials = [
        new THREE.MeshStandardMaterial({ color: palette[0], roughness: 0.48 }),
        new THREE.MeshStandardMaterial({ color: palette[1], roughness: 0.42 })
      ];
      const centerMaterial = new THREE.MeshStandardMaterial({ color: palette[2], roughness: 0.5 });

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.98, mobile ? 6 : 9), stemMaterial);
      stem.position.y = 0.48;
      group.add(stem);

      const leafGeometry = new THREE.SphereGeometry(0.16, mobile ? 7 : 10, mobile ? 5 : 7);
      [-1, 1].forEach((side, index) => {
        const leaf = new THREE.Mesh(leafGeometry, leafMaterial);
        leaf.position.set(side * 0.12, 0.37 + index * 0.15, 0.02);
        leaf.scale.set(1.45, 0.24, 0.62);
        leaf.rotation.z = side * -0.42;
        group.add(leaf);
      });

      const head = new THREE.Group();
      head.position.y = 1.02;
      group.add(head);

      const petalCount = type === 1 ? 10 : type === 4 ? 16 : type === 2 ? 12 : 8;
      const petalGeometry = new THREE.SphereGeometry(1, mobile ? 7 : 10, mobile ? 5 : 8);
      for (let i = 0; i < petalCount; i++) {
        const angle = (i / petalCount) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeometry, petalMaterials[i % 2]);
        petal.position.set(Math.cos(angle) * 0.2, 0, Math.sin(angle) * 0.2);
        petal.scale.set(0.15, 0.075, type === 4 ? 0.38 : 0.32);
        petal.rotation.y = -angle;
        head.add(petal);
      }

      const center = new THREE.Mesh(
        new THREE.SphereGeometry(type === 4 ? 0.14 : 0.115, mobile ? 8 : 12, mobile ? 6 : 9),
        centerMaterial
      );
      center.position.y = 0.035;
      head.add(center);

      group.position.set(x, 0, z);
      group.rotation.y = rotation;
      group.scale.setScalar(flowerScale);
      group.userData.flowerId = ++flowerSequence;
      group.userData.type = type;
      group.userData.scale = flowerScale;
      group.userData.seed = seed;
      group.userData.head = head;
      group.userData.materials = [...petalMaterials, centerMaterial, stemMaterial, leafMaterial];
      group.userData.sway = 0.02 + (seed % 0.06);

      flowers.push(group);
      scene.add(group);
      return group;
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
      if (group) selectionRing.scale.setScalar(group.userData.scale * 1.25);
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
      const meshes = flowers.flatMap(group => group.children.flatMap(child => child.children ? [child, ...child.children] : [child]));
      const hits = raycaster.intersectObjects(meshes, true);
      const hitFlower = hits.length ? selectedFromHit(hits[0].object) : null;

      if (hitFlower) {
        setSelection(hitFlower);
        dragging = true;
        renderer.domElement.setPointerCapture?.(event.pointerId);
        return;
      }

      const groundHits = raycaster.intersectObject(soil, false);
      if (groundHits.length) {
        const point = groundHits[0].point;
        const flower = createFlower(point.x, point.z, flowerSequence % names.length);
        flower.position.x = Math.max(-6.7, Math.min(6.7, flower.position.x));
        flower.position.z = Math.max(-4.1, Math.min(4.1, flower.position.z));
        setSelection(flower);
        saveGarden();
        playBloomSound();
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
      }
    }

    function finishDrag() {
      if (!dragging) return;
      dragging = false;
      saveGarden();
    }

    function addRandomFlower() {
      const x = (Math.random() - 0.5) * 8.6;
      const z = (Math.random() - 0.5) * 5.2;
      const flower = createFlower(x, z);
      setSelection(flower);
      saveGarden();
      playBloomSound();
    }

    function removeSelected() {
      if (!selected) return;
      const index = flowers.indexOf(selected);
      if (index >= 0) flowers.splice(index, 1);
      scene.remove(selected);
      selected.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const list = Array.isArray(object.material) ? object.material : [object.material];
          list.forEach(material => material.dispose());
        }
      });
      setSelection(null);
      saveGarden();
    }

    function resizeSelected(factor) {
      if (!selected) return;
      selected.userData.scale = Math.max(0.55, Math.min(1.85, selected.userData.scale * factor));
      selected.scale.setScalar(selected.userData.scale);
      selectionRing.scale.setScalar(selected.userData.scale * 1.25);
      saveGarden();
      updateControls();
    }

    function resetGarden() {
      flowers.slice().forEach(group => {
        scene.remove(group);
        group.traverse(object => {
          if (object.geometry) object.geometry.dispose();
          if (object.material) {
            const list = Array.isArray(object.material) ? object.material : [object.material];
            list.forEach(material => material.dispose());
          }
        });
      });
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

    loadGarden();

    if (status) status.textContent = "THE GARDEN IS READY";
    setDayMode(true);

    return {
      update(time) {
        const seconds = time * 0.001;
        flowers.forEach(group => {
          const head = group.userData.head;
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
