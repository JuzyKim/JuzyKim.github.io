import { mountThreeScene } from "../core/scene-runtime.js";
import { createBloomingTree } from "../models/blooming-tree.js";

const host = document.querySelector("[data-scene-host='home']");
const hero = document.querySelector(".s-home .hero");

if (host) {
  mountThreeScene(host, ({ THREE, scene, camera, mobile }) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const startTime = performance.now();
    const baseScale = mobile ? 0.78 : 1;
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

    scene.background = null;
    camera.position.set(mobile ? 0.1 : 0.12, 0.05, mobile ? 11.6 : 10.8);
    camera.lookAt(mobile ? 0.9 : 0.7, 0.05, 0);

    const ambient = new THREE.HemisphereLight("#f5f3ce", "#460007", 2.1);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight("#f5d84e", 2.2);
    keyLight.position.set(-3.5, 5, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight("#f5f3ce", 1.05);
    fillLight.position.set(4, 1, -3);
    scene.add(fillLight);

    const tree = createBloomingTree(THREE, { mobile });
    tree.scale.setScalar(baseScale * 0.92);
    scene.add(tree);

    const growth = tree.userData.growthAnimations || [];
    const cameraTarget = new THREE.Vector3(mobile ? 0.9 : 0.7, 0.05, 0);
    const cameraStartZ = mobile ? 11.6 : 10.8;
    const cameraEndZ = mobile ? 10.2 : 9.2;

    const floaterMaterials = [
      new THREE.MeshStandardMaterial({ color: "#f5d84e", metalness: 0.08, roughness: 0.42 }),
      new THREE.MeshStandardMaterial({ color: "#f5f3ce", metalness: 0.03, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: "#640011", metalness: 0.08, roughness: 0.4 })
    ];
    const floaterDefinitions = mobile
      ? [
          { geometry: new THREE.OctahedronGeometry(0.18, 0), position: [-1.45, 1.45, 0.8], material: 0 },
          { geometry: new THREE.TorusGeometry(0.19, 0.035, 8, 28), position: [2.35, -1.6, 0.65], material: 1 }
        ]
      : [
          { geometry: new THREE.OctahedronGeometry(0.2, 0), position: [-2.55, 1.55, 0.8], material: 0 },
          { geometry: new THREE.TorusGeometry(0.22, 0.035, 8, 32), position: [4.05, -1.35, 0.7], material: 1 },
          { geometry: new THREE.IcosahedronGeometry(0.17, 0), position: [3.95, 1.85, 0.35], material: 2 }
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

    function easeOut(value) {
      return 1 - Math.pow(1 - Math.max(0, Math.min(1, value)), 3);
    }

    function applyGrowth(seconds) {
      growth.forEach(({ object, targetScale, delay, duration }) => {
        const progress = easeOut((seconds - delay) / duration);
        object.scale.set(
          targetScale.x * progress,
          targetScale.y * progress,
          targetScale.z * progress
        );
      });
    }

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
      applyGrowth(4);
      tree.scale.setScalar(baseScale);
      camera.position.set(mobile ? 0.1 : 0.12, 0.05, cameraEndZ);
      camera.lookAt(cameraTarget);
      tree.rotation.set(0, 0, 0);
      tree.position.y = -0.06;
      floaters.forEach((object) => object.position.copy(object.userData.basePosition));
    };

    if (reducedMotion.matches) finishForReducedMotion();
    reducedMotion.addEventListener?.("change", finishForReducedMotion);

    return {
      update(time) {
        const elapsed = Math.max(0, (time - startTime) / 1000);
        const intro = easeOut(elapsed / 2.1);
        const pulse = Math.max(0, 1 - (time - pulseStartedAt) / 760);

        applyGrowth(elapsed);
        tree.scale.setScalar(baseScale * (0.92 + intro * 0.08 + pulse * 0.035));

        pointer.x += (pointer.targetX - pointer.x) * 0.035;
        pointer.y += (pointer.targetY - pointer.y) * 0.035;

        tree.rotation.y = pointer.x * 0.095 + Math.sin(elapsed * 0.32) * 0.018 + pulse * 0.045;
        tree.rotation.z = pointer.y * 0.035 + Math.sin(elapsed * 0.48) * 0.009;
        tree.position.y = -0.06 + Math.sin(elapsed * 0.58) * 0.035;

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

        camera.position.x += ((mobile ? 0.1 : 0.12) + pointer.x * 0.16 - camera.position.x) * 0.024;
        camera.position.y += (0.05 - pointer.y * 0.09 - camera.position.y) * 0.024;
        camera.position.z += (cameraStartZ - (cameraStartZ - cameraEndZ) * intro - pulse * 0.22 - camera.position.z) * 0.026;
        camera.lookAt(
          cameraTarget.x + pointer.x * 0.055,
          cameraTarget.y - pointer.y * 0.035,
          cameraTarget.z
        );
      },
      resize({ width }) {
        const scale = width < 760 ? 0.78 : 1;
        tree.scale.setScalar(scale * (reducedMotion.matches ? 1 : 0.92));
      },
      dispose() {
        hero?.removeEventListener("pointermove", onPointerMove);
        hero?.removeEventListener("pointerdown", onPointerDown);
        hero?.removeEventListener("pointerleave", onPointerLeave);
        window.removeEventListener("pointerup", onPointerUp);
        reducedMotion.removeEventListener?.("change", finishForReducedMotion);
      }
    };
  }).then((sceneApi) => {
    window.dispatchEvent(new CustomEvent("portfolio:home-scene-ready", {
      detail: { available: Boolean(sceneApi) }
    }));
  }).catch((error) => {
    console.warn("Home scene initialisation failed.", error);
    window.dispatchEvent(new CustomEvent("portfolio:home-scene-ready", {
      detail: { available: false }
    }));
  });
}
