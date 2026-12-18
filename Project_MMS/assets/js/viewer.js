(() => {
  const viewer = document.querySelector('#portfolioModel');
  if (!viewer) return;
  const rotate = document.querySelector('#toggleRotation');
  const reset = document.querySelector('#resetView');
  const zoom = document.querySelector('#zoomLevel');
  const status = document.querySelector('#viewerStatus');

  function attachViewerControls() {
    viewer.addEventListener('load', () => {
      status.textContent = '3D model loaded. Drag to orbit; use the scroll wheel or pinch gesture to zoom.';
    });
    viewer.addEventListener('error', () => {
      status.textContent = 'The demo model could not be loaded. Check assets/models/portfolio-model.glb.';
    });
    rotate.addEventListener('click', () => {
      const active = viewer.hasAttribute('auto-rotate');
      if (active) viewer.removeAttribute('auto-rotate');
      else viewer.setAttribute('auto-rotate', '');
      rotate.setAttribute('aria-pressed', String(!active));
      rotate.textContent = active ? 'Enable auto-rotate' : 'Disable auto-rotate';
    });
    reset.addEventListener('click', () => {
      viewer.cameraOrbit = '0deg 72deg 120%';
      viewer.cameraTarget = 'auto';
      viewer.fieldOfView = '30deg';
      zoom.value = '30';
      viewer.jumpCameraToGoal();
    });
    zoom.addEventListener('input', () => {
      viewer.fieldOfView = `${zoom.value}deg`;
      viewer.jumpCameraToGoal();
    });
  }

  if (window.customElements && customElements.get('model-viewer')) {
    attachViewerControls();
  } else if (window.customElements) {
    let timer;
    const timeout = new Promise(resolve => { timer = window.setTimeout(() => resolve(false), 10000); });
    Promise.race([customElements.whenDefined('model-viewer').then(() => true), timeout]).then(ready => {
      window.clearTimeout(timer);
      if (ready) attachViewerControls();
      else status.textContent = 'The 3D viewer library did not load. Check your internet connection and reload this page.';
    });
  } else {
    status.textContent = 'This browser does not support the interactive 3D viewer.';
  }
})();
