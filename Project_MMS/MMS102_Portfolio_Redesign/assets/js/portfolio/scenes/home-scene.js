import { mountThreeScene } from "../core/scene-runtime.js";
import { createBloomingTree } from "../models/blooming-tree.js";

const host = document.querySelector("[data-scene-host='home']");

if (host) {
  mountThreeScene(host, ({ THREE, scene, camera, mobile }) => {
    scene.background = null;
    camera.position.set(mobile ? 0 : 0.12, 0.05, mobile ? 10.2 : 9.2);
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
    scene.add(tree);

    return {
      resize({ width }) {
        tree.scale.setScalar(width < 760 ? 0.78 : 1);
      }
    };
  });
}
