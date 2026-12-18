export function createAboutSculpture(THREE, { mobile = false } = {}) {
  const sculpture = new THREE.Group();
  sculpture.name = "AboutMeFlowerSculpture";

  const cream = new THREE.MeshStandardMaterial({ color: "#f5f3ce", roughness: 0.42 });
  const yellow = new THREE.MeshStandardMaterial({ color: "#f5d84e", roughness: 0.36, metalness: 0.04 });
  const olive = new THREE.MeshStandardMaterial({ color: "#5b5e28", roughness: 0.58 });
  const cherry = new THREE.MeshStandardMaterial({ color: "#640011", roughness: 0.4 });
  const burgundy = new THREE.MeshStandardMaterial({ color: "#460007", roughness: 0.46 });

  const flower = new THREE.Group();
  const petalMeshes = [];
  const petalGeometry = new THREE.SphereGeometry(0.32, mobile ? 10 : 16, mobile ? 8 : 12);
  const petalCount = mobile ? 7 : 10;

  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeometry, i % 2 ? cream : yellow);
    petal.position.set(Math.cos(angle) * 0.57, Math.sin(angle) * 0.57, 0);
    petal.scale.set(0.82, 1.9, 0.48);
    petal.rotation.z = angle - Math.PI / 2;
    petal.scale.y = 0.12;
    petal.userData.targetScaleY = 1.9;
    flower.add(petal);
    petalMeshes.push(petal);
  }

  const center = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, mobile ? 16 : 24, mobile ? 12 : 18),
    cherry
  );
  center.position.z = 0.12;
  flower.add(center);

  const innerCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, mobile ? 12 : 18, mobile ? 8 : 12),
    yellow
  );
  innerCore.position.set(-0.09, 0.09, 0.34);
  flower.add(innerCore);
  flower.position.set(0.18, 0.25, 0.2);
  sculpture.add(flower);

  const orbitA = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.012, 5, mobile ? 72 : 120),
    new THREE.MeshBasicMaterial({ color: "#f5d84e", transparent: true, opacity: 0.82 })
  );
  orbitA.rotation.set(0.76, 0.2, -0.32);
  sculpture.add(orbitA);

  const orbitB = new THREE.Mesh(
    new THREE.TorusGeometry(1.85, 0.008, 5, mobile ? 64 : 112),
    new THREE.MeshBasicMaterial({ color: "#f5f3ce", transparent: true, opacity: 0.5 })
  );
  orbitB.rotation.set(-0.62, 0.58, 0.24);
  orbitB.scale.set(0.78, 1.08, 0.7);
  sculpture.add(orbitB);

  const leafGeometry = new THREE.IcosahedronGeometry(0.18, mobile ? 0 : 1);
  const leafPositions = [
    [-1.45, 0.92, 0.05], [-1.62, -0.56, -0.08],
    [1.45, 1.04, -0.04], [1.64, -0.82, 0.1],
    [0.1, 1.8, -0.3], [-0.32, -1.72, -0.25]
  ];
  leafPositions.forEach(([x, y, z], index) => {
    const leaf = new THREE.Mesh(leafGeometry, index % 2 ? olive : burgundy);
    leaf.position.set(x, y, z);
    leaf.scale.set(0.8, 1.55, 0.52);
    leaf.rotation.z = (index * 0.82) - 0.6;
    sculpture.add(leaf);
  });

  const orbitDots = [];
  const dotGeometry = new THREE.SphereGeometry(0.055, mobile ? 8 : 12, mobile ? 6 : 8);
  [cream, yellow, olive].forEach((material, index) => {
    const dot = new THREE.Mesh(dotGeometry, material);
    dot.position.set(
      Math.cos(index * 2.1) * (1.9 + index * 0.1),
      Math.sin(index * 2.1) * (1.3 + index * 0.12),
      0.2 + index * 0.12
    );
    dot.userData.phase = index * 1.7;
    dot.userData.basePosition = dot.position.clone();
    sculpture.add(dot);
    orbitDots.push(dot);
  });

  sculpture.position.set(mobile ? 0.8 : 1.85, 0.08, -0.1);
  sculpture.scale.setScalar(mobile ? 0.82 : 1);
  sculpture.userData.orbitA = orbitA;
  sculpture.userData.orbitB = orbitB;
  sculpture.userData.flower = flower;
  sculpture.userData.petalMeshes = petalMeshes;
  sculpture.userData.orbitDots = orbitDots;
  return sculpture;
}
