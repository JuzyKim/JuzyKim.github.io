import { mountThreeScene } from "../core/scene-runtime.js";
import { createAboutSculpture } from "../models/about-sculpture.js";

const host = document.querySelector("[data-scene-host='about']");
const hero = document.querySelector(".s-about .about-hero");

if (host) {
  mountThreeScene(host, ({ THREE, scene, camera, mobile }) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const startedAt = performance.now();

    camera.position.set(mobile ? 0 : 0.15, 0.02, mobile ? 8.5 : 8.1);
    camera.lookAt(0.65, 0.05, 0);

    scene.add(new THREE.HemisphereLight("#f5f3ce", "#460007", 2));
    const key = new THREE.DirectionalLight("#f5d84e", 2.15);
    key.position.set(-3, 4, 5);
    scene.add(key);
    const fill = new THREE.DirectionalLight("#f5f3ce", 1.1);
    fill.position.set(4, -1, -3);
    scene.add(fill);

    const sculpture = createAboutSculpture(THREE, { mobile });
    scene.add(sculpture);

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

    if (reducedMotion.matches) {
      sculpture.rotation.set(0, 0, 0);
      camera.position.z = mobile ? 8.5 : 8.1;
    }

    return {
      update(time) {
        const seconds = (time - startedAt) / 1000;
        pointer.x += (pointer.targetX - pointer.x) * 0.03;
        pointer.y += (pointer.targetY - pointer.y) * 0.03;

        sculpture.rotation.y = pointer.x * 0.12 + Math.sin(seconds * 0.22) * 0.035;
        sculpture.rotation.x = -pointer.y * 0.06 + Math.sin(seconds * 0.34) * 0.018;
        sculpture.position.y = 0.08 + Math.sin(seconds * 0.5) * 0.06;
        sculpture.userData.orbitA.rotation.z += 0.0018;
        sculpture.userData.orbitB.rotation.x -= 0.0012;
        sculpture.userData.flower.rotation.z = Math.sin(seconds * 0.4) * 0.035;
        sculpture.userData.orbitDots.forEach((dot) => {
          const phase = dot.userData.phase;
          dot.position.y += Math.sin(seconds * 0.7 + phase) * 0.0008;
        });

        camera.position.x += (0.15 + pointer.x * 0.14 - camera.position.x) * 0.025;
        camera.position.y += (0.02 - pointer.y * 0.08 - camera.position.y) * 0.025;
        camera.lookAt(0.65 + pointer.x * 0.04, 0.05 - pointer.y * 0.03, 0);
      },
      dispose() {
        hero?.removeEventListener("pointermove", onPointerMove);
        hero?.removeEventListener("pointerleave", onPointerLeave);
      }
    };
  });
}
