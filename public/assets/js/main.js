/* 
    1 ==> Menu Icon
    2 ==> Menu
    3 ==> Client Logo Slider
    4 ==> Pricing Table
    5 ==> Accordion
    6 ==> Number Counter Up
    7 ==> Isotop
    8 ==> Home V2 Testimonial Sider
    9 ==> Footer Menu
    10 ==> Deomo Marque Slider
    11 ==> Scroll To Top Button + Scroll Progress
    12 ==> Sticky Header
    13 ==> Preloadr
    14 ==> Lenis smooth scrolling
*/

// Menu Icon
document.addEventListener("DOMContentLoaded", function() {
    document.querySelectorAll('.main-menu ul li').forEach(function (listItem) {
        const subMenu = listItem.querySelector('.sub-menu, .mega-menu');
        if (subMenu) {
            const anchor = listItem.querySelector('button');
            if (anchor) {
                const svgIcon = `
                    <svg class="fill-current" width="12" height="7" viewBox="0 0 12 7" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M0.264139 0.267679C0.433317 0.0962844 0.662742 0 0.901961 0C1.14118 0 1.37061 0.0962844 1.53978 0.267679L6.00545 4.7932L10.4711 0.267679C10.6413 0.101142 10.8691 0.00899045 11.1057 0.0110735C11.3422 0.0131565 11.5685 0.109307 11.7358 0.278816C11.903 0.448325 11.9979 0.677629 12 0.917342C12.002 1.15705 11.9111 1.388 11.7468 1.56042L6.64327 6.73232C6.47409 6.90372 6.24467 7 6.00545 7C5.76623 7 5.5368 6.90372 5.36762 6.73232L0.264139 1.56042C0.0950107 1.38898 0 1.15648 0 0.914052C0 0.671626 0.0950107 0.439126 0.264139 0.267679Z"/>
                    </svg>`;
                anchor.insertAdjacentHTML('beforeend', svgIcon);
            }
        }
    });
});


