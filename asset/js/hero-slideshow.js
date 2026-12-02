(() => {
  'use strict';
  const hero = document.querySelector('.hero');
  const layers = [...document.querySelectorAll('[data-hero-slide]')];
  const button = document.querySelector('.hero-slideshow-toggle');
  if (!hero || layers.length !== 2 || !button) return;

  const photos = [
    { src: 'asset/images/jollof-hero.jpg', alt: 'Nigerian jollof rice, fried plantain and pepper chicken' },
    { src: 'asset/images/fried-rice-hero.jpg', alt: 'Nigerian fried rice with grilled turkey and fried plantain' },
    { src: 'asset/images/spaghetti-hero.jpg', alt: 'Tomato spaghetti with peppered beef and fried plantain' }
  ];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const interval = 8000;
  let photoIndex = 0;
  let front = 0;
  let timer;
  let loading = false;
  let paused = reducedMotion.matches;
  let generation = 0;

  function updateButton() {
    button.setAttribute('aria-pressed', String(paused));
    button.setAttribute('aria-label', paused ? 'Play background slideshow' : 'Pause background slideshow');
    button.querySelector('.material-icons').textContent = paused ? 'play_arrow' : 'pause';
    button.querySelector('.slideshow-control-text').textContent = paused ? 'Play photos' : 'Pause photos';
  }
  function schedule() {
    clearTimeout(timer);
    if (!paused && !document.hidden) timer = setTimeout(advance, interval);
  }
  function preparePhoto(photo) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Hero photo unavailable'));
      image.src = photo.src;
    });
  }
  async function advance() {
    if (paused || document.hidden || loading) return;
    const run = generation;
    loading = true;
    const nextIndex = (photoIndex + 1) % photos.length;
    const next = photos[nextIndex];
    try {
      await preparePhoto(next);
      if (paused || document.hidden || run !== generation) return;
      const back = 1 - front;
      const image = layers[back];
      image.src = next.src;
      image.alt = next.alt;
      if (image.decode) await image.decode();
      if (paused || document.hidden || run !== generation) return;
      layers[front].classList.remove('is-active');
      layers[front].setAttribute('aria-hidden', 'true');
      image.classList.add('is-active');
      image.removeAttribute('aria-hidden');
      front = back;
      photoIndex = nextIndex;
    } catch {
      // Keep the last successfully displayed photo instead of flashing a broken image.
    } finally {
      loading = false;
      schedule();
    }
  }
  button.addEventListener('click', () => {
    paused = !paused;
    generation++;
    updateButton();
    schedule();
  });
  document.addEventListener('visibilitychange', () => {
    generation++;
    schedule();
  });
  reducedMotion.addEventListener('change', event => {
    paused = event.matches;
    generation++;
    updateButton();
    schedule();
  });
  window.addEventListener('pagehide', () => { clearTimeout(timer); generation++; });
  window.addEventListener('pageshow', schedule);
  updateButton();
  schedule();
})();
