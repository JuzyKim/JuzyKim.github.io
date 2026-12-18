import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

// The source FBX has narrow leaf cards, but its external Corona opacity
// texture isn't part of the upload. Clip the original UVs to a pointed leaf.
function leafMask(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.bezierCurveTo(40, 48, 33, 99, 16, 128);
  ctx.bezierCurveTo(-1, 99, -8, 48, 16, 0);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}

export async function loadWillow(THREE, url) {
  const decoder = new DRACOLoader();
  decoder.setDecoderPath(new URL("../libs/draco/gltf/", import.meta.resolve("three/addons/loaders/DRACOLoader.js")).href);
  decoder.setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(decoder);
  try {
    const { scene: willow } = await loader.loadAsync(url);
    const mask = leafMask(THREE);
    willow.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const name = mesh.material.name;
      const leaf = name === "leaf_willow";
      mesh.geometry.computeVertexNormals();
      mesh.material.dispose();
      if (leaf) {
        // Blend olive and pale yellow across the original canopy to retain depth.
        const positions = mesh.geometry.attributes.position;
        const colors = new Uint8Array(positions.count * 3);
        const low = new THREE.Color("#5b5e28");
        const high = new THREE.Color("#f5f3ce");
        const color = new THREE.Color();
        for (let i = 0; i < positions.count; i++) {
          const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
          const variation = Math.sin(x * 2.4 + z * 1.7) * Math.cos(y * 2.3 - z);
          const perimeter = Math.min(1, Math.hypot(x, z) / 2.8);
          const crown = Math.max(0, Math.min(1, y / 4.8));
          color.copy(low).lerp(high, 0.14 + perimeter * 0.43 + crown * 0.18 + variation * 0.13);
          colors[i * 3] = Math.round(color.r * 255);
          colors[i * 3 + 1] = Math.round(color.g * 255);
          colors[i * 3 + 2] = Math.round(color.b * 255);
        }
        mesh.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3, true));
      }
      mesh.material = new THREE.MeshLambertMaterial({
        name,
        ...(leaf ? {} : { color: "#f5f3ce" }),
        vertexColors: leaf,
        side: THREE.DoubleSide,
        alphaMap: leaf ? mask : null,
        alphaTest: leaf ? 0.32 : 0
      });
    });
    return willow;
  } finally {
    decoder.dispose();
  }
}