// Menu
function menuToggle() {
  const menuToggleBtn = document.querySelector('.menuToggle');
  const mainMenu = document.querySelector('.main-menu');
  if (!(menuToggleBtn && mainMenu)) return;

  // ---------------------------
  // Mobile: publish the expanded panel's height so the navbar's background
  // layer can stretch down and cover it (one surface, no seam).
  //
  // PERF: the layer carries a backdrop-filter, so resizing it is expensive.
  // It must therefore animate ONCE per user action, exactly like the panel it
  // covers — never track the panel frame by frame. Every height we hand it is a
  // measured END state, so a single CSS transition does the work. Two rules
  // that follow from that:
  //   * the variable lives on .header-area, not :root — a custom property on
  //     the root invalidates styles for the whole document on every write;
  //   * the ResizeObserver is only a safety net (font loads, rotation) and
  //     stays muted while an animation owns the value.
  // ---------------------------
  const headerArea = document.querySelector('.header-area');
  const surface = headerArea || document.documentElement;

  function setMenuHeight(px) {
    surface.style.setProperty('--menu-height', `${Math.max(0, px)}px`);
  }

  function syncMenuHeight() {
    const open = mainMenu.classList.contains('menu-active');
    setMenuHeight(open ? mainMenu.getBoundingClientRect().height : 0);
  }

  // Arms the surface's transition duration for one animation window.
  let menuAnimTimer = null;
  function animateMenuSurface() {
    document.body.classList.add('menu-animating');
    if (menuAnimTimer) clearTimeout(menuAnimTimer);
    menuAnimTimer = setTimeout(() => {
      document.body.classList.remove('menu-animating');
      menuAnimTimer = null;
    }, PANEL_MS);
  }

  // Retarget the surface at a panel height we already know is the end state, so
  // it animates in parallel with the submenu on the same curve.
  function retargetMenuSurface(finalHeight) {
    if (!mainMenu.classList.contains('menu-active')) return;
    animateMenuSurface();
    setMenuHeight(finalHeight);
  }

  // Measures the panel height for a hypothetical end state: `expand` shown at
  // its natural size, everything in `collapse` removed from layout. Must run
  // BEFORE any animation starts — a panel mid-transition still occupies its old
  // height, which is what made switching between submenus over-predict.
  // All inline styles it touches are restored, and nothing is painted in
  // between, so the measurement is invisible.
  function measureMenuHeight({ expand = null, collapse = [] } = {}) {
    const saved = [];
    const stash = (el) => {
      saved.push([
        el,
        el.style.transition,
        el.style.display,
        el.style.height,
        el.style.paddingTop,
        el.style.paddingBottom,
      ]);
      // Transitions OFF while we pose the hypothetical state. `padding` is a
      // transitioning property here, so the style flush below would otherwise
      // kick off a real padding animation towards the measured state and leave
      // it in flight — that was the bump at the start of an open.
      el.style.transition = 'none';
    };

    collapse.forEach((el) => {
      stash(el);
      el.style.display = 'none';
    });
    if (expand) {
      stash(expand);
      expand.style.display = 'block';
      expand.style.height = 'auto';
      expand.style.paddingTop = '';
      expand.style.paddingBottom = '';
    }

    const height = mainMenu.getBoundingClientRect().height;

    saved.forEach(([el, , display, h, pt, pb]) => {
      el.style.display = display;
      el.style.height = h;
      el.style.paddingTop = pt;
      el.style.paddingBottom = pb;
    });
    void mainMenu.getBoundingClientRect(); // commit the restore, still un-animated
    saved.forEach(([el, transition]) => {
      el.style.transition = transition;
    });
    return height;
  }

  // One prediction per click, covering every panel the click will move.
  function predictMenuSurface(opts) {
    if (!mainMenu.classList.contains('menu-active')) return;
    retargetMenuSurface(measureMenuHeight(opts));
  }

  if (typeof ResizeObserver !== 'undefined') {
    let queued = false;
    new ResizeObserver(() => {
      if (!mainMenu.classList.contains('menu-active')) return;
      if (document.body.classList.contains('menu-animating')) return;
      if (queued) return; // coalesce to one write per frame
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (
          mainMenu.classList.contains('menu-active') &&
          !document.body.classList.contains('menu-animating')
        ) {
          syncMenuHeight();
        }
      });
    }).observe(mainMenu);
  }

  // ---------------------------
  // Accordion helpers, shared by every submenu path so opening, closing and
  // switching all animate identically.
  // Vertical padding is animated together with the height: the panels carry
  // 20px of their own padding, which would otherwise stay behind as a visible
  // strip until display:none lands at the end of the transition.
  // ---------------------------
  // Must match --menu-anim-duration in components.css.
  const PANEL_MS = 350;

  function clearPanelTimer(panel) {
    if (panel._panelTimer) {
      clearTimeout(panel._panelTimer);
      panel._panelTimer = null;
    }
  }

  // Collapsed, no transition — for initial state and full menu resets.
  function collapsePanelNow(panel) {
    clearPanelTimer(panel);
    panel.style.overflow = 'hidden';
    panel.style.display = 'none';
    panel.style.height = '0';
    panel.style.paddingTop = '0px';
    panel.style.paddingBottom = '0px';
  }

  function openPanel(panel) {
    clearPanelTimer(panel);
    const prevTransition = panel.style.transition;
    // Transitions OFF for the measure-then-collapse dance, so the intermediate
    // expanded state can't seed an animation. Only the final change animates.
    panel.style.transition = 'none';
    panel.style.overflow = 'hidden';
    panel.style.display = 'block';
    // Measure the natural height. This must be the element's real box
    // (border-box, sub-pixel), NOT scrollHeight: the timer below releases height
    // to `auto`, and scrollHeight is rounded and ignores a last child's bottom
    // margin, so any mismatch snapped at the end of the animation.
    panel.style.height = 'auto';
    panel.style.paddingTop = '';
    panel.style.paddingBottom = '';
    const target = panel.getBoundingClientRect().height;
    panel.style.height = '0';
    panel.style.paddingTop = '0px';
    panel.style.paddingBottom = '0px';
    void panel.getBoundingClientRect(); // commit the collapsed baseline
    panel.style.transition = prevTransition; // transitions back on
    panel.style.height = target + 'px';
    panel.style.paddingTop = '';
    panel.style.paddingBottom = '';
    panel._panelTimer = setTimeout(() => {
      panel.style.height = ''; // back to auto so nested panels can grow it
      panel._panelTimer = null;
    }, PANEL_MS);
  }

  function closePanel(panel) {
    if (getComputedStyle(panel).display === 'none') {
      collapsePanelNow(panel);
      return;
    }
    clearPanelTimer(panel);
    const prevTransition = panel.style.transition;
    panel.style.transition = 'none';
    panel.style.overflow = 'hidden';
    // Pin the current height: an open panel sits at height:auto, and auto -> 0
    // cannot interpolate, which is why switching used to snap instead of
    // compressing. Same reason as in openPanel, pin the real rendered box.
    panel.style.height = panel.getBoundingClientRect().height + 'px';
    panel.style.paddingTop = '';
    panel.style.paddingBottom = '';
    void panel.getBoundingClientRect(); // commit the pinned baseline
    panel.style.transition = prevTransition; // transitions back on
    panel.style.height = '0';
    panel.style.paddingTop = '0px';
    panel.style.paddingBottom = '0px';
    panel._panelTimer = setTimeout(() => {
      panel.style.display = 'none';
      panel._panelTimer = null;
    }, PANEL_MS);
  }

  // Hands the panel back to CSS completely.
  function clearPanelStyles(panel) {
    clearPanelTimer(panel);
    ['display', 'height', 'padding-top', 'padding-bottom', 'overflow', 'transition']
      .forEach((prop) => panel.style.removeProperty(prop));
  }

  // ---------------------------
  // Breakpoint guard: an open mobile menu must not survive into desktop layout,
  // or the bar keeps the expanded panel's height and the page looks broken.
  // The breakpoint itself is NOT duplicated here — it is read off the
  // hamburger, which CSS hides at >= lg. Move --breakpoint-lg and this follows.
  // ---------------------------
  // Is the mobile nav in play? Derived from the hamburger (CSS hides it at
  // >= lg), so the breakpoint is never duplicated in JS. EVERY handler that
  // writes accordion styles must gate on this: on desktop the panels are
  // `display: flex !important`, so the helpers would happily animate them and
  // leave inline `padding: 0` behind — which the vendor's desktop rules do NOT
  // override, flattening the dropdowns for good.
  function isMobileNav() {
    return getComputedStyle(menuToggleBtn).display !== 'none';
  }

  let mobileNav = null;
  function syncMenuToBreakpoint() {
    const isMobile = isMobileNav();
    if (isMobile === mobileNav) return; // not a crossing
    mobileNav = isMobile;
    if (isMobile) return; // entering mobile: the CSS defaults close everything

    // Entering desktop: drop the open state...
    menuToggleBtn.classList.remove('is-active');
    mainMenu.classList.remove('menu-active');
    document.body.classList.remove('menu-overlay', 'menu-animating');
    if (menuAnimTimer) {
      clearTimeout(menuAnimTimer);
      menuAnimTimer = null;
    }
    setMenuHeight(0);
    // ...and every inline style the mobile menu left behind. The vendor's
    // desktop rules force `display` and `height` with !important but NOT
    // `padding`, so a stale padding:0 would flatten the dropdowns.
    mainMenu.querySelectorAll('li').forEach((li) => li.classList.remove('active'));
    mainMenu
      .querySelectorAll('.sub-menu, .mega-menu, .mega-menu-list')
      .forEach(clearPanelStyles);
  }

  window.addEventListener('resize', syncMenuToBreakpoint);

  // ---------------------------
  // Mega-menu inner dropdowns
  // ---------------------------
  function enhanceMegaMenu(mainMenuEl) {
    const megaContainers = mainMenuEl.querySelectorAll('.mega-menu');

    megaContainers.forEach((mega) => {
      // Prevent parent <li> delegation from firing for clicks inside mega
      mega.addEventListener('click', (e) => e.stopPropagation(), { passive: true });

      const items = mega.querySelectorAll('.megamenu-item');

      items.forEach((item) => {
        const btn  = item.querySelector('.megamenu-item-toogle');
        const list = item.querySelector('.mega-menu-list');
        if (!btn || !list) return;

        // Initial state for smooth accordion
        if (!item.classList.contains('active')) {
          collapsePanelNow(list);
        }

        btn.addEventListener('click', (e) => {
          if (!isMobileNav()) return; // desktop shows every list expanded
          e.preventDefault();
          e.stopPropagation();

          const isActive = item.classList.contains('active');

          const siblingLists = [];
          items.forEach((sib) => {
            if (sib === item) return;
            const sibList = sib.querySelector('.mega-menu-list');
            if (sibList) siblingLists.push(sibList);
          });

          // Predict the end state of ALL of them at once, before anything moves.
          predictMenuSurface({
            expand: isActive ? null : list,
            collapse: isActive ? siblingLists.concat(list) : siblingLists,
          });

          // Close siblings within the same mega container (accordion behavior).
          // They compress on the same curve as the new one expands.
          items.forEach((sib) => {
            if (sib === item) return;
            sib.classList.remove('active');
            const sibList = sib.querySelector('.mega-menu-list');
            if (sibList) closePanel(sibList);
          });

          // Toggle current
          if (!isActive) {
            item.classList.add('active');
            openPanel(list);
          } else {
            item.classList.remove('active');
            closePanel(list);
          }
        }, { passive: false });
      });
    });
  }

  // ---------------------------
  // Hamburger toggle (open/close main menu)
  // ---------------------------
  menuToggleBtn.addEventListener('click', () => {
    menuToggleBtn.classList.toggle('is-active');
    mainMenu.classList.toggle('menu-active');
    document.body.classList.toggle('menu-overlay');

    // Reset ALL submenus (top-level + mega siblings)
    mainMenu.querySelectorAll('li').forEach((li) => {
      li.classList.remove('active');
      li.querySelectorAll('.sub-menu, .mega-menu, .mega-menu-list')
        .forEach((sub) => closePanel(sub));
    });

    animateMenuSurface(); // arm the duration BEFORE the height changes
    syncMenuHeight();
  });

  // ---------------------------
  // Top-level submenu delegation (excludes clicks inside .mega-menu)
  // ---------------------------
  mainMenu.addEventListener('click', (e) => {
    if (!isMobileNav()) return; // desktop opens these on hover, via CSS only
    const li = e.target.closest('li');
    if (!li) return;

    // Ignore if click happens inside a mega-menu; that is handled by enhanceMegaMenu()
    if (li.closest('.mega-menu')) return;

    // Does this li have a standard dropdown?
    if (li.querySelector('.sub-menu, .mega-menu')) {
      const subMenu = li.querySelector('.sub-menu, .mega-menu');
      if (!subMenu) return;

      const isActive = li.classList.contains('active');
      const siblings = li.parentElement?.querySelectorAll(':scope > li') || [];
      const siblingPanels = [];
      siblings.forEach((item) => {
        if (item === li) return;
        item
          .querySelectorAll(':scope > .sub-menu, :scope > .mega-menu')
          .forEach((sub) => siblingPanels.push(sub));
      });

      // Predict the end state of ALL of them at once, before anything moves.
      predictMenuSurface({
        expand: isActive ? null : subMenu,
        collapse: isActive ? siblingPanels.concat(subMenu) : siblingPanels,
      });

      // Toggle current li
      if (!isActive) {
        // ORDER MATTERS: openPanel FIRST, then .active. openPanel is what takes
        // the panel out of `display: none`, and its forced reflow renders the
        // items once in the closed state — which is the only way their
        // opacity:0 -> 1 fade has a start value to interpolate from. Adding
        // .active first (as this did) meant the items' first rendered style was
        // already opacity:1, so the fade silently did nothing. openPanel leaves
        // its own height change unflushed, so the height and the fade still
        // begin in the same style update.
        openPanel(subMenu);
        li.classList.add('active');
      } else {
        li.classList.remove('active');
        closePanel(subMenu);
      }

      // Close other siblings (top-level only)
      siblings.forEach((item) => {
        if (item === li) return;
        item.classList.remove('active');
        item
          .querySelectorAll(':scope > .sub-menu, :scope > .mega-menu')
          .forEach((sub) => closePanel(sub));
      });
    }
  });

  // ---------------------------
  // Close menu on outside click
  // ---------------------------
  document.addEventListener('click', (e) => {
    const clickedInsideMenu = mainMenu.contains(e.target);
    const clickedToggle     = menuToggleBtn.contains(e.target);
    if (clickedInsideMenu || clickedToggle) return;
    // Desktop has nothing to close (the dropdowns are hover-driven), and
    // running the reset there flattens their padding — any outside click,
    // e.g. the back-to-top button, used to do exactly that.
    if (!isMobileNav()) return;

    menuToggleBtn.classList.remove('is-active');
    mainMenu.classList.remove('menu-active');
    document.body.classList.remove('menu-overlay');

    // Reset everything
    mainMenu.querySelectorAll('li').forEach((li) => {
      li.classList.remove('active');
      li.querySelectorAll('.sub-menu, .mega-menu, .mega-menu-list')
        .forEach((sub) => closePanel(sub));
    });

    animateMenuSurface(); // arm the duration BEFORE the height changes
    syncMenuHeight();
  });

  enhanceMegaMenu(mainMenu);
  // Runs last: on a desktop-width load this strips the collapsed inline styles
  // enhanceMegaMenu just wrote, so CSS alone drives the desktop dropdowns.
  syncMenuToBreakpoint();
}
menuToggle();

// Client Logo Slider
function initLogoSlider(selector, options = {}) {
  // Stessa ragione della guardia sul testimonial-slider: Swiper lo carica solo
  // la pagina che ha uno slider, e questa funzione viene chiamata comunque
  // (in fondo al file, su '.logo-auto-slider'). Senza questa riga, su ogni
  // pagina senza Swiper parte un ReferenceError.
  if (typeof Swiper === 'undefined' || !document.querySelector(selector)) return null;

  const defaults = {
    spaceBetween: 50,
    centeredSlides: true,
    speed: 2000,
    slidesPerView: 'auto',
    loop: true,
    allowTouchMove: false,
    observer: true,
    observeParents: true,
    autoplay: {
      delay: 1,
      disableOnInteraction: false,
      pauseOnMouseEnter: false
    }
  };

  const cfg = Object.assign({}, defaults, options);
  const swiper = new Swiper(selector, cfg);

  // lightweight debounce
  const debounce = (fn, wait = 120) => {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), wait); };
  };

  const restart = () => {
    try {
      swiper.update?.();
      swiper.loopFix?.();
      if (swiper.autoplay) {
        swiper.autoplay.stop?.();
        swiper.autoplay.start?.();
      }
    } catch (e) {}
  };

  const safeRestart = debounce(restart, 120);

  window.addEventListener('resize', safeRestart);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') restart();
  });
  setTimeout(restart, 50);
  return swiper;
}
const logoSlider = initLogoSlider('.logo-auto-slider');


