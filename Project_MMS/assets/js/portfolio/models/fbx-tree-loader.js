import { FBXLoader } from "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/loaders/FBXLoader.js";

/**
 * Load the supplied authored tree model and normalize it to the Home scene.
 * Rejects on failure; the Home scene does not substitute another tree.
 */
export function loadFbxTree(THREE, url, { mobile = false } = {}) {
  return new Promise((resolve, reject) => {
    const loader = new FBXLoader();
    loader.load(url, (model) => {
      try {
        model.updateMatrixWorld(true);
        let bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        if (!Number.isFinite(size.y) || size.y <= 0) {
          reject(new Error("FBX tree has invalid dimensions."));
          return;
        }

        // Fit the original asset into the hero composition and place its base
        // at the scene floor without altering the source geometry.
        const targetHeight = mobile ? 5.35 : 6.1;
        model.scale.setScalar(targetHeight / size.y);
        model.updateMatrixWorld(true);
        bounds = new THREE.Box3().setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= bounds.min.y;

        model.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = true;
          object.receiveShadow = true;
          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => {
              if ("roughness" in material && material.roughness === 0) material.roughness = 0.72;
              material.needsUpdate = true;
            });
          }
        });
        model.userData.growthAnimations = [];
        resolve(model);
      } catch (error) {
        reject(error);
      }
    }, (event) => {
      if (event.lengthComputable) {
        window.dispatchEvent(new CustomEvent("portfolio:authored-tree-progress", {
          detail: { loaded: event.loaded, total: event.total, progress: event.loaded / event.total }
        }));
      }
    }, (error) => reject(error instanceof Error ? error : new Error("Unable to load the Willow FBX asset.")));
  });
}
