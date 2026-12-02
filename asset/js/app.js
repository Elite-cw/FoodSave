(() => {
  'use strict';
  const storageKey = 'foodsave.frontend.v1';
  const money = value => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(value);
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const now = Date.now();
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { /* Use fresh demo data if storage is unavailable or damaged. */ }
  const state = {
    startedAt: Number.isFinite(raw.startedAt) && raw.startedAt > 0 && raw.startedAt <= now ? raw.startedAt : now,
    saved: Array.isArray(raw.saved) ? raw.saved.filter(id => ['jollof-dodo', 'jollof-chicken', 'jollof-combo'].includes(id)) : [],
    reservations: Array.isArray(raw.reservations) ? raw.reservations.filter(item => item && ['jollof-dodo', 'jollof-chicken', 'jollof-combo'].includes(item.mealId) && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 12 && typeof item.name === 'string' && item.name.length <= 60 && /^FS-[A-Z0-9]{6}$/.test(item.reference) && Number.isFinite(item.deadline) && ['reserved', 'cancelled'].includes(item.status)).slice(0, 100) : [],
    name: typeof raw.name === 'string' ? raw.name.slice(0, 60) : ''
  };
  // Only the sample offer window resets on a new visit after a day. Past pickups remain visible.
  if (now - state.startedAt > 24 * 60 * 60 * 1000) state.startedAt = now;
  const meals = [
    { id: 'jollof-dodo', name: 'Jollof rice & dodo', vendor: "Mama T's Kitchen", location: 'Main cafeteria, Counter 3', price: 1500, original: 2500, stock: 8, deadline: state.startedAt + 120 * 60000, hot: true, position: '35% 65%' },
    { id: 'jollof-chicken', name: 'Jollof rice & chicken', vendor: 'The Lunch Spot', location: 'Student centre, Ground floor', price: 2200, original: 3500, stock: 6, deadline: state.startedAt + 150 * 60000, hot: true, position: '80% 40%' },
    { id: 'jollof-combo', name: 'Jollof rice combo', vendor: 'Campus Kitchen', location: 'Main cafeteria, Counter 1', price: 2800, original: 4000, stock: 12, deadline: state.startedAt + 180 * 60000, hot: false, position: '60% 70%' }
  ];
  let current = 0, quantity = 1, filter = 'all', pending = null, toastTimer;
  const heart = isSaved => `<span class="material-icons" aria-hidden="true">${isSaved ? 'favorite' : 'favorite_border'}</span>`;
  const available = meal => {
    if (meal.deadline <= Date.now()) return 0;
    const held = state.reservations.filter(item => item.mealId === meal.id && item.status === 'reserved' && item.deadline === meal.deadline).reduce((sum, item) => sum + item.quantity, 0);
    return Math.max(0, meal.stock - held);
  };
  const deadlineText = timestamp => {
    const date = new Date(timestamp);
    const today = new Date().toDateString() === date.toDateString();
    return `${today ? 'Today' : date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}, ${date.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}`;
  };
  const saved = id => state.saved.includes(id);
  const frontCard = document.querySelector('[data-front-card]');
  const cardStack = $('meal-card-stack');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let swiping = false, gesture = null, previewDirection = 1, ignoreCardClick = false;

  function renderPreviewCards(direction = previewDirection) {
    previewDirection = direction;
    cardStack.querySelectorAll('.stack-layer').forEach(layer => {
      const depth = Number(layer.dataset.depth);
      const meal = meals[(current + direction * depth + meals.length * depth) % meals.length];
      const preview = frontCard.cloneNode(true);
      preview.removeAttribute('data-front-card');
      preview.removeAttribute('tabindex');
      preview.removeAttribute('aria-describedby');
      preview.removeAttribute('aria-roledescription');
      preview.removeAttribute('style');
      preview.setAttribute('aria-hidden', 'true');
      preview.inert = true;
      preview.querySelector('#featured-name').textContent = meal.name;
      preview.querySelector('#featured-vendor').textContent = meal.vendor;
      preview.querySelector('#featured-price').textContent = money(meal.price);
      preview.querySelector('#featured-original').textContent = money(meal.original);
      preview.querySelector('#featured-discount').textContent = `${Math.round((1 - meal.price / meal.original) * 100)}% OFF`;
      preview.querySelector('#featured-collection').textContent = `${meal.location} · Collect ${deadlineText(meal.deadline)}`;
      preview.querySelector('#featured-left').textContent = `${available(meal)} portions left`;
      preview.querySelector('#featured-image').style.objectPosition = meal.position;
      preview.querySelector('#featured-image').alt = '';
      preview.querySelector('#quantity').textContent = '01';
      preview.querySelector('#save-featured .material-icons').textContent = saved(meal.id) ? 'favorite' : 'favorite_border';
      preview.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      preview.querySelectorAll('[aria-live]').forEach(element => element.removeAttribute('aria-live'));
      layer.replaceChildren(preview);
    });
  }
  async function moveCard(direction, fromTransform = getComputedStyle(frontCard).transform) {
    if (swiping) return;
    swiping = true;
    renderPreviewCards(direction);
    cardStack.classList.remove('is-dragging');
    cardStack.classList.add('is-changing');
    const restoreFocus = frontCard.contains(document.activeElement);
    const incomingLayer = cardStack.querySelector('.stack-layer[data-depth="1"]');
    const incomingTransform = getComputedStyle(incomingLayer).transform;
    frontCard.getAnimations().forEach(active => active.cancel());
    frontCard.inert = true;
    let animation;
    try {
      if (!motionPreference.matches) {
        const distance = Math.max(frontCard.offsetWidth * 1.55, 460) * -direction;
        animation = frontCard.animate([
          { transform: fromTransform, opacity: 1 },
          { transform: `translate(${distance}px, 24px) rotate(${-direction * 16}deg)`, opacity: 0 }
        ], { duration: 320, easing: 'cubic-bezier(.32,.04,.55,1)', fill: 'forwards' });
        await animation.finished.catch(() => {});
      }
      current = (current + direction + meals.length) % meals.length;
      quantity = 1;
      previewDirection = 1;
      // Replace the hidden outgoing content, then bring the next card forward
      // from the exact position of the card that was peeking out behind it.
      renderFeatured(true);
      animation?.cancel();
      frontCard.style.transform = '';
      if (!motionPreference.matches) {
        animation = frontCard.animate([
          { transform: incomingTransform, opacity: 1 },
          { transform: 'none', opacity: 1 }
        ], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
        await animation.finished.catch(() => {});
      }
    } finally {
      animation?.cancel();
      frontCard.style.transform = '';
      swiping = false;
      frontCard.inert = false;
      cardStack.classList.remove('is-changing');
      previewDirection = 1;
      renderFeatured();
      if (restoreFocus) frontCard.focus({ preventScroll: true });
    }
  }
  function snapBack() {
    const from = frontCard.style.transform;
    frontCard.style.transform = '';
    cardStack.classList.remove('is-dragging');
    if (from && !motionPreference.matches) {
      frontCard.animate([{ transform: from }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    renderPreviewCards(1);
  }
  function finishGesture(event, cancelled = false) {
    if (!gesture || event && event.pointerId !== gesture.id) return;
    const drag = gesture;
    gesture = null;
    if (frontCard.hasPointerCapture(drag.id)) frontCard.releasePointerCapture(drag.id);
    if (!drag.active) return;
    ignoreCardClick = true;
    setTimeout(() => { ignoreCardClick = false; }, 150);
    const velocity = drag.dx / Math.max(performance.now() - drag.startedAt, 1);
    const threshold = Math.min(90, frontCard.offsetWidth * .25);
    if (!cancelled && (Math.abs(drag.dx) >= threshold || Math.abs(drag.dx) > 32 && Math.abs(velocity) > .6)) {
      moveCard(drag.dx < 0 ? 1 : -1);
    } else snapBack();
  }
  frontCard.querySelectorAll('img').forEach(image => { image.draggable = false; });
  frontCard.addEventListener('pointerdown', event => {
    if (swiping || gesture || !event.isPrimary || event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target.closest('button,a,input,textarea,select,label,output')) return;
    frontCard.getAnimations().forEach(animation => animation.cancel());
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, active: false, startedAt: performance.now() };
  });
  frontCard.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.15) { gesture = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
      gesture.active = true;
      frontCard.setPointerCapture(event.pointerId);
      cardStack.classList.add('is-dragging');
    }
    event.preventDefault();
    gesture.dx = dx;
    const direction = dx < 0 ? 1 : -1;
    if (previewDirection !== direction) renderPreviewCards(direction);
    const rotation = Math.max(-16, Math.min(16, dx / frontCard.offsetWidth * 15));
    frontCard.style.transform = `translate(${dx}px, ${Math.min(Math.abs(dx) * .045, 14)}px) rotate(${rotation}deg)`;
  });
  frontCard.addEventListener('pointerup', event => finishGesture(event));
  frontCard.addEventListener('pointercancel', event => finishGesture(event, true));
  window.addEventListener('pointerup', event => finishGesture(event));
  window.addEventListener('pointercancel', event => finishGesture(event, true));
  frontCard.addEventListener('lostpointercapture', event => finishGesture(event, true));
  frontCard.addEventListener('click', event => { if (ignoreCardClick) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
  frontCard.addEventListener('keydown', event => {
    if (event.target !== frontCard) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); moveCard(event.key === 'ArrowRight' ? 1 : -1); }
    if (event.key === 'Escape') finishGesture(null, true);
  });
  window.addEventListener('blur', () => finishGesture(null, true));
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch { toast('Browser storage is unavailable. Keep this page open to retain your pickup details.'); }
  }
  function toast(message) { clearTimeout(toastTimer); $('toast').textContent = message; $('toast').hidden = false; toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000); }
  function openDialog(id) {
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    $(id).showModal();
  }
  function renderFeatured(duringTransition = false) {
    if (swiping && !duringTransition || gesture?.active) return;
    const meal = meals[current], left = available(meal);
    quantity = Math.min(Math.max(quantity, 1), Math.max(left, 1));
    $('featured-name').textContent = meal.name;
    $('featured-vendor').textContent = meal.vendor;
    $('featured-price').textContent = money(meal.price);
    $('featured-original').textContent = money(meal.original);
    $('featured-discount').textContent = `${Math.round((1 - meal.price / meal.original) * 100)}% OFF`;
    $('featured-collection').textContent = `${meal.location} · Collect ${deadlineText(meal.deadline)}`;
    $('featured-left').textContent = meal.deadline <= Date.now() ? 'Collection window closed' : left ? `${left} portion${left === 1 ? '' : 's'} left` : 'All portions reserved';
    $('featured-position').textContent = `${String(current + 1).padStart(2, '0')} / ${String(meals.length).padStart(2, '0')}`;
    $('featured-image').alt = meal.name;
    $('featured-image').style.objectPosition = meal.position;
    $('quantity').textContent = String(quantity).padStart(2, '0');
    $('decrease').disabled = quantity <= 1 || !left;
    $('increase').disabled = quantity >= left;
    $('reserve-featured').disabled = !left;
    $('save-featured').setAttribute('aria-pressed', String(saved(meal.id)));
    $('save-featured').querySelector('.material-icons').textContent = saved(meal.id) ? 'favorite' : 'favorite_border';
    $('save-featured').setAttribute('aria-label', `${saved(meal.id) ? 'Unsave' : 'Save'} ${meal.name}`);
    frontCard.setAttribute('aria-label', `${meal.name}, meal ${current + 1} of ${meals.length}`);
    renderPreviewCards();
  }
  function renderMeals() {
    const visible = meals.filter(meal => filter === 'all' || filter === 'hot' && meal.hot || filter === 'saved' && saved(meal.id));
    $('empty-meals').hidden = visible.length > 0;
    $('meal-grid').innerHTML = visible.map(meal => `<article class="meal-card">
      <div class="meal-card-photo"><img src="asset/images/jollof-hero.jpg" alt="${escape(meal.name)}" style="object-position:${meal.position}" loading="lazy"><button class="save-button" data-save="${meal.id}" aria-label="${saved(meal.id) ? 'Unsave' : 'Save'} ${escape(meal.name)}" aria-pressed="${saved(meal.id)}">${heart(saved(meal.id))}</button>${meal.hot ? '<span class="hot-label"><span class="material-icons" aria-hidden="true">local_fire_department</span>Hot deal</span>' : ''}</div>
      <div class="meal-card-body"><p class="vendor-name">${escape(meal.vendor)}</p><h3>${escape(meal.name)}</h3><p class="meal-details">${escape(meal.location)}<br>Collect ${escape(deadlineText(meal.deadline))}</p><div class="featured-price"><strong>${money(meal.price)}</strong><del>${money(meal.original)}</del><span>${Math.round((1 - meal.price / meal.original) * 100)}% OFF</span></div><div class="meal-card-bottom"><span>${meal.deadline <= Date.now() ? 'Pickup closed' : available(meal) ? `${available(meal)} portions left` : 'All reserved'}</span><button data-reserve="${meal.id}" ${available(meal) ? '' : 'disabled'}>Reserve a meal</button></div></div>
    </article>`).join('');
  }
  function renderCount() {
    const count = state.reservations.filter(item => item.status === 'reserved' && item.deadline > Date.now()).length;
    $('pickup-count').hidden = count === 0;
    $('pickup-count').textContent = count;
  }
  function refresh() { renderFeatured(); renderMeals(); renderCount(); }
  function toggleSaved(id) {
    state.saved = saved(id) ? state.saved.filter(item => item !== id) : [...state.saved, id];
    persist(); refresh();
    toast(saved(id) ? 'Meal saved. Find it under Saved meals.' : 'Meal removed from saved meals.');
  }
  function beginReservation(meal, portions = 1) {
    if (available(meal) < portions || portions < 1) { toast('That quantity is no longer available. Please choose another meal.'); refresh(); return; }
    pending = { meal, quantity: portions };
    $('order-meal').textContent = meal.name;
    $('order-vendor').textContent = meal.vendor;
    $('order-location').textContent = meal.location;
    $('order-deadline').textContent = `Collect ${deadlineText(meal.deadline)}`;
    $('order-quantity').textContent = `${portions} portion${portions === 1 ? '' : 's'}`;
    $('order-total').textContent = money(meal.price * portions);
    $('student-name').value = state.name;
    $('reservation-error').textContent = '';
    openDialog('reservation-dialog');
  }
  function renderPickups() {
    const items = [...state.reservations].reverse();
    $('pickup-list').innerHTML = items.length ? items.map(item => {
      const meal = meals.find(meal => meal.id === item.mealId);
      const active = item.status === 'reserved' && item.deadline > Date.now();
      return `<article class="pickup-item"><h3>${escape(meal.name)}</h3><p>${item.quantity} portion${item.quantity === 1 ? '' : 's'} for ${escape(item.name)} · ${money(meal.price * item.quantity)}</p><p>${escape(meal.vendor)}<br>${escape(meal.location)}<br>Collect ${escape(deadlineText(item.deadline))}</p><strong>${escape(item.reference)}</strong>${active ? `<button class="cancel-button" data-cancel="${escape(item.reference)}">Cancel reservation</button>` : `<p>${item.status === 'cancelled' ? 'Cancelled' : 'Collection window ended'}</p>`}</article>`;
    }).join('') : '<p class="empty-state">No pickups yet. Find a meal you love and reserve a portion.</p>';
  }
  $('decrease').addEventListener('click', () => { quantity--; renderFeatured(); });
  $('increase').addEventListener('click', () => { quantity++; renderFeatured(); });
  $('next-meal').addEventListener('click', () => moveCard(1));
  $('previous-meal').addEventListener('click', () => moveCard(-1));
  $('save-featured').addEventListener('click', () => toggleSaved(meals[current].id));
  $('reserve-featured').addEventListener('click', () => beginReservation(meals[current], quantity));
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-close')) button.closest('dialog').close();
    if (button.dataset.action === 'contact') openDialog('contact-dialog');
    if (button.dataset.action === 'pickups') { renderPickups(); openDialog('pickups-dialog'); }
    if (button.dataset.save) toggleSaved(button.dataset.save);
    if (button.dataset.reserve) beginReservation(meals.find(meal => meal.id === button.dataset.reserve));
    if (button.dataset.filter) {
      filter = button.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(item => { item.classList.toggle('active', item === button); item.setAttribute('aria-pressed', String(item === button)); });
      renderMeals();
    }
    if (button.dataset.cancel) {
      const item = state.reservations.find(item => item.reference === button.dataset.cancel);
      if (item && item.status === 'reserved') { item.status = 'cancelled'; persist(); refresh(); renderPickups(); toast('Reservation cancelled. Your portions are available again.'); }
    }
  });
  $('reservation-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!pending) return;
    const name = $('student-name').value.trim();
    if (!name) { $('reservation-error').textContent = 'Please enter your name.'; $('student-name').focus(); return; }
    if (available(pending.meal) < pending.quantity) { $('reservation-error').textContent = 'These portions are no longer available. Please close this window and choose another meal.'; refresh(); return; }
    const item = { mealId: pending.meal.id, quantity: pending.quantity, deadline: pending.meal.deadline, reference: `FS-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`, name, status: 'reserved' };
    state.name = name; state.reservations.push(item); persist();
    $('confirmation-description').textContent = `${item.quantity} portion${item.quantity === 1 ? '' : 's'} of ${pending.meal.name} from ${pending.meal.vendor}.`;
    $('confirmation-reference').textContent = item.reference;
    $('confirmation-pickup').textContent = `${pending.meal.location}. Collect ${deadlineText(item.deadline)}. Pay ${money(pending.meal.price * item.quantity)} at collection.`;
    pending = null; quantity = 1; refresh(); openDialog('confirmation-dialog');
  });
  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  }));
  window.addEventListener('storage', event => { if (event.key === storageKey) location.reload(); });
  setInterval(() => { refresh(); if ($('pickups-dialog').open) renderPickups(); }, 30000);
  persist(); refresh();
})();
