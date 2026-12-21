(() => {
  const loader = document.querySelector("#portfolioLoader");
  if (!loader) return;

  // A return from a project lands straight on the work index.
  if (location.hash === '#home-work') {
    loader.hidden = true;
    return;
  }

  const skip = loader.querySelector("#skipLoading");
  const status = loader.querySelector("#loaderStatus");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let finished = false;
  let readyTimer = 0;
  let fallbackTimer = 0;
  let leaveTimer = 0;

  const finish = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(readyTimer);
    window.clearTimeout(fallbackTimer);
    loader.classList.add("is-leaving");
    loader.setAttribute("aria-hidden", "true");
    leaveTimer = window.setTimeout(() => {
      loader.hidden = true;
    }, reducedMotion.matches ? 0 : 720);
  };

  const onSceneReady = (event) => {
    window.clearTimeout(fallbackTimer);
    if (status) {
      status.textContent = event.detail?.available
        ? "THE GARDEN IS TAKING SHAPE"
        : "WELCOME TO MY VISUAL WORLD";
    }
    readyTimer = window.setTimeout(finish, reducedMotion.matches ? 100 : 1700);
  };

  skip?.addEventListener("click", finish, { once: true });
  window.addEventListener("portfolio:home-scene-ready", onSceneReady, { once: true });

  if (reducedMotion.matches) {
    fallbackTimer = window.setTimeout(finish, 900);
  } else {
    fallbackTimer = window.setTimeout(finish, 4200);
  }

  window.addEventListener("pagehide", () => {
    window.clearTimeout(readyTimer);
    window.clearTimeout(fallbackTimer);
    window.clearTimeout(leaveTimer);
  }, { once: true });
})();
