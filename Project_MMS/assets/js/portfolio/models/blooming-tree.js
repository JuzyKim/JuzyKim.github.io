export function createBloomingTree(THREE, options = {}) {
  const mobile = Boolean(options.mobile);
  const tree = new THREE.Group();
  tree.name = "PortfolioBloomingTree";

  const branchMaterial = new THREE.MeshStandardMaterial({
    color: "#640011",
    roughness: 0.7,
    metalness: 0.02
  });
  const leafMaterials = [
    new THREE.MeshStandardMaterial({ color: "#5b5e28", roughness: 0.62 }),
    new THREE.MeshStandardMaterial({ color: "#f5f3ce", roughness: 0.58 }),
    new THREE.MeshStandardMaterial({ color: "#f5f3ce", roughness: 0.52 })
  ];
  const flowerMaterials = [
    new THREE.MeshStandardMaterial({ color: "#f5f3ce", roughness: 0.42 }),
    new THREE.MeshStandardMaterial({ color: "#f5f3ce", roughness: 0.42 })
  ];
  const flowerCenter = new THREE.MeshStandardMaterial({
    color: "#640011",
    roughness: 0.46
  });

  const growthAnimations = [];

  const branch = (points, radius, delay = 0) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const geometry = new THREE.TubeGeometry(curve, mobile ? 16 : 28, radius, 7, false);
    tree.add(new THREE.Mesh(geometry, branchMaterial));
  };

  branch([[0, -2.3, 0], [-0.08, -1.2, 0.02], [0.12, 0.1, 0], [0.02, 1.15, -0.02], [0.12, 2.2, 0]], 0.105, 0);
  // Root flare: make the trunk visibly meet the ground instead of ending abruptly.
  branch([[0, -1.55, 0.02], [-0.08, -1.92, 0.04], [-0.38, -2.18, 0.08], [-0.82, -2.28, 0.04]], 0.072, 0);
  branch([[0.02, -1.68, 0.02], [0.12, -1.98, 0.06], [0.48, -2.2, 0.1], [0.9, -2.28, 0.06]], 0.068, 0);
  branch([[0, -1.92, 0.04], [-0.12, -2.12, 0.18], [-0.34, -2.29, 0.22]], 0.045, 0);
  branch([[0.04, -1.94, 0.04], [0.2, -2.12, 0.18], [0.42, -2.29, 0.22]], 0.043, 0);
  branch([[0.03, -0.15, 0], [-0.55, 0.45, 0.02], [-1.0, 1.0, 0.08], [-1.62, 1.42, 0.03]], 0.067, 0.22);
  branch([[0.05, 0.45, 0], [0.66, 0.92, -0.08], [1.14, 1.32, 0.06], [1.67, 1.5, 0.02]], 0.064, 0.38);
  branch([[0.03, 1.0, 0], [-0.43, 1.48, -0.06], [-0.72, 1.95, 0.02]], 0.048, 0.52);
  branch([[0.06, 1.3, 0], [0.62, 1.72, 0.05], [0.94, 2.18, -0.03]], 0.047, 0.62);
  branch([[-0.82, 0.84, 0.04], [-1.25, 1.12, 0.2], [-1.42, 1.72, 0.1]], 0.034, 0.72);
  branch([[1.02, 1.2, 0.04], [1.42, 1.36, -0.1], [1.55, 1.94, 0.02]], 0.033, 0.82);

  const leafGeometry = new THREE.IcosahedronGeometry(0.19, mobile ? 0 : 1);
  const clusterGeometry = new THREE.SphereGeometry(0.23, mobile ? 8 : 12, mobile ? 6 : 9);
  const clusters = [
    [-1.62, 1.52, 0.02], [-1.32, 2.03, -0.05], [-0.78, 2.18, 0.1],
    [-0.28, 2.45, -0.06], [0.25, 2.52, 0.08], [0.86, 2.35, -0.04],
    [1.45, 2.12, 0.05], [1.77, 1.72, -0.02], [0.12, 1.78, 0.25],
    [-0.75, 1.44, 0.24], [0.88, 1.56, 0.22]
  ];
  clusters.forEach(([x, y, z], index) => {
    const count = mobile ? 3 : 5;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + index * 0.73;
      const radius = 0.08 + (i % 2) * 0.035;
      const material = leafMaterials[(index + i) % leafMaterials.length];
      const leaf = new THREE.Mesh(leafGeometry, material);
      leaf.position.set(
        x + Math.cos(angle) * radius,
        y + Math.sin(angle) * radius * 0.75,
        z + Math.sin(angle * 2) * 0.1
      );
      leaf.scale.set(1.0 + (i % 2) * 0.4, 0.72 + (i % 3) * 0.14, 0.62);
      leaf.rotation.set(angle * 0.2, angle * 0.4, angle);
      const targetScale = leaf.scale.clone();
      leaf.scale.setScalar(0.001);
      tree.add(leaf);
      growthAnimations.push({ object: leaf, targetScale, delay: 0.8 + index * 0.055 + i * 0.025, duration: 0.55 });
    }
    const center = new THREE.Mesh(clusterGeometry, leafMaterials[index % 3]);
    center.position.set(x, y, z - 0.08);
    center.scale.set(1.12, 0.9, 0.68);
    const targetScale = center.scale.clone();
    center.scale.setScalar(0.001);
    tree.add(center);
    growthAnimations.push({ object: center, targetScale, delay: 1.05 + index * 0.045, duration: 0.62 });
  });

  const addFlower = (x, y, z, scale, colorIndex = 0) => {
    const flower = new THREE.Group();
    flower.position.set(x, y, z);
    flower.scale.setScalar(0.001);
    const targetScale = new THREE.Vector3(scale, scale, scale);
    growthAnimations.push({ object: flower, targetScale, delay: 1.45 + Math.abs(x) * 0.08, duration: 0.68 });
    const petals = 7;
    const petalGeometry = new THREE.SphereGeometry(0.15, mobile ? 7 : 10, mobile ? 5 : 8);

    for (let i = 0; i < petals; i++) {
      const angle = (i / petals) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeometry, flowerMaterials[(colorIndex + i) % 2]);
      petal.position.set(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0);
      petal.scale.set(0.72, 1.65, 0.48);
      petal.rotation.z = angle - Math.PI / 2;
      flower.add(petal);
    }

    const center = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, mobile ? 8 : 12, mobile ? 6 : 8),
      flowerCenter
    );
    center.position.z = 0.035;
    flower.add(center);
    tree.add(flower);
  };

  addFlower(-1.35, 1.8, 0.28, 0.78, 0);
  addFlower(-0.35, 2.43, 0.2, 0.62, 1);
  addFlower(0.82, 2.24, 0.3, 0.72, 0);
  addFlower(1.55, 1.78, 0.18, 0.58, 1);
  addFlower(0.2, 1.35, 0.5, 0.52, 0);

  const orbitMaterial = new THREE.MeshBasicMaterial({
    color: "#f5f3ce",
    transparent: true,
    opacity: 0.72
  });
  const orbit = new THREE.Mesh(
    new THREE.TorusGeometry(1.95, 0.008, 5, mobile ? 48 : 88),
    orbitMaterial
  );
  orbit.rotation.set(0.9, 0.28, -0.34);
  orbit.position.set(0.02, 0.7, -0.35);
  tree.add(orbit);

  const sculpture = new THREE.Group();
  sculpture.userData.growthAnimations = growthAnimations;
  sculpture.add(tree);
  sculpture.scale.setScalar(mobile ? 0.78 : 1);
  sculpture.position.set(0, -0.06, 0);

  return sculpture;
}
