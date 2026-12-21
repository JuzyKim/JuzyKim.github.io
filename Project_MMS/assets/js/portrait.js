(() => {
  const frame = document.querySelector('.portrait-compare');
  if (!frame) return;
  const slider = frame.querySelector('input');
  const pictures = [...frame.querySelectorAll('img')];
  const update = () => {
    frame.style.setProperty('--cut', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + '% before, ' + (100 - slider.value) + '% after');
  };
  const ready = () => {
    if (pictures.every(picture => picture.complete && picture.naturalWidth > 0)) {
      update();
      slider.disabled = false;
    }
  };
  pictures.forEach(picture => {
    picture.addEventListener('load', ready, { once: true });
    picture.addEventListener('error', () => {
      document.getElementById('portrait-tip').textContent = 'Use Before and After to open the images separately.';
    }, { once: true });
  });
  slider.addEventListener('input', update);
  ready();
})();
