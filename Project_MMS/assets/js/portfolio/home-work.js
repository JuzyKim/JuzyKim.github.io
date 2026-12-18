/* Home's project index: independent poster motion and native horizontal scrolling. */
(() => {
  const section = document.getElementById('home-work');
  if (!section) return;
  const track = section.querySelector('.home-work-gallery');
  const cards = Array.from(track.querySelectorAll('.home-work-card'));
  const previous = section.querySelector('[data-work-prev]');
  const next = section.querySelector('[data-work-next]');
  const count = section.querySelector('[data-work-count]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const singleCard = matchMedia('(max-width: 760px)');
  let frame = 0;

  const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
  const cardStart = card => card.offsetLeft - cards[0].offsetLeft;
  const nearestIndex = () => {
    if (track.scrollLeft >= maxScroll() - 4) return Math.max(0, cards.length - (singleCard.matches ? 1 : 2));
    return cards.reduce((best, card, i) =>
      Math.abs(cardStart(card) - track.scrollLeft) < Math.abs(cardStart(cards[best]) - track.scrollLeft) ? i : best, 0);
  };
  const pad = value => String(value).padStart(2, '0');

  function refresh() {
    frame = 0;
    previous.disabled = track.scrollLeft <= 3;
    next.disabled = track.scrollLeft >= maxScroll() - 3;
    const index = nearestIndex();
    const end = Math.min(cards.length, index + (singleCard.matches ? 1 : 2));
    const label = (singleCard.matches ? pad(index + 1) : pad(index + 1) + ' — ' + pad(end)) + ' / ' + pad(cards.length);
    if (count.textContent !== label) count.textContent = label;
  }
  function scheduleRefresh() {
    if (!frame) frame = requestAnimationFrame(refresh);
  }
  function goTo(index) {
    const target = Math.max(0, Math.min(cards.length - 1, index));
    track.scrollTo({ left: Math.min(maxScroll(), cardStart(cards[target])), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
  function step(direction) {
    const amount = singleCard.matches ? 1 : 2;
    goTo(nearestIndex() + direction * amount);
  }

  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  track.addEventListener('scroll', scheduleRefresh, {passive:true});
  window.addEventListener('resize', scheduleRefresh, {passive:true});
  track.addEventListener('keydown', event => {
    if (event.target !== track) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      goTo(event.key === 'Home' ? 0 : cards.length - 1);
    }
  });

  // The same original PNG motifs are used here as in the garden. Each layer
  // follows the pointer at its own depth and drifts on its own CSS timeline.
  cards.forEach(card => {
    card.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || reducedMotion.matches || track.classList.contains('is-dragging')) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((event.clientX - box.left) / box.width - .5) * 34 + 'px');
      card.style.setProperty('--my', ((event.clientY - box.top) / box.height - .5) * 26 + 'px');
    }, {passive:true});
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--mx', '0px');
      card.style.setProperty('--my', '0px');
    });
  });

  // Mouse drag complements native touch swipes/trackpad scrolling;
  // only suppress a link when the user actually drags rather than clicks.
  let drag = null;
  let suppressClick = false;
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const box = track.getBoundingClientRect();
    if (event.clientY > box.top + track.clientHeight) return;
    drag = {id:event.pointerId, x:event.clientX, start:track.scrollLeft, moved:false};
    suppressClick = false;
  });
  track.addEventListener('dragstart', event => event.preventDefault());
  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const delta = event.clientX - drag.x;
    if (!drag.moved && Math.abs(delta) > 7) {
      drag.moved = true;
      track.classList.add('is-dragging');
      track.setPointerCapture(event.pointerId);
      cards.forEach(card => {card.style.setProperty('--mx','0px');card.style.setProperty('--my','0px');});
    }
    if (drag.moved) {
      event.preventDefault();
      track.scrollLeft = drag.start - delta;
    }
  }, {passive:false});
  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.moved) {
      suppressClick = true;
      track.classList.remove('is-dragging');
      if (track.hasPointerCapture(drag.id)) track.releasePointerCapture(drag.id);
      goTo(nearestIndex());
      // The click event immediately following this pointerup belongs to the drag.
      setTimeout(() => {suppressClick = false;}, 0);
    }
    drag = null;
    scheduleRefresh();
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  track.addEventListener('click', event => {
    if (suppressClick) {event.preventDefault();event.stopImmediatePropagation();}
  }, true);
  refresh();
})();