// Pricing Table
document.addEventListener("DOMContentLoaded", () => {
  const e = document.getElementById("priceToggle");
  if (!e) return;
  const t = document.querySelectorAll(".price");
  const s = document.querySelectorAll(".period");
  const o = ["$19", "$49", "$99"];
  const l = ["$190", "$490", "$990"];

  e.addEventListener("change", () => {
    const i = e.checked;
    t.forEach((el, idx) => {
      el.textContent = i ? l[idx] : o[idx];
    });
    s.forEach(el => {
      el.textContent = i ? "/year" : "/mo";
    });
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const e = document.getElementById("priceToggle2");
  if (!e) return;
  const t = document.querySelectorAll(".price2");
  const s = document.querySelectorAll(".period2");
  const o = ["Free", "$49", "$99"];
  const l = ["Free", "$490", "$990"];

  e.addEventListener("change", () => {
    const i = e.checked;
    t.forEach((el, idx) => {
      el.textContent = i ? l[idx] : o[idx];
    });
    s.forEach(el => {
      el.textContent = i ? "/year" : "/mo";
    });
  });
});

// Accordion
const faqHeads = document.querySelectorAll('.faq-head');
faqHeads.forEach((faqHead) => {
    faqHead.addEventListener('click', function () {
        const parent = this.parentElement;
        const faqBody = parent.querySelector('.faq-body');

        document.querySelectorAll('.faq-wrapper .single-faq').forEach((faq) => {
            if (faq !== parent) {
                faq.classList.remove('active');
                const body = faq.querySelector('.faq-body');
                if (body) {
                    body.style.height = body.scrollHeight + 'px';
                    setTimeout(() => {
                        body.style.height = '0';
                    }, 10);
                    setTimeout(() => (body.style.display = 'none'), 300);
                }
            }
        });

        if (parent.classList.contains('active')) {
            parent.classList.remove('active');
            faqBody.style.height = faqBody.scrollHeight + 'px';
            setTimeout(() => {
                faqBody.style.height = '0';
            }, 10);
            setTimeout(() => (faqBody.style.display = 'none'), 300);
        } else {
            parent.classList.add('active');
            faqBody.style.display = 'block';
            const height = faqBody.scrollHeight + 'px';
            faqBody.style.height = '0';
            setTimeout(() => {
                faqBody.style.height = height;
            }, 10);
            setTimeout(() => (faqBody.style.height = ''), 300);
        }
    });
});

// Number Counter Up
function initCounterUp(selector = '.counter', threshold = 0.5, duration = 1000) {
  const counters = document.querySelectorAll(selector);

  const startCounting = (counter) => {
    const target = +counter.getAttribute('data-target');
    const startTime = performance.now();

    const update = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const value = Math.floor(progress * target);
      counter.innerText = value.toLocaleString();

      if (progress < 1) requestAnimationFrame(update);
    };

    requestAnimationFrame(update);
  };

  const observer = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        startCounting(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold });

  counters.forEach(counter => observer.observe(counter));
}
document.addEventListener('DOMContentLoaded', () => {
  initCounterUp('.counter', 0.5, 1500);
});

// Isotop + GSAP Animation
(function () {
  const grid = document.getElementById('integration-grid');
  if (!grid) return;

  const items   = Array.from(grid.querySelectorAll('.integration-card'));
  const filters = document.getElementById('filters');

  function matches(el, cat) {
    if (cat === '*') return true;
    const cats = (el.getAttribute('data-cat') || '').trim().split(/\s+/);
    return cats.includes(cat);
  }

  function applyFilter(cat){
  let i = 0;

  items.forEach(el => {
    if (matches(el, cat)) {
      el.style.display = 'block';

      gsap.fromTo(el,
        { y: 40, opacity: 0, scale: 0.9 },
        { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: "power2.out", delay: i * 0.05 }
      );

      i++;

    } else {
      el.style.display = 'none';
      gsap.killTweensOf(el);
    }
  });
}

  if (filters) {
    filters.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;

      filters.querySelectorAll('.integration-button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      applyFilter(btn.dataset.filter);
    });
  }

  applyFilter('*');
})();

// Home V2 Testimonial Sider
// Swiper non sta più nel layout: lo carica solo la pagina che ha davvero uno
// slider (blocco `vendor_scripts` in index-2.html.twig). Senza questa guardia,
// su ogni altra pagina qui partirebbe un ReferenceError che fermerebbe main.js
// a metà, e con lui tutto ciò che viene dopo — menu del footer compreso.
if (typeof Swiper !== 'undefined' && document.querySelector('.testimonial-slider')) {
  new Swiper('.testimonial-slider', {
    loop: true,
    speed: 1000,
    autoplay: {
      delay: 2000,
      disableOnInteraction: false,
      pauseOnMouseEnter: true,
    },
    slidesPerView: 3,
    paginationClickable: true,
    spaceBetween: 20,
    autoHeight: true,
    breakpoints: {
      1920: {
        slidesPerView: 3,
      },
      1028: {
        slidesPerView: 2,
      },
      640: {
        slidesPerView: 1,
      }
    },
    navigation: {
      nextEl: ".tmnl-slider-next",
      prevEl: ".tmnl-slider-prev",
    },
  });
}


// Footer Menu
document.addEventListener('DOMContentLoaded', function () {
  const menuToggles = document.querySelectorAll('.footer-menu-toggle');
  const menuLists = document.querySelectorAll('.footer-menu-list');

  function isMobile() {
    return window.matchMedia("(max-width: 640px)").matches;
  }

  menuToggles.forEach((menuToggle, index) => {
    menuToggle.addEventListener('click', function () {
      if (!isMobile()) return;

      const correspondingMenuList = menuLists[index];

      menuToggle.classList.toggle('active');
      correspondingMenuList.classList.toggle('active');

      menuToggles.forEach((otherMenuToggle, otherIndex) => {
        if (otherIndex !== index) {
          otherMenuToggle.classList.remove('active');
          menuLists[otherIndex].classList.remove('active');
        }
      });
    });
  });

  window.addEventListener('resize', function () {
    if (!isMobile()) {
      menuToggles.forEach(btn => btn.classList.remove('active'));
      menuLists.forEach(list => list.classList.remove('active'));
    }
  });
});


// Deomo Marque Slider
const marqueeSliderEl = document.querySelector('.marquee-slider');
if (marqueeSliderEl) {
  const marqueeSwiper = new Swiper('.marquee-slider', {
    slidesPerView: 'auto',
    spaceBetween: 0,
    loop: true,
    freeMode: true,
    freeModeMomentum: false,
    animationSpeed: 1000,
    speed: 4000,
    allowTouchMove: true,
    grabCursor: true,
    autoplay: {
      delay: 0,
      disableOnInteraction: false,
      pauseOnMouseEnter: true
    }
  });

  // marqueeSwiper.el.addEventListener("mouseenter", () => {
  //   marqueeSwiper.autoplay.stop();
  //   marqueeSwiper.setTranslate(marqueeSwiper.getTranslate());
  // });

  // marqueeSwiper.el.addEventListener("mouseleave", () => {
  //   marqueeSwiper.autoplay.start();
  // });
}

// Only one programmatic page scroll may own the page at a time (the hero arrow
// and the scroll-to-top button would otherwise fight over the scroll position),
// and any real user input must win over it.
let pageScrollTween = null

function killPageScrollTween() {
  pageScrollTween && pageScrollTween.kill()
  pageScrollTween = null
}
window.addEventListener('wheel', killPageScrollTween, { passive: true })
window.addEventListener('touchstart', killPageScrollTween, { passive: true })
window.addEventListener('keydown', killPageScrollTween)

// Travel time in seconds for both buttons, so they feel like the same control.
const PAGE_SCROLL_DURATION = 1.2

// Animate the NATIVE scroll position — the same channel a real user scroll
// uses — and let ScrollSmoother lag the content behind it as usual.
// Two reasons not to hand this to smoother.scrollTo(y, true):
//  - it has no duration of its own, it borrows the smoother's `smooth` (0.8s)
//    and, on touch, `smoothTouch` (0.1s), so the same tap was a jump-cut on a
//    phone and a glide on a laptop;
//  - tweening smoother.scrollTop instead flags its "jump, don't smooth" path
//    (pausing the scrub tween and forcing it to its end every frame), which
//    left the smoother desynced: the next programmatic scroll moved the
//    scrollbar while the content stayed frozen until a manual scroll.
function smoothScrollPageTo(y) {
  killPageScrollTween()
  const pos = { y: window.scrollY }
  pageScrollTween = gsap.to(pos, {
    y,
    duration: PAGE_SCROLL_DURATION,
    ease: 'power2.inOut',
    onUpdate() {
      window.scrollTo(0, pos.y)
    },
    onComplete() {
      pageScrollTween = null
    },
  })
}

