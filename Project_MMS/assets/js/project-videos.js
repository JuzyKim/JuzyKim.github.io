// Keep a single player active, including when switching between fullscreen and inline.
const films = document.querySelectorAll('.work video');
for (const film of films) {
  film.addEventListener('play', () => {
    for (const other of films) {
      if (other !== film && !other.paused) other.pause();
    }
  });
}
