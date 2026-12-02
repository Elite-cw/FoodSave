(() => {
  'use strict';

  const storageKey = 'foodsave.frontend.v1';
  const money = value => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(value);
  const $ = id => document.getElementById(id);

  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch {}
  const startedAt = Number.isFinite(raw.startedAt) && raw.startedAt > 0 ? raw.startedAt : Date.now();
  const state = {
    startedAt,
    saved: Array.isArray(raw.saved) ? raw.saved : [],
    reservations: Array.isArray(raw.reservations) ? raw.reservations : [],
    name: typeof raw.name === 'string' ? raw.name : ''
  };

  const meals = [
    {
      id: 'jollof-dodo',
      name: 'Jollof rice & dodo',
      vendor: "Mama T's Kitchen",
      location: 'Main cafeteria, Counter 3',
      price: 1500,
      original: 2500,
      stock: 8,
      deadline: startedAt + 120 * 60000,
      hot: true,
      image: '../asset/images/jollof-hero.jpg',
      position: '35% 65%',
      tags: ['Hot meal', 'Sweet plantain', 'Campus favourite'],
      description: 'Smoky party-style jollof rice served with golden fried plantain. Freshly cooked for lunch service and discounted for evening pickup.'
    },
    {
      id: 'jollof-chicken',
      name: 'Jollof rice & chicken',
      vendor: 'The Lunch Spot',
      location: 'Student centre, Ground floor',
      price: 2200,
      original: 3500,
      stock: 6,
      deadline: startedAt + 150 * 60000,
      hot: true,
      image: '../asset/images/fried-rice-hero.jpg',
      position: '50% 45%',
      tags: ['High protein', 'Grilled chicken', 'Closing deal'],
      description: 'Generous portion of spiced rice paired with seasoned grilled chicken. Held warm until the collection window closes.'
    },
    {
      id: 'jollof-combo',
      name: 'Jollof rice combo',
      vendor: 'Campus Kitchen',
      location: 'Main cafeteria, Counter 1',
      price: 2800,
      original: 4000,
      stock: 12,
      deadline: startedAt + 180 * 60000,
      hot: false,
      image: '../asset/images/spaghetti-hero.jpg',
      position: '50% 50%',
      tags: ['Combo pack', 'Peppered beef', 'Filling portion'],
      description: 'Full campus combo box with sides and protein, packed fresh for students heading back from afternoon lectures.'
    }
  ];

  const available = meal => {
    if (meal.deadline <= Date.now()) return 0;
    const held = state.reservations
      .filter(item => item.mealId === meal.id && item.status === 'reserved' && item.deadline === meal.deadline)
      .reduce((sum, item) => sum + item.quantity, 0);
    return Math.max(0, meal.stock - held);
  };

  const deadlineText = timestamp => {
    const date = new Date(timestamp);
    const today = new Date().toDateString() === date.toDateString();
    return `${today ? 'Today' : date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}, ${date.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}`;
  };

  // Catalog page (Pages/meals.html)
  const catalogGrid = $('catalog-grid');
  if (catalogGrid) {
    let activeFilter = 'all';
    let query = '';
    const renderCatalog = () => {
      const list = meals.filter(meal => {
        const matchesFilter =
          activeFilter === 'all' ||
          (activeFilter === 'hot' && meal.hot) ||
          (activeFilter === 'under2000' && meal.price < 2000);
        const q = query.trim().toLowerCase();
        const matchesQuery = !q || meal.name.toLowerCase().includes(q) || meal.vendor.toLowerCase().includes(q);
        return matchesFilter && matchesQuery;
      });
      $('catalog-empty').hidden = list.length > 0;
      catalogGrid.innerHTML = list.map(meal => {
        const left = available(meal);
        const discount = Math.round((1 - meal.price / meal.original) * 100);
        return `<article class="meal-card">
          <a class="meal-card-link" href="meal-detail.html?id=${meal.id}">
            <div class="meal-card-photo">
              <img src="${meal.image}" alt="${meal.name}" style="object-position:${meal.position}" loading="lazy">
              ${meal.hot ? '<span class="hot-label"><span class="material-icons" aria-hidden="true">local_fire_department</span>Hot deal</span>' : ''}
            </div>
          </a>
          <div class="meal-card-body">
            <p class="vendor-name">${meal.vendor}</p>
            <h3><a href="meal-detail.html?id=${meal.id}">${meal.name}</a></h3>
            <p class="meal-details">${meal.location}<br>Collect ${deadlineText(meal.deadline)}</p>
            <div class="featured-price"><strong>${money(meal.price)}</strong><del>${money(meal.original)}</del><span>${discount}% OFF</span></div>
            <div class="meal-card-bottom">
              <span>${left ? `${left} portions left` : 'All reserved'}</span>
              <a class="button button-orange" style="padding:10px 18px;font-size:13px" href="meal-detail.html?id=${meal.id}">View meal</a>
            </div>
          </div>
        </article>`;
      }).join('');
    };

    document.querySelectorAll('[data-catalog-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.catalogFilter;
        document.querySelectorAll('[data-catalog-filter]').forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderCatalog();
      });
    });

    $('meal-search')?.addEventListener('input', e => {
      query = e.target.value;
      renderCatalog();
    });
    renderCatalog();
  }

  // Meal detail page (Pages/meal-detail.html)
  const detailForm = $('detail-reserve-form');
  if (detailForm) {
    const params = new URLSearchParams(window.location.search);
    const meal = meals.find(m => m.id === params.get('id')) || meals[0];
    let qty = 1;

    const refreshDetail = () => {
      const left = available(meal);
      const discount = Math.round((1 - meal.price / meal.original) * 100);
      $('detail-image').src = meal.image;
      $('detail-image').alt = meal.name;
      $('detail-hot').hidden = !meal.hot;
      $('detail-vendor').textContent = meal.vendor;
      $('detail-name').textContent = meal.name;
      $('detail-price').textContent = money(meal.price);
      $('detail-original').textContent = money(meal.original);
      $('detail-discount').textContent = `${discount}% OFF`;
      $('detail-description').textContent = meal.description;
      $('detail-location').textContent = meal.location;
      $('detail-deadline').textContent = `Collect ${deadlineText(meal.deadline)}`;
      $('detail-left').textContent = left ? `${left} portions left` : 'All reserved';
      $('detail-tags').innerHTML = meal.tags.map(t => `<span class="tag-chip">${t}</span>`).join('');
      if (state.name && !$('detail-student-name').value) $('detail-student-name').value = state.name;
      qty = Math.min(Math.max(1, qty), Math.max(1, left));
      $('detail-quantity').textContent = String(qty).padStart(2, '0');
      $('detail-decrease').disabled = qty <= 1 || left === 0;
      $('detail-increase').disabled = qty >= left || left === 0;
      $('detail-submit').disabled = left === 0;
    };

    $('detail-decrease').addEventListener('click', () => { qty = Math.max(1, qty - 1); refreshDetail(); });
    $('detail-increase').addEventListener('click', () => { qty = Math.min(available(meal), qty + 1); refreshDetail(); });

    detailForm.addEventListener('submit', e => {
      e.preventDefault();
      const studentName = $('detail-student-name').value.trim();
      const left = available(meal);
      if (!studentName || left < qty) return;
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const ref = 'FS-' + Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      state.name = studentName;
      state.reservations.unshift({
        id: ref,
        reference: ref,
        mealId: meal.id,
        mealName: meal.name,
        vendor: meal.vendor,
        location: meal.location,
        deadline: meal.deadline,
        quantity: qty,
        total: meal.price * qty,
        name: studentName,
        status: 'reserved'
      });
      try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
      const fb = $('detail-feedback');
      fb.hidden = false;
      fb.innerHTML = `Reserved <strong>${qty} portion(s)</strong> for <strong>${studentName}</strong>. Your pickup reference is <strong>${ref}</strong>.`;
      refreshDetail();
    });

    refreshDetail();
  }

  // Partners Coming Soon notify form (Pages/partners.html)
  $('partner-notify-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const email = $('partner-email').value.trim();
    const fb = $('partner-notify-feedback');
    fb.hidden = false;
    fb.textContent = `Thanks! We've noted ${email} and will reach out when campus vendor onboarding opens.`;
    e.target.reset();
  });

  // Contact form (Pages/contact.html)
  $('contact-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('contact-name').value.trim();
    const fb = $('contact-feedback');
    fb.hidden = false;
    fb.textContent = `Thanks, ${name}. Your message has been recorded for our campus support team.`;
    e.target.reset();
  });

  // Login role tabs & form (Pages/login.html)
  document.querySelectorAll('[data-auth-role]').forEach(tab => {
    tab.addEventListener('click', () => {
      const role = tab.dataset.authRole;
      document.querySelectorAll('[data-auth-role]').forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      $('login-email-label').textContent = role === 'vendor' ? 'Vendor email' : 'Campus email or matric no.';
      $('login-email').placeholder = role === 'vendor' ? 'kitchen@campus.edu' : 'student@campus.edu';
    });
  });

  $('login-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const activeRole = document.querySelector('[data-auth-role].active')?.dataset.authRole || 'student';
    const fb = $('login-feedback');
    fb.hidden = false;
    fb.textContent = `Signed in preview as ${activeRole}. Dedicated ${activeRole} portal pages will connect here next.`;
  });

  // Register role tabs & form (Pages/register.html)
  document.querySelectorAll('[data-register-role]').forEach(tab => {
    tab.addEventListener('click', () => {
      const role = tab.dataset.registerRole;
      document.querySelectorAll('[data-register-role]').forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      $('reg-name-label').textContent = role === 'vendor' ? 'Kitchen or vendor name' : 'Full name';
      $('reg-name').placeholder = role === 'vendor' ? "e.g. Mama T's Kitchen" : 'e.g. Tolu Adeyemi';
      $('reg-location-group').hidden = role !== 'vendor';
    });
  });

  $('register-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const activeRole = document.querySelector('[data-register-role].active')?.dataset.registerRole || 'student';
    const fb = $('register-feedback');
    fb.hidden = false;
    fb.textContent = `Account preview created for ${activeRole}. Backend registration with Laravel & PostgreSQL will connect here.`;
    e.target.reset();
  });
  // Mobile menu drawer toggle (all pages)
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileDrawer = document.querySelector('.mobile-drawer');
  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', e => {
      if (!menuToggle.contains(e.target) && !mobileDrawer.contains(e.target)) {
        mobileDrawer.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Back-to-top floating pill
  const backToTop = document.querySelector('.back-to-top');
  if (backToTop) {
    const onScroll = () => backToTop.classList.toggle('is-visible', window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }
})();