// Scroll To Top Button + Scroll Progress
function scrollToTop() {
  const progress = document.getElementById('progress')
  const scrollProgress = document.querySelector('.progress')
  const targetElement = document.documentElement

  progress.addEventListener('click', () => {
    smoothScrollPageTo(0)
  });
  window.addEventListener('scroll', () => {
    const scrollTop = window.scrollY
    const scrollHeight = targetElement.scrollHeight - window.innerHeight
    const scrollValue = Math.round((scrollTop * 100) / scrollHeight)

    // Colours come from --progress-fill / --progress-track on .progress
    // (sections.css) so the palette lives in CSS, not here.
    if (scrollTop > 100) {
      scrollProgress.classList.add('setvissible')
      scrollProgress.style.background = `conic-gradient(var(--progress-fill) ${scrollValue}% , var(--progress-track) ${scrollValue}%)`
    } else {
      scrollProgress.classList.remove('setvissible')
      scrollProgress.style.background = `conic-gradient(var(--progress-fill) 0%, var(--progress-track) 0%)`
    }
  })
}
scrollToTop()

// Hero arrow -> next section, on the same eased travel as the scroll-to-top
// button (smoothScrollPageTo above). The target is the hero's next sibling
// section, not a hardcoded selector, so reordering the home page can't leave
// this pointing at the wrong thing. The smoother is resolved lazily because
// ScrollSmoother.create() runs further down this file; by click time it exists.
function heroScrollNext() {
  const trigger = document.querySelector('[data-hero-scroll-next]')
  if (!trigger) return

  const hero = trigger.closest('[data-hero-section]')
  const next = hero && hero.nextElementSibling
  if (!next) return

  trigger.addEventListener('click', () => {
    const smoother = ScrollSmoother.get()
    if (!smoother) {
      next.scrollIntoView({ behavior: 'smooth' })
      return
    }
    smoothScrollPageTo(smoother.offset(next, 'top top'))
  })
}
heroScrollNext()

function raf(time) {
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);


const smoother = ScrollSmoother.create({
  wrapper: "#smooth-wrapper",
  content: "#smooth-content",
  smooth: 0.8,
  effects: true,
  smoothTouch: 0.1,
});


