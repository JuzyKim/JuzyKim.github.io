import { mountThreeScene } from "../core/scene-runtime.js";

const host = document.querySelector("[data-scene-host='portfolio']");
const hero = document.querySelector(".portfolio-hero");

if (host) {
  mountThreeScene(host, ({ THREE, scene, camera, mobile }) => {
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const sculpture = new THREE.Group();
    const palette = ["#f5f3ce", "#640011", "#5b5e28"];
    const cream = new THREE.MeshStandardMaterial({ color: palette[0], metalness: 0.55, roughness: 0.28, emissive: "#f5f3ce", emissiveIntensity: 0.08 });
    const red = new THREE.MeshStandardMaterial({ color: palette[1], metalness: 0.25, roughness: 0.42 });
    const olive = new THREE.MeshStandardMaterial({ color: palette[2], metalness: 0.18, roughness: 0.5 });

    camera.position.set(mobile ? 0.2 : 0.45, 0.15, mobile ? 10.8 : 9.6);
    camera.lookAt(0.7, 0, 0);
    scene.add(new THREE.HemisphereLight("#f5f3ce", "#640011", 1.55));
    const key = new THREE.DirectionalLight("#f5f3ce", 2.6);
    key.position.set(-4, 5, 6);
    scene.add(key);
    const rim = new THREE.PointLight("#f5f3ce", 18, 16);
    rim.position.set(4, 1, -2);
    scene.add(rim);

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 2), red);
    core.scale.set(1, 1.12, 0.82);
    sculpture.add(core);

    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.35 + i * 0.18, i % 2 ? 0.018 : 0.032, 8, 120),
        i % 2 ? red : cream
      );
      ring.rotation.set(0.6 + i * 0.48, 0.2 + i * 0.35, i * 0.7);
      sculpture.add(ring);
    }

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(i % 2 ? 0.12 : 0.18, 20, 14),
        i % 2 ? cream : olive
      );
      orb.position.set(Math.cos(angle) * 2.05, Math.sin(angle) * 1.15, Math.sin(angle * 2) * 0.55);
      sculpture.add(orb);
    }

    const outer = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.012, 6, 160), cream);
    outer.rotation.set(1.1, 0.2, 0.45);
    sculpture.add(outer);
    sculpture.position.set(mobile ? 1.65 : 2.35, -0.05, 0);
    sculpture.scale.setScalar(mobile ? 0.78 : 1);
    scene.add(sculpture);

    function onPointerMove(event) {
      const bounds = hero.getBoundingClientRect();
      pointer.targetX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
      pointer.targetY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    }
    hero?.addEventListener("pointermove", onPointerMove, { passive: true });

    return {
      update(time) {
        const seconds = time * 0.001;
        pointer.x += (pointer.targetX - pointer.x) * 0.035;
        pointer.y += (pointer.targetY - pointer.y) * 0.035;
        sculpture.rotation.y = seconds * 0.13 + pointer.x * 0.16;
        sculpture.rotation.x = Math.sin(seconds * 0.19) * 0.08 + pointer.y * 0.08;
        sculpture.position.y = -0.05 + Math.sin(seconds * 0.42) * 0.12;
        outer.rotation.z = seconds * 0.08;
      },
      dispose() {
        hero?.removeEventListener("pointermove", onPointerMove);
      }
    };
  }).then((api) => {
    if (!api) document.body.dataset.portfolioScene = "fallback";
  }).catch(() => {
    document.body.dataset.portfolioScene = "fallback";
  });
}
