(() => {
  const gallery = document.querySelector("#portfolioGallery");
  const previous = document.querySelector("#portfolioPrev");
  const next = document.querySelector("#portfolioNext");
  if (!gallery || !previous || !next) return;

  const update = () => {
    const max = gallery.scrollWidth - gallery.clientWidth;
    previous.disabled = gallery.scrollLeft <= 2;
    next.disabled = gallery.scrollLeft >= max - 2;
  };
  previous.addEventListener("click", () => gallery.scrollBy({ left: -Math.max(280, gallery.clientWidth * 0.72), behavior: "smooth" }));
  next.addEventListener("click", () => gallery.scrollBy({ left: Math.max(280, gallery.clientWidth * 0.72), behavior: "smooth" }));
  gallery.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  gallery.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") { event.preventDefault(); gallery.scrollBy({ left: 320, behavior: "smooth" }); }
    if (event.key === "ArrowLeft") { event.preventDefault(); gallery.scrollBy({ left: -320, behavior: "smooth" }); }
  });
  update();
})();
