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

    function onPointerMove(event) {
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      pointer.targetX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
      pointer.targetY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
    }

    function onPointerLeave() {
      pointer.targetX = 0;
      pointer.targetY = 0;
    }

    hero?.addEventListener("pointermove", onPointerMove, { passive: true });
    hero?.addEventListener("pointerleave", onPointerLeave, { passive: true });

    const finishForReducedMotion = () => {
      if (!reducedMotion.matches) return;
      applyGrowth(4);
      tree.scale.setScalar(baseScale);
      camera.position.set(mobile ? 0.1 : 0.12, 0.05, cameraEndZ);
      camera.lookAt(cameraTarget);
      tree.rotation.set(0, 0, 0);
      tree.position.y = -0.06;
    };

    if (reducedMotion.matches) finishForReducedMotion();
    reducedMotion.addEventListener?.("change", finishForReducedMotion);

    return {
      update(time) {
        const elapsed = Math.max(0, (time - startTime) / 1000);
        const intro = easeOut(elapsed / 2.1);

        applyGrowth(elapsed);
        tree.scale.setScalar(baseScale * (0.92 + intro * 0.08));

        pointer.x += (pointer.targetX - pointer.x) * 0.035;
        pointer.y += (pointer.targetY - pointer.y) * 0.035;

        tree.rotation.y = pointer.x * 0.095 + Math.sin(elapsed * 0.32) * 0.018;
        tree.rotation.z = pointer.y * 0.035 + Math.sin(elapsed * 0.48) * 0.009;
        tree.position.y = -0.06 + Math.sin(elapsed * 0.58) * 0.035;

        camera.position.x += ((mobile ? 0.1 : 0.12) + pointer.x * 0.16 - camera.position.x) * 0.024;
        camera.position.y += (0.05 - pointer.y * 0.09 - camera.position.y) * 0.024;
        camera.position.z += (cameraStartZ - (cameraStartZ - cameraEndZ) * intro - camera.position.z) * 0.026;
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
        hero?.removeEventListener("pointerleave", onPointerLeave);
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