function initAnimations() {
    /**
     * ALL EXISTING ANIMATION CODES GO HERE
     * 1.1-> animation Global variable 
     * 1.2-> sticky card 
     * 1.3-> Reuseable Heading animation script  
     * 1.4-> Multiple glass card section    
     * 1.5-> Newsletter glass card section    
     * 2.1-> Demo Animation Script    
     * 2.2-> Choose US animation script  
     * 3.1-> home version one Hero animation
     * 3.2-> home version one Team animation
     * 3.3-> home version one Team animation
     * 3.4-> home version one App animation
     * 4.1-> home version Two Hero animation
     * 4.1-> home version Two review animation
     * 4.2-> home version one Hero animation
     * 4.3-> home version Two Testimonial animation
     * etc...
     */
    //----------------------------------------------
    //1.1=>animation Global variable 
    //----------------------------------------------
      const sharedFrom = { y: 60, opacity: 0, filter: "blur(16px)" };
      const sharedTo = { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power3.out" };
    //----------------------------------------------
    //1.2=>sticky card animation start here
    //----------------------------------------------
    let mm = gsap.matchMedia();

    mm.add("(min-width: 767px)", () => {

      const cards = gsap.utils.toArray(".sticky-card");
      const offset = 70;

      cards.forEach((card, index) => {

        // ✅ If index is 0 or 1 → no offset
        const startOffset = index < 2 
          ? 80 
          : 80 + (index - 1) * offset;
        gsap.to(card, {
          scrollTrigger: {
            trigger: card,
            start: `top top+=${startOffset}`,
            endTrigger: ".process-end",
            end: "top top+=300",
            pin: true,
            pinSpacing: false,
            scrub: true,
          },
        });

      });

    });

    //----------------------------------------------
    //1.3=>Reuseable Heading animation script  
    //----------------------------------------------
    const demoHeading = document.querySelectorAll('[data-section-title]');

    if (demoHeading.length) {
      demoHeading.forEach(section => {
        const subtitle = section.querySelector('[data-subtitle]');
        const title = section.querySelector('[data-title]');
        const excerpt = section.querySelector('[data-excerpt]');

        const tl = gsap.timeline({ paused: true });

        if (subtitle) {
          tl.fromTo(
            subtitle, 
            { ...sharedFrom, scale: 0.8 },
            { ...sharedTo, scale: 1 }, 
            0
          );
        }

        if (title) {
          tl.fromTo(title, sharedFrom, { ...sharedTo }, "-=0.6");
        }

        if (excerpt) {
          tl.fromTo(excerpt, sharedFrom, { ...sharedTo }, "-=0.6");
        }

        // ScrollTrigger attached separately to timeline
        ScrollTrigger.create({
          trigger: section,
          start: "top 80%",
          end: "top 40%",
          animation: tl,
          toggleActions: "play none none none",
          invalidateOnRefresh: true,
          // markers: true,
        });
      });

      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    //1.4=> Multiple glass card section  
    //----------------------------------------------
    const sttrWrapper = document.querySelectorAll('[data-sttr-wrapper]');
    if (sttrWrapper.length) {
        sttrWrapper.forEach(sttrWrapper => {
            const sttrCards = sttrWrapper.querySelectorAll('[data-sttr-card]');
            const tl = gsap.timeline({ paused: true });
            if (sttrCards) {
              sttrCards.forEach(sttrCard => {
                tl.fromTo(sttrCard, {y: 100, opacity: 0, filter: "blur(16px)"}, { 
                  y: 0, opacity: 1, filter: "blur(0px)", ease: "power3.out",
                  duration: 0.6,
                  stagger: 0.04,
                } ,"-=0.4");
              })
            }
            // ScrollTrigger attached separately to timeline
            ScrollTrigger.create({
              trigger: sttrWrapper,
              start: "top 80%",
              end: "top 40%",
              animation: tl,
              toggleActions: "play none none none",
              invalidateOnRefresh: true,
              //markers: true,
            });
            // In case layout shifts (fonts/images load), refresh triggers
            ScrollTrigger.refresh();
        })

    }
    //----------------------------------------------
    //1.5=> Newsletter glass card section  
    //----------------------------------------------
    const newsletterWrapper = document.querySelectorAll('[data-newsletter-wrapper]');
    if (newsletterWrapper.length) {
        newsletterWrapper.forEach(sttrWrapper => {
            const title = sttrWrapper.querySelector('[data-news-title]');
            const excerpt = sttrWrapper.querySelector('[data-news-excerpt]');
            const button = sttrWrapper.querySelector('[data-news-button]');
            const video = sttrWrapper.querySelector('[data-news-video]');
            const tl = gsap.timeline({ paused: true });
            if (sttrWrapper) {
              tl.fromTo(sttrWrapper, {y: 100, opacity: 0, filter: "blur(16px)"}, { 
                y: 0, opacity: 1, filter: "blur(0px)", ease: "power3.out",
                duration: 0.6,
              } ,0);
            }
            if (video) {
              tl.fromTo(video, {x: 100, opacity: 0, filter: "blur(16px)"}, { 
                x: 0, opacity: 1, filter: "blur(0px)", ease: "power3.out",
                duration: 0.8,
              } ,"-=0.6");
            }
            if (title) {
              tl.fromTo(title, sharedFrom, { ...sharedTo }, "-=0.6");
            }

            if (excerpt) {
              tl.fromTo(excerpt, sharedFrom, { ...sharedTo }, "-=0.6");
            }
            if (button) {
              tl.fromTo(
                button, 
                { ...sharedFrom },
                { ...sharedTo }, 
                "-=0.6"
              );
            }
            // ScrollTrigger attached separately to timeline
            ScrollTrigger.create({
              trigger: sttrWrapper,
              start: "top 80%",
              end: "top 40%",
              animation: tl,
              toggleActions: "play none none none",
              invalidateOnRefresh: true,
              //markers: true,
            });
            // In case layout shifts (fonts/images load), refresh triggers
            ScrollTrigger.refresh();
        })

    }
    //----------------------------------------------
    //2.1=> Demo Animation Script  
    //----------------------------------------------
    const demoHero = document.querySelector('.demo-banner');

    if (demoHero) {
        const header = document.querySelector('.header-wrapper');
        const title = demoHero.querySelector('h1');
        const excerpt = demoHero.querySelector('p');
        const sttrCard = demoHero.querySelectorAll('.sttr-card');
        const marquee = demoHero.querySelectorAll('[data-slider-animi]');

        const tl = gsap.timeline({ paused: true });

        if (title) {
          tl.fromTo(title, sharedFrom, { ...sharedTo }, 0);
        }

        if (excerpt) {
          tl.fromTo(excerpt, sharedFrom, { ...sharedTo }, "-=0.6");
        }
        if (sttrCard) {
          sttrCard.forEach(sttrCard => {
            tl.fromTo(sttrCard, sharedFrom, { 
              ...sharedTo,
              stagger: 0.05,
            }, "-=0.6");
          })
        }
        if (header) {
          tl.fromTo(
            header, 
            { y: -100, opacity: 0,filter: "blur(16px)"  },
            { y: 0, opacity: 1, duration: 0.6,filter: "blur(0px)" , ease: "power3.out" }, 
            "-=0.8"
          );
        }
        if (marquee) {
          tl.fromTo(
            marquee, 
            { y:100,scale: 0.85, opacity: 0,filter: "blur(16px)" },
            { y:0,scale: 1, opacity: 1, duration: 1.2,filter: "blur(0px)" , ease: "power3.out" }, 
            "-=0.8"
          );
        }
        // ScrollTrigger attached separately to timeline
        ScrollTrigger.create({
          trigger: demoHero,
          start: "top 80%",
          end: "top 40%",
          animation: tl,
          toggleActions: "play none none none",
          invalidateOnRefresh: true,
          // markers: true,
        });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    //2.2=> Choose US animation script  
    //----------------------------------------------
    const chooseUs = document.querySelector('.choose-us');

    if (chooseUs) {
        const ChooseSttrCards = chooseUs.querySelectorAll('.c-sttr-card');

        const tl = gsap.timeline({ paused: true });
        if (ChooseSttrCards) {
          ChooseSttrCards.forEach(sttrCard => {
            tl.fromTo(sttrCard, {y: 100, opacity: 0, filter: "blur(16px)"}, { 
              y: 0, opacity: 1, filter: "blur(0px)", ease: "power3.out",
              duration: 0.6,
              stagger: 0.03,
            } ,"-=0.3");
          })
        }
        // ScrollTrigger attached separately to timeline
        ScrollTrigger.create({
          trigger: chooseUs,
          start: "top 80%",
          end: "top 40%",
          animation: tl,
          toggleActions: "play none none none",
          invalidateOnRefresh: true,
          //markers: true,
        });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    //3.1=>home version one Hero animation
    //----------------------------------------------
    const homeV1Hero = document.querySelector('[data-hero-section]');

    if (homeV1Hero) {
      const header = document.querySelector('.header-wrapper');
      const headerShadow = document.querySelector('[data-header-shadow]');
      const bgShape = homeV1Hero.querySelector('[data-bg-shape]');
      const subtitle = homeV1Hero.querySelector('[data-subtitle]');
      const title = homeV1Hero.querySelector('[data-title]');
      const excerpt = homeV1Hero.querySelector('[data-excerpt]');
      const button = homeV1Hero.querySelector('[data-button]');
      const thumbnail = homeV1Hero.querySelector('[data-thumbnail]');

      const tl = gsap.timeline({ paused: true });

      // Both headline lines enter as ONE tween, so they share start, duration
      // and ease exactly. The vendor ran them as two: [data-subtitle] was a
      // small badge above the title (position 0 + delay 0.4 => starts at 0.4)
      // and the title followed at "-=0.6" => 0.6. Now that [data-subtitle] is
      // the second line of the same headline (an <h2>), that 0.2s offset read
      // as an unintended stagger. Keeping the 0.4 delay at position 0 leaves the
      // rest of the chain below (each "-=0.6") landing exactly where it did.
      const titleLines = [title, subtitle].filter(Boolean);
      if (titleLines.length) {
        tl.fromTo(titleLines, sharedFrom, { ...sharedTo, delay: 0.4 }, 0);
      }
      if (excerpt) {
        tl.fromTo(excerpt, sharedFrom, { ...sharedTo }, "-=0.6");
      }
      if (bgShape) {
        // Zoom IN from full size: never below scale 1 and no y offset, so the
        // image edges stay outside the section box (no visible borders).
        tl.fromTo(bgShape, {
          ...sharedFrom,
          scale: 1,
          filter: "blur(24px)",
          y:0
        }, {
          ...sharedTo,
          scale: 1.05,
          duration:1.1,
          y:0
        }, "-=0.6");
      }
      if (button) {
        tl.fromTo(button, sharedFrom, { 
          ...sharedTo,
        }, "-=0.6");
      }
      
      if (thumbnail) {
        tl.fromTo(thumbnail, sharedFrom, {
          ...sharedTo,
        }, "-=0.6");
      }
      if (header) {
        // The navbar's top shadow travels down together with the menu.
        tl.fromTo(
          headerShadow ? [header, headerShadow] : header,
          { y: -100, opacity: 0,filter: "blur(16px)"  },
          { y: 0, opacity: 1, duration: 0.6,filter: "blur(0px)" , ease: "power3.out" },
          "-=0.8"
        );
      }
      // The site-map button (templates/Base/Home/index/siteMap.html.twig) is
      // page chrome living outside the hero, but on THIS page it must not pop
      // onto the black fresco while the entrance is still running — so it rides
      // up with the navbar above, on the same duration and ease. Appended at the
      // end of the timeline, so it shifts nothing before it.
      // The attribute, not the button, is the selector: sitemap.js stamps it
      // only when the hero should own the entrance (desktop widths). Below lg
      // the button waits for the first scroll instead, and stamping nothing here
      // is what leaves it alone — so the breakpoint is never restated in this
      // file. These inline styles are also what suppress the .is-ready class.
      const siteMapToggle = document.querySelector('[data-sitemap-hero-entrance]');
      if (siteMapToggle) {
        tl.fromTo(
          siteMapToggle,
          { autoAlpha: 0, y: 20 },
          { autoAlpha: 1, y: 0, duration: 0.6, ease: "power3.out" },
          "-=0.6"
        );
      }
      // ScrollTrigger attached separately to timeline
      ScrollTrigger.create({
        trigger: homeV1Hero,
        start: "top 80%",
        end: "top 40%",
        animation: tl,
        toggleActions: "play none none none",
        invalidateOnRefresh: true,
        //markers: true,
      });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    //3.2=> home version one Team animation
    //----------------------------------------------
  
    const homeV1Trail = document.querySelector('[data-container="trail-section"]');
    if(homeV1Trail) {
      const thumbnail = homeV1Trail.querySelector('[data-video]');
      const title = homeV1Trail.querySelector('[data-title]');
      const excerpt = homeV1Trail.querySelector('[data-excerpt]');
      const topLine = homeV1Trail.querySelector('[data-line-top]');
      const list = homeV1Trail.querySelector('[data-list]');
      const bottomLine = homeV1Trail.querySelector('[data-line-bottom]');
      const button = homeV1Trail.querySelector('[data-button]');

      const tl = gsap.timeline({ paused: true });

      const trailFrom = {  y: 100, opacity: 0, filter: "blur(16px)" };
      const trailTo = { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "back" };
      if(title){
        tl.fromTo(title,{
          ...trailFrom
        }, {
          ...trailTo
        }, 0);
      }
      if(thumbnail){
        tl.fromTo(thumbnail,{
          ...trailFrom,
          scale: 0.8,
          y:100
        }, {
          ...trailTo,
          scale: 1,
          duration:0.8,
          y:0
        }, "-=0.6");
      }
      if(excerpt){
        tl.fromTo(excerpt,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(topLine){
        tl.fromTo(topLine,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(list){
        tl.fromTo(list,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(bottomLine){
        tl.fromTo(bottomLine,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(button){
        tl.fromTo(button,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }


      // ScrollTrigger attached separately to timeline
      ScrollTrigger.create({
        trigger: homeV1Trail,
        start: "top 80%",
        end: "top 40%",
        animation: tl,
        toggleActions: "play none none none",
        invalidateOnRefresh: true,
        //markers: true,
      });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    //3.3=> home version one Team animation
    //----------------------------------------------

    const processArea = document.querySelector('[data-container="process-area"]');
    if(processArea) {
      const title = processArea.querySelector('[data-title]');
      const excerpt = processArea.querySelector('[data-excerpt]');
      const cards = processArea.querySelectorAll('[data-card]');
      const tl = gsap.timeline({ paused: true });

      const trailFrom = {  x: -100, opacity: 0, filter: "blur(16px)" };
      const trailTo = { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "back" };
      if(title){
        tl.fromTo(title,{
          ...trailFrom
        }, {
          ...trailTo
        }, 0);
      }
      if(excerpt){
        tl.fromTo(excerpt,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(cards.length){
        cards.forEach(card => {
          tl.fromTo(card,{
            ...sharedFrom
          }, {
            ...sharedTo
          }, "-=0.6");
        })
      }

      // ScrollTrigger attached separately to timeline
      ScrollTrigger.create({
        trigger: processArea,
        start: "top 80%",
        end: "top 40%",
        animation: tl,
        toggleActions: "play none none none",
        invalidateOnRefresh: true,
        //markers: true,
      });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    // 3.4=> home version one App animation
    //----------------------------------------------
 
    const appSection = document.querySelector('[data-container="apps-section"]');
    if(appSection) {
      const title = appSection.querySelector('[data-title]');
      const excerpt = appSection.querySelector('[data-excerpt]');
      const button = appSection.querySelector('[data-button]');
      const thumbnail = appSection.querySelector('[data-thumbnail]');
      const bgShape = appSection.querySelector('[data-bg-shape]');
      const glowShape = appSection.querySelector('[data-glow-shape]');
      const tl = gsap.timeline({ paused: true });

      const trailFrom = {  x: -100, opacity: 0, filter: "blur(16px)" };
      const trailTo = { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "back" };

        tl.fromTo(appSection,{
          y: 100, opacity: 0, filter: "blur(16px)"
        }, {
          y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "back"
        }, 0);

      if(title){
        tl.fromTo(title,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(excerpt){
        tl.fromTo(excerpt,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(button){
        tl.fromTo(button,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(thumbnail){
        tl.fromTo(thumbnail,{
          x: 100, opacity: 0, filter: "blur(16px)",scale:0.7
        }, {
          x: 0, opacity: 1, filter: "blur(0px)",scale:1, duration: 0.8, ease: "back"
        }, "-=0.6");
      }
      if(bgShape){
        tl.fromTo(bgShape,{
          y: 100, opacity: 0, filter: "blur(16px)"
        }, {
          y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power3.out"
        }, "-=0.6");
      }
      if(glowShape){
        tl.fromTo(glowShape,{
          x: 100, opacity: 0, filter: "blur(16px)"
        }, {
          x: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power3.out"
        }, "-=0.6");
      }
      
      // ScrollTrigger attached separately to timeline
      ScrollTrigger.create({
        trigger: appSection,
        start: "top 80%",
        end: "top 40%",
        animation: tl,
        toggleActions: "play none none none",
        invalidateOnRefresh: true,
        //markers: true,
      });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    // 4.1=> home version Two Hero animation
    //----------------------------------------------
    const h4HeroSection = document.querySelector('[data-container="homeV2-hero"]');
    if(h4HeroSection){
      const header = document.querySelector('.header-wrapper');
      const subTitle = h4HeroSection.querySelector('[data-subtitle]');
      const title = h4HeroSection.querySelector('[data-title]');
      const excerpt = h4HeroSection.querySelector('[data-excerpt]');
      const button = h4HeroSection.querySelector('[data-button]');
      const listItems = h4HeroSection.querySelectorAll('[data-list] li');
      const thumbnail = h4HeroSection.querySelector('[data-thumbnail]');
      const video = h4HeroSection.querySelector('[data-video]');

      const tl = gsap.timeline({ paused: true });

      const trailFrom = {  x: -100, opacity: 0, filter: "blur(16px)" };
      const trailTo = { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "back" };

      if (subTitle) {
        tl.fromTo(subTitle, 
          trailFrom, { ...trailTo,delay: 0.4 }, 0);
      }
      if (title) {
        tl.fromTo(title, trailFrom, { ...trailTo }, "-=0.6");
      }
      if (excerpt) {
        tl.fromTo(excerpt, trailFrom, { ...trailTo }, "-=0.6");
      }
      if (button) {
        tl.fromTo(button, trailFrom, { ...trailTo }, "-=0.6");
      }
      if(listItems.length){
        listItems.forEach(listItem => {
          tl.fromTo(listItem, trailFrom, { ...trailTo, stagger: 0.05}, "-=0.6");
        })
      }
      if(video){
        tl.fromTo(video,{
          y: 100, opacity: 0, filter: "blur(100px)",scale:0.8
        }, {
          y: 0, opacity: 1, filter: "blur(0px)",scale:1, duration: 0.8, ease: "power3.out"
        }, "-=1");
      }
      if(thumbnail){
        tl.fromTo(thumbnail,{
          x: 100, opacity: 0, filter: "blur(16px)"
        }, {
          x: 0, opacity: 1, filter: "blur(0px)",scale:1, duration: 0.8, ease: "power3.out",
        }, "-=0.4");
      }
      if (header) {
        tl.fromTo(
          header, 
          { y: -100, opacity: 0,filter: "blur(16px)"  },
          { y: 0, opacity: 1, duration: 0.6,filter: "blur(0px)" , ease: "power3.out" }, 
          "-=0.8"
        );
      }
      // ScrollTrigger attached separately to timeline
      ScrollTrigger.create({
        trigger: h4HeroSection,
        start: "top 80%",
        end: "top 40%",
        animation: tl,
        toggleActions: "play none none none",
        invalidateOnRefresh: true,
        //markers: true,
      });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    // 4.2=> home version Two review animation
    //----------------------------------------------
    const H2review = document.querySelector('[data-container="review-section"]');
    if(H2review) {
      const thumbnail = H2review.querySelector('[data-video]');
      const title = H2review.querySelector('[data-title]');
      const excerpt = H2review.querySelector('[data-excerpt]');
      const topLine = H2review.querySelector('[data-line-top]');
      const lists = H2review.querySelectorAll('[data-lists]');
      const bottomLine = H2review.querySelector('[data-line-bottom]');
      const button = H2review.querySelector('[data-button]');

      const tl = gsap.timeline({ paused: true });

      const trailFrom = {  y: 100, opacity: 0, filter: "blur(16px)" };
      const trailTo = { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "back" };
      if(title){
        tl.fromTo(title,{
          ...trailFrom
        }, {
          ...trailTo
        }, 0);
      }
      if(thumbnail){
        tl.fromTo(thumbnail,{
          ...trailFrom,
          scale: 0.8,
          y:100
        }, {
          ...trailTo,
          scale: 1,
          duration:0.8,
          y:0
        }, "-=0.6");
      }
      if(excerpt){
        tl.fromTo(excerpt,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(topLine){
        tl.fromTo(topLine,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(lists.length){
        lists.forEach(list => {
          tl.fromTo(list,{
            ...trailFrom
          }, {
            ...trailTo,
            stagger: 0.05
          }, "-=0.6");
        })
      }
      if(bottomLine){
        tl.fromTo(bottomLine,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(button){
        tl.fromTo(button,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }


      // ScrollTrigger attached separately to timeline
      ScrollTrigger.create({
        trigger: H2review,
        start: "top 80%",
        end: "top 40%",
        animation: tl,
        toggleActions: "play none none none",
        invalidateOnRefresh: true,
        //markers: true,
      });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }
    //----------------------------------------------
    //4.3=> home version Two Testimonial animation
    //----------------------------------------------

    const H2Testimonial = document.querySelector('[data-container="testimonial-section"]');
    if(H2Testimonial) {
      const subtitle = H2Testimonial.querySelector('[data-subtitle]');
      const title = H2Testimonial.querySelector('[data-title]');
      const excerpt = H2Testimonial.querySelector('[data-excerpt]');
      const review = H2Testimonial.querySelector('[data-review]');
      const Testimonial = H2Testimonial.querySelector('[data-testimonial]');
      const button = H2Testimonial.querySelector('[data-button]');

      const tl = gsap.timeline({ paused: true });

      const trailFrom = {  y: 100, opacity: 0, filter: "blur(16px)" };
      const trailTo = { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "back" };
      if(subtitle){
        tl.fromTo(subtitle,{
          ...trailFrom,
          scale: 0.8,
        }, {
          ...trailTo,
          scale: 1,
          duration:0.8,
        }, 0);
      }
      if(title){
        tl.fromTo(title,{
          ...trailFrom,
          scale: 0.8,
          y:100
        }, {
          ...trailTo,
          scale: 1,
          duration:0.8,
          y:0
        }, "-=0.6");
      }
      if(excerpt){
        tl.fromTo(excerpt,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(review){
        tl.fromTo(review,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(Testimonial){
        tl.fromTo(Testimonial,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }
      if(button){
        tl.fromTo(button,{
          ...trailFrom
        }, {
          ...trailTo
        }, "-=0.6");
      }


      // ScrollTrigger attached separately to timeline
      ScrollTrigger.create({
        trigger: H2Testimonial,
        start: "top 80%",
        end: "top 40%",
        animation: tl,
        toggleActions: "play none none none",
        invalidateOnRefresh: true,
        //markers: true,
      });
      // In case layout shifts (fonts/images load), refresh triggers
      ScrollTrigger.refresh();
    }

}
const p = document.querySelector("#revealStroke");
if(p){
  gsap.fromTo("#revealStroke",
    { drawSVG: "0% 0%" },     
    {
      drawSVG: "0% 100%",      
      duration: 2,
      ease: "power2.inOut",
      repeat: -1,
      repeatDelay: 0.4,       
      onRepeat: () => {
        // erase line before next loop
        gsap.set("#revealStroke", { drawSVG: "0% 0%" });
      }
    }
  );
}





document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".header-area");
  const bodyTarget = document.querySelector(".header-innerHeight .border-container");

  if (!header || !bodyTarget) return;

  // The BAR's height, never `header.offsetHeight`. Below `lg` the .header-area
  // box is deliberately grown to `--header-height + --menu-height` so it can
  // clip the expanded menu (see components.css), which makes its own height a
  // function of this value — measuring it here would feed back on itself, and a
  // single resize with the menu open (iOS fires one whenever its chrome hides)
  // was enough to poison the padding and the hero offset. The wrapper is the row
  // that actually forms the bar, so its bottom edge is the true bar height.
  // offsetTop/offsetHeight, NOT getBoundingClientRect: the entrance timeline
  // parks .header-wrapper at y:-100 (§3.1), and rects include that transform —
  // measuring it at load gave a NEGATIVE header height, which collapsed the
  // navbar and flipped the hero's `margin-top: calc(-1 * var(--header-height))`
  // into a downward push (white gap at the top, gone after any resize). Offsets
  // are layout values, so they ignore transforms entirely.
  const bar = header.querySelector(".header-wrapper");
  const barHeight = () =>
    bar && bar.offsetParent === header
      ? bar.offsetTop + bar.offsetHeight
      : header.offsetHeight;

  const updatePadding = () => {
    // ceil, not round: this value is now also the height of a CLIPPING box, so
    // rounding a fractional bar down would shave a pixel off its own content.
    const h = Math.ceil(barHeight());
    bodyTarget.style.paddingTop = `${h}px`;
    // Exposed for CSS: lets a hero section pull itself up under the fixed
    // navbar (see .hero-bg-under-header in sections.css).
    document.documentElement.style.setProperty("--header-height", `${h}px`);
  };

  updatePadding();
  window.addEventListener("resize", updatePadding);

  // Only add/remove sticky class on scroll
  ScrollTrigger.create({
    onUpdate: (self) => {
      const currentScroll = self.scroll();

      if (currentScroll > 0) {
        header.classList.add("sticky-header");
      } else {
        header.classList.remove("sticky-header");
      }
    }
  });

  ScrollTrigger.refresh();
});


// light box popup script
document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("videoModal");
  const closeBtn = document.getElementById("closeVideoModal");
  const modalVideo = document.getElementById("modalVideo");

  if (!modal || !closeBtn || !modalVideo) return;

  function lockScroll(locked) {
    // ScrollSmoother transforms #smooth-content, so body{overflow:hidden}
    // alone does not freeze the page — pause the smoother too (same as
    // sitemap.js lockScroll(); see docs/scrolling.md).
    const smoother = window.ScrollSmoother && window.ScrollSmoother.get();
    if (smoother) smoother.paused(locked);
    document.body.style.overflow = locked ? "hidden" : "";
  }

  function openModal(src) {
    // A `src` attribute wins over the <source> child, so this switches the
    // popup to whatever file the trigger asked for.
    if (src && modalVideo.getAttribute("src") !== src) {
      modalVideo.setAttribute("src", src);
    }
    // .is-open is the whole open/close animation (components.css #videoModal);
    // do not reintroduce Tailwind's `hidden` here — it would kill the fade.
    modal.classList.add("is-open");
    const played = modalVideo.play(); // play on open
    if (played && played.catch) played.catch(() => {});
    lockScroll(true);
  }

  function closeModal() {
    if (!modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modalVideo.pause();
    modalVideo.currentTime = 0;
    lockScroll(false);
  }

  // Home v2: the autoplaying preview IS the trigger.
  const preview = document.getElementById("aboutVideoPreview");
  if (preview) {
    preview.addEventListener("click", () => openModal(""));
  }

  // Content pages: any <img data-video-popup="…/file.mp4"> gets a play button
  // overlaid on it (.imc-video-thumb* in sections.css). Built here rather than
  // written into templates/pages/*.html.twig so the partials stay plain text +
  // images for the owner's external editor (docs/text-editor-app.md) — the
  // attribute on the <img> is the whole opt-in.
  document.querySelectorAll("img[data-video-popup]").forEach((img) => {
    const src = img.getAttribute("data-video-popup");

    const wrap = document.createElement("span");
    wrap.className = "imc-video-thumb";
    // Hand the float to the wrapper; the img keeps its class for border/padding.
    const align = ["alignleft", "alignright", "aligncenter"].find((c) =>
      img.classList.contains(c)
    );
    if (align) wrap.dataset.align = align;
    img.parentNode.insertBefore(wrap, img);
    wrap.appendChild(img);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "imc-video-thumb-btn";
    // Optional corner placement, written by HyperEdit:
    // data-video-popup-pos="top-left|top-right|bottom-left|bottom-right"
    const pos = img.getAttribute("data-video-popup-pos");
    if (pos) btn.dataset.pos = pos;
    btn.setAttribute(
      "aria-label",
      img.getAttribute("data-video-label") || "Riproduci il video"
    );
    const icon = document.createElement("img");
    icon.src = "/assets/img/play-button-simple.svg";
    icon.alt = "";
    icon.width = 80;
    icon.height = 80;
    btn.appendChild(icon);
    wrap.appendChild(btn);

    // The picture is part of the hit area, like the home preview video.
    wrap.style.cursor = "pointer";
    wrap.addEventListener("click", () => openModal(src));
  });

  // No download: the native menu item is dropped by controlslist in the
  // template, this drops "Save video as…" from the right-click menu. Both are
  // deterrents only — the mp4 is still a plain URL under /assets/.
  modalVideo.addEventListener("contextmenu", (e) => e.preventDefault());

  closeBtn.addEventListener("click", closeModal);

  // close on overlay click
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("is-open")) closeModal();
  });
});


// zoomable image lightbox script
// Opt in per picture with data-zoom-popup on the <a> that wraps it; the href is
// the file the viewer loads, so it may be a bigger master than the src shown in
// the column. That one attribute is the whole opt-in — nothing else is written
// into templates/pages/*.html.twig, same rule as the video popup above: the
// partials stay plain text + images for the owner's external editor
// (docs/text-editor-app.md).
// Deliberately NOT fslightbox (it IS bundled, inside plugin.js): the free build
// has no zoom, and these diagrams are several times wider than the 1080px
// column they sit in, so reading one means getting at its native pixels.
document.addEventListener("DOMContentLoaded", () => {
  const triggers = document.querySelectorAll("a[data-zoom-popup]");
  if (!triggers.length) return;

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  function lockScroll(locked) {
    // ScrollSmoother transforms #smooth-content, so body{overflow:hidden} alone
    // does not freeze the page — pause the smoother too (same as the video
    // popup above and sitemap.js; see docs/scrolling.md).
    const smoother = window.ScrollSmoother && window.ScrollSmoother.get();
    if (smoother) smoother.paused(locked);
    document.body.style.overflow = locked ? "hidden" : "";
  }

  let modal, stage, img, btnIn, btnOut, btnClose, lastFocus;
  // Natural pixels of the loaded file, the scale that fits it on screen, the
  // ceiling, and the live transform. Everything is driven through `transform`
  // on a natural-size <img>: mixing a CSS-fitted box with transform maths is
  // what makes hand-rolled viewers drift.
  let natW = 0, natH = 0, fit = 1, max = 1, scale = 1, tx = 0, ty = 0;

  function box() {
    const r = stage.getBoundingClientRect();
    return { w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }

  function measure() {
    const b = box();
    if (!natW || !natH || !b.w || !b.h) return;
    // The opening view is the whole picture and never an upscale of it.
    fit = Math.min(b.w / natW, b.h / natH, 1);
    // Ceiling: 1:1 native for anything bigger than the stage (fit < 1), 2x for
    // a picture already smaller than it — past native there is no more detail,
    // only bigger pixels.
    max = fit < 1 ? 1 : 2;
  }

  function canZoom() {
    return max > fit * 1.05;
  }

  function zoomed() {
    return scale > fit * 1.02;
  }

  function clamp() {
    // Pan only as far as there is picture off-screen; centred on either axis
    // that still fits, so the image can never drift into a corner.
    const b = box();
    const overX = Math.max(0, (natW * scale - b.w) / 2);
    const overY = Math.max(0, (natH * scale - b.h) / 2);
    tx = Math.min(overX, Math.max(-overX, tx));
    ty = Math.min(overY, Math.max(-overY, ty));
  }

  function apply(animate) {
    // translate(-50%,-50%) uses the UNSCALED box, so it just recentres the
    // element on the stage centre; the visible centre ends up at (tx,ty).
    img.style.transition =
      animate && !calm.matches ? "transform .25s cubic-bezier(.16, 1, .3, 1)" : "none";
    img.style.transform =
      "translate(-50%, -50%) translate(" + tx + "px, " + ty + "px) scale(" + scale + ")";
    img.classList.toggle("is-zoomable", canZoom());
    img.classList.toggle("is-zoomed", zoomed());
    btnIn.disabled = scale >= max - 0.001;
    btnOut.disabled = !zoomed();
  }

  function zoomTo(next, px, py, animate) {
    const b = box();
    next = Math.min(max, Math.max(fit, next));
    if (typeof px !== "number") { px = b.cx; py = b.cy; }
    // Keep whatever the pointer is over exactly where it is.
    const k = next / scale;
    tx = (px - b.cx) - k * (px - b.cx - tx);
    ty = (py - b.cy) - k * (py - b.cy - ty);
    scale = next;
    clamp();
    apply(animate);
  }

  function reset(animate) {
    measure();
    scale = fit;
    tx = 0;
    ty = 0;
    apply(animate);
  }

  function toggle(px, py) {
    if (!canZoom()) return;
    if (zoomed()) zoomTo(fit, px, py, true);
    else zoomTo(max, px, py, true);
  }

  function button(label, glyph, cls) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "imc-zoom-btn" + (cls ? " " + cls : "");
    b.setAttribute("aria-label", label);
    b.title = label;
    b.textContent = glyph;
    return b;
  }

  function build() {
    if (modal) return;

    modal = document.createElement("div");
    modal.className = "imc-zoom-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Immagine ingrandita");

    stage = document.createElement("div");
    stage.className = "imc-zoom-stage";

    img = document.createElement("img");
    img.className = "imc-zoom-img";
    img.alt = "";
    img.draggable = false; // or the browser's own image drag eats the pan
    stage.appendChild(img);
    modal.appendChild(stage);

    const bar = document.createElement("div");
    bar.className = "imc-zoom-bar";
    btnOut = button("Riduci", "−");
    btnIn = button("Ingrandisci", "+");
    btnClose = button("Chiudi", "✕", "imc-zoom-btn-close");
    bar.append(btnOut, btnIn, btnClose);
    modal.appendChild(bar);

    document.body.appendChild(modal);

    img.addEventListener("load", () => {
      natW = img.naturalWidth;
      natH = img.naturalHeight;
      img.style.width = natW + "px";
      img.style.height = natH + "px";
      reset(false);
      img.classList.add("is-ready");
    });

    btnOut.addEventListener("click", () => zoomTo(scale / 1.6, null, null, true));
    btnIn.addEventListener("click", () => zoomTo(scale * 1.6, null, null, true));
    btnClose.addEventListener("click", close);

    // Wheel and trackpad pinch both land here; not passive, we own the gesture.
    modal.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (!canZoom()) return;
      const unit = e.deltaMode === 1 ? 0.05 : 0.0015;
      zoomTo(scale * Math.exp(-e.deltaY * unit), e.clientX, e.clientY, false);
    }, { passive: false });

    // One pointer pans (when zoomed), two pinch. A press that never travelled
    // is a click, and a click is the zoom toggle.
    const pts = new Map();
    let pinchDist = 0, pinchScale = 1, pinched = false, moved = 0;

    stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!pts.size) { moved = 0; pinched = false; }
      stage.setPointerCapture(e.pointerId);
      // Capture retargets every later pointer event to the stage, so whether
      // the press began on the picture or on the backdrop has to be recorded
      // now — by pointerup, e.target is always the stage.
      pts.set(e.pointerId, {
        x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, onImg: e.target === img,
      });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
        pinchScale = scale;
        pinched = true;
      }
    });

    stage.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      moved = Math.max(moved, Math.hypot(e.clientX - p.sx, e.clientY - p.sy));
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) {
          zoomTo(pinchScale * (d / pinchDist), (a.x + b.x) / 2, (a.y + b.y) / 2, false);
        }
        return;
      }
      if (zoomed()) {
        img.classList.add("is-grabbing");
        tx += dx;
        ty += dy;
        clamp();
        apply(false);
      }
    });

    function release(e) {
      const p = pts.get(e.pointerId);
      if (!p) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinchDist = 0;
      img.classList.remove("is-grabbing");
      if (pts.size || e.type !== "pointerup" || pinched || moved >= 6) return;
      if (p.onImg) toggle(e.clientX, e.clientY);
      else close(); // the backdrop, at any zoom
    }
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);

    modal.addEventListener("keydown", (e) => {
      const step = 80;
      switch (e.key) {
        case "Escape": close(); break;
        case "+": case "=": zoomTo(scale * 1.6, null, null, true); break;
        case "-": case "_": zoomTo(scale / 1.6, null, null, true); break;
        case "0": reset(true); break;
        case "ArrowLeft": case "ArrowRight": case "ArrowUp": case "ArrowDown":
          if (!zoomed()) return;
          tx += e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0;
          ty += e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
          clamp();
          apply(true);
          break;
        case "Tab": {
          // Keep Tab inside the dialog: it sits on top of a page whose links
          // are all still focusable.
          const keys = [btnOut, btnIn, btnClose].filter((b) => !b.disabled);
          const i = keys.indexOf(document.activeElement);
          const next = e.shiftKey ? i - 1 : i + 1;
          e.preventDefault();
          keys[(next + keys.length) % keys.length].focus();
          return;
        }
        default: return;
      }
      e.preventDefault();
    });

    window.addEventListener("resize", () => {
      if (!modal.classList.contains("is-open")) return;
      const wasFit = !zoomed();
      measure();
      if (wasFit) reset(false);
      else { scale = Math.min(max, Math.max(fit, scale)); clamp(); apply(false); }
    });
  }

  function open(href, alt, trigger) {
    build();
    // The trigger, not document.activeElement: a mouse click may not have
    // focused anything, and focus has to land back on the picture on close.
    lastFocus = trigger;
    img.alt = alt || "";
    if (img.getAttribute("src") !== href) {
      img.classList.remove("is-ready");
      natW = natH = 0;
      img.removeAttribute("style");
      img.src = href;
    }
    modal.classList.add("is-open");
    lockScroll(true);
    // A cached file may already be decoded, so `load` will not fire again.
    if (natW) reset(false);
    btnClose.focus({ preventScroll: true });
  }

  function close() {
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    lockScroll(false);
    reset(false); // reopen at fit, never mid-pan
    // Focus goes back to the picture in the column; if that link is gone, at
    // least get it off a control inside a dialog that is now display:none.
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    else if (modal.contains(document.activeElement)) document.activeElement.blur();
  }

  triggers.forEach((a) => {
    const href = a.getAttribute("href");
    if (!href) return;
    const thumb = a.querySelector("img");
    a.addEventListener("click", (e) => {
      // The bare href stays the no-JS fallback: without this listener the link
      // just opens the file.
      e.preventDefault();
      open(a.getAttribute("data-zoom-popup") || href, thumb && thumb.alt, a);
    });
  });
});

/* ===============================
  FORM VALIDATION
  =============================== */
document.addEventListener("DOMContentLoaded", () => {
  /* ===============================
     CONTACT / DEMO FORM VALIDATION
  =============================== */
  const forms = document.querySelectorAll("form[action='#']");
  
  forms.forEach((currentForm) => {
    const btn = currentForm.querySelector("button[type='submit']");
    const btnText = btn?.querySelector(".btn-text");
    const loader = btn?.querySelector(".loader");
    const message = currentForm.querySelector("#formMessage");

    if (!btn || !message) return; // skip if missing

    // Helper functions
    function showError(el, errorText, customMessage) {
      el.classList.add("border-red-500");
      el.classList.remove("border-green-500");
      if (errorText) {
        errorText.textContent = customMessage || "This field is required.";
        errorText.classList.remove("hidden");
        errorText.style.display = "block";
        errorText.style.opacity = "1";
      }
    }

    function hideError(el, errorText) {
      el.classList.remove("border-red-500");
      el.classList.add("border-green-500");
      if (errorText) {
        errorText.classList.add("hidden");
        errorText.style.display = "none";
        errorText.style.opacity = "0";
      }
    }

    // Real-time validation
    currentForm.querySelectorAll("input[required], textarea[required]").forEach((el) => {
      el.addEventListener("input", () => {
        const errorText = document.getElementById(`${el.id}-error`);
        if (el.type === "email") {
          const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (validEmail.test(el.value.trim())) hideError(el, errorText);
        } else if (el.value.trim()) hideError(el, errorText);
      });
    });

    // Submit handler
    currentForm.addEventListener("submit", (e) => {
      e.preventDefault();
      let valid = true;
      message.classList.add("hidden");

      currentForm.querySelectorAll("input[required], textarea[required]").forEach((el) => {
        const errorText = document.getElementById(`${el.id}-error`);
        const value = el.value.trim();

        if (!value) {
          showError(el, errorText);
          valid = false;
        } else if (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          showError(el, errorText, "Please enter a valid email address.");
          valid = false;
        } else {
          hideError(el, errorText);
        }
      });

      if (!valid) return;

      // Loading state
      btn.disabled = true;
      if (loader) loader.classList.remove("hidden");
      if (btnText) btnText.textContent = "Sending...";

      setTimeout(() => {
        if (loader) loader.classList.add("hidden");
        btn.disabled = false;
        if (btnText) btnText.textContent = "Send";

        // success message by page id
        if (currentForm.id === "demoForm") {
          message.textContent = "✅ Demo request sent successfully!";
        } else {
          message.textContent = "✅ Message sent successfully!";
        }

        message.className =
          "sm:col-span-2 mt-3 text-center text-sm text-green-400 transition-opacity duration-300";

        currentForm.reset();
        currentForm.querySelectorAll("input, textarea").forEach((el) => {
          el.classList.remove("border-green-500", "border-red-500");
        });

        setTimeout(() => message.classList.add("hidden"), 4000);
      }, 1500);
    });
  });

  /* ===============================
     PROTECTED PAGE VALIDATION
  =============================== */
  const accessForm = document.getElementById("accessForm");
  const accessInput = document.getElementById("protected-email");
  const accessMsg = document.getElementById("accessMessage");
  const accessBtn = document.getElementById("accessBtn");

  if (accessForm && accessInput && accessBtn && accessMsg) {
    const errorText = document.getElementById(`${accessInput.id}-error`);
    accessForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const emailValue = accessInput.value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      accessInput.classList.remove("border-green-500", "border-red-500");
      accessMsg.classList.add("hidden");

      if (!emailValue) {
        accessInput.classList.add("border-red-500");
        errorText.textContent = "Email is required.";
        errorText.classList.remove("hidden");
        return;
      } else if (!emailRegex.test(emailValue)) {
        accessInput.classList.add("border-red-500");
        errorText.textContent = "Please enter a valid email address.";
        errorText.classList.remove("hidden");
        return;
      }

      accessInput.classList.add("border-green-500");
      errorText.classList.add("hidden");

      accessBtn.disabled = true;
      accessBtn.textContent = "Verifying...";
      setTimeout(() => {
        accessBtn.disabled = false;
        accessBtn.textContent = "Submit";
        accessMsg.textContent = "✅ Verification email sent!";
        accessMsg.className =
          "mt-3 text-center text-sm text-green-400 transition-opacity duration-300";
        accessForm.reset();
        accessInput.classList.remove("border-green-500");
        setTimeout(() => accessMsg.classList.add("hidden"), 4000);
      }, 1200);
    });

    accessInput.addEventListener("input", () => {
      const value = accessInput.value.trim();
      if (value && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        accessInput.classList.remove("border-red-500");
        accessInput.classList.add("border-green-500");
        errorText.classList.add("hidden");
      }
    });
  }
});
