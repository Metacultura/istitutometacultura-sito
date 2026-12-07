/*
 * Site-map modal — templates/Base/Home/index/siteMap.html.twig.
 *
 * Drawing the map is entirely /sitemap/embed.js's job: it fetches the JSON on
 * load, then WAITS for the container to have a non-zero box before rendering,
 * and refits it on resize. That is why the dialog can stay `display:none` until
 * first open — the render simply happens the moment it becomes visible, and the
 * active node comes from the `data-active` attribute, not from us.
 *
 * This file only opens and closes the dialog.
 */
(function () {
  const modal = document.querySelector('[data-sitemap-modal]');
  const openBtn = document.querySelector('[data-sitemap-open]');
  if (!modal || !openBtn) return;

  // ── Entrance ───────────────────────────────────────────────────────────────
  // The button starts hidden and 20px low (html.js .sitemap-toggle in
  // components.css) and slides up. WHICH moment reveals it is decided here, in
  // one place, so the lg breakpoint is read once and never restated:
  //
  //   below lg      the first scroll does it, exactly like `.progress`. A phone
  //                 viewport is small enough that a button parked over the hero
  //                 on arrival just adds clutter.
  //   home, >= lg   the hero entrance timeline owns it: we only stamp
  //                 [data-sitemap-hero-entrance], which is what main.js §3.1
  //                 tweens. Its inline styles then beat `.is-ready`.
  //   otherwise     nothing to wait for — reveal now, fading in with the body's
  //                 own anti-flash reveal (see sections.css).
  //
  // The breakpoint comes from the built CSS (Tailwind v4 emits the theme tokens
  // on :root), so assets/styles/theme.css stays the single source for `lg`.
  const lgToken = getComputedStyle(document.documentElement)
    .getPropertyValue('--breakpoint-lg').trim();
  const desktop = window.matchMedia(`(min-width: ${lgToken || '1100px'})`);
  const hasHero = !!document.querySelector('[data-hero-section]');

  // Same 100px threshold as the scroll-to-top button, on the same native
  // `scroll` channel ScrollSmoother drives (see main.js scrollToTop()).
  const syncToScroll = () => {
    openBtn.classList.toggle('is-ready', window.scrollY > 100);
  };

  function applyEntrance(onLoad) {
    if (!desktop.matches) {
      // Clear anything the hero timeline left inline (desktop → mobile resize),
      // or it would outrank .is-ready and pin the button on screen at the top.
      ['opacity', 'visibility', 'transform'].forEach((p) => openBtn.style.removeProperty(p));
      window.addEventListener('scroll', syncToScroll, { passive: true });
      syncToScroll();
      return;
    }
    window.removeEventListener('scroll', syncToScroll);
    if (onLoad && hasHero) {
      // Deferred, so this runs before DOMContentLoaded — i.e. before loader.js
      // calls initAnimations() and main.js §3.1 looks for the attribute.
      openBtn.setAttribute('data-sitemap-hero-entrance', '');
      return;
    }
    // Only the page that LOADED wide gets the hero entrance; arriving here by
    // widening the window means that timeline played long ago, so just show.
    openBtn.classList.add('is-ready');
  }

  applyEntrance(true);
  desktop.addEventListener('change', () => applyEntrance(false));

  let lastFocused = null;

  function lockScroll(locked) {
    // ScrollSmoother transforms #smooth-content, so body{overflow:hidden} alone
    // does not freeze the page — pause the smoother too. (Do NOT touch
    // smoother.scrollTop here; see docs/scrolling.md.)
    const smoother = window.ScrollSmoother && window.ScrollSmoother.get();
    if (smoother) smoother.paused(locked);
    document.body.classList.toggle('sitemap-open', locked);
  }

  function open() {
    if (modal.classList.contains('is-open')) return;
    lastFocused = document.activeElement;
    modal.classList.add('is-open');
    modal.removeAttribute('aria-hidden');
    openBtn.setAttribute('aria-expanded', 'true');
    lockScroll(true);
    const closeBtn = modal.querySelector('[data-sitemap-close]');
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    if (!modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    openBtn.setAttribute('aria-expanded', 'false');
    lockScroll(false);
    // Move focus OUT before marking the subtree hidden — aria-hidden over the
    // focused element is exactly the state screen readers cannot describe.
    if (lastFocused && lastFocused.focus) lastFocused.focus();
    lastFocused = null;
    modal.setAttribute('aria-hidden', 'true');
  }

  openBtn.addEventListener('click', open);

  modal.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target : null;
    // Backdrop, the close button, or a map link (which navigates away — release
    // the scroll lock now so it can never outlive the page).
    if (e.target === modal || (el && el.closest('[data-sitemap-close], a[href]'))) close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
})();
