import { mountThreeScene } from "../core/scene-runtime.js";

const host = document.querySelector("[data-scene-host='contact']");
const hero = document.querySelector(".contact-hero");
const flowerButton = document.querySelector("#contactFlowerTrigger");

if (host) {
  mountThreeScene(host, ({ THREE, scene, camera, mobile }) => {
    const flower = new THREE.Group();
    const petals = [];
    const red = new THREE.MeshStandardMaterial({ color: "#640011", roughness: 0.38, metalness: 0.2 });
    const yellow = new THREE.MeshStandardMaterial({ color: "#f5f3ce", roughness: 0.32, metalness: 0.35, emissive: "#f5f3ce", emissiveIntensity: 0.06 });
    const deep = new THREE.MeshStandardMaterial({ color: "#5b5e28", roughness: 0.55 });
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 20), yellow);
    flower.add(center);

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), i % 3 === 0 ? yellow : red);
      petal.scale.set(0.34, 0.13, 0.78);
      petal.position.set(Math.cos(angle) * 0.68, Math.sin(angle) * 0.68, 0);
      petal.rotation.z = angle - Math.PI / 2;
      petal.userData.open = petal.scale.clone();
      petal.scale.set(0.08, 0.05, 0.08);
      petals.push(petal);
      flower.add(petal);
    }

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.34, 0.018, 8, 120), i === 1 ? red : yellow);
      ring.rotation.set(0.7 + i * 0.4, 0.2 + i * 0.6, i * 0.45);
      flower.add(ring);
    }

    const leaves = [];
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), i % 2 ? red : deep);
      leaf.scale.set(0.55, 0.12, 0.22);
      leaf.position.set((i - 1.5) * 0.35, -1.15 - (i % 2) * 0.18, 0);
      leaf.rotation.z = (i - 1.5) * 0.32;
      flower.add(leaf);
      leaves.push(leaf);
    }

    const particlesCount = mobile ? 24 : 48;
    const particlePositions = new Float32Array(particlesCount * 3);
    for (let i = 0; i < particlesCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 8;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 6;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    const particleMaterial = new THREE.PointsMaterial({ color: "#f5f3ce", size: mobile ? 0.045 : 0.06, transparent: true, opacity: 0.72 });
    const particles = new THREE.Points(particleGeometry, particleMaterial);

    camera.position.set(mobile ? 0.2 : 0.6, 0.1, mobile ? 10.5 : 9.2);
    camera.lookAt(0.65, 0, 0);
    scene.add(new THREE.HemisphereLight("#f5f3ce", "#640011", 1.65));
    const key = new THREE.DirectionalLight("#f5f3ce", 2.8);
    key.position.set(-4, 5, 5);
    scene.add(key);
    const fill = new THREE.PointLight("#f5f3ce", 16, 14);
    fill.position.set(3, 1, -2);
    scene.add(fill);

    flower.position.set(mobile ? 1.45 : 2.25, 0, 0);
    flower.scale.setScalar(mobile ? 0.76 : 1);
    scene.add(flower, particles);

    let openTarget = 1;
    let openValue = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    function onPointerMove(event) {
      const rect = hero.getBoundingClientRect();
      pointer.tx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.ty = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    function toggleFlower() { openTarget = openTarget > 0.5 ? 0.08 : 1; }
    hero?.addEventListener("pointermove", onPointerMove, { passive: true });
    flowerButton?.addEventListener("click", toggleFlower);

    return {
      update(time) {
        const seconds = time * 0.001;
        pointer.x += (pointer.tx - pointer.x) * 0.035;
        pointer.y += (pointer.ty - pointer.y) * 0.035;
        openValue += (openTarget - openValue) * 0.025;
        petals.forEach((petal, index) => {
          const amount = openValue;
          petal.scale.set(0.08 + petal.userData.open.x * amount, 0.05 + petal.userData.open.y * amount, 0.08 + petal.userData.open.z * amount);
          petal.rotation.z += Math.sin(seconds * 0.4 + index) * 0.0006;
        });
        flower.rotation.y = Math.sin(seconds * 0.24) * 0.1 + pointer.x * 0.12;
        flower.rotation.x = pointer.y * 0.08;
        flower.position.y = Math.sin(seconds * 0.45) * 0.12;
        flower.rotation.z = Math.sin(seconds * 0.18) * 0.04;
        const positions = particleGeometry.attributes.position.array;
        for (let i = 0; i < particlesCount; i++) {
          const k = i * 3;
          positions[k + 1] += 0.0015 + (i % 4) * 0.0005;
          positions[k] += Math.sin(seconds + i) * 0.0008;
          if (positions[k + 1] > 3.2) positions[k + 1] = -3.2;
        }
        particleGeometry.attributes.position.needsUpdate = true;
      },
      dispose() {
        hero?.removeEventListener("pointermove", onPointerMove);
        flowerButton?.removeEventListener("click", toggleFlower);
      }
    };
  }).then((api) => {
    if (!api) document.body.dataset.contactScene = "fallback";
  }).catch(() => { document.body.dataset.contactScene = "fallback"; });
}
