gsap.registerPlugin(ScrollTrigger, ScrollSmoother, MorphSVGPlugin, SplitText, DrawSVGPlugin);

/*
 * The vendor's loading screen was removed (2026-07-19): no overlay, no
 * progress counter. The page renders immediately and the entrance/reveal
 * animations (initAnimations, defined in main.js) start as soon as the DOM
 * is ready — elements begin hidden and stagger in, as designed.
 * The original preloader code is in git history if ever needed.
 */
document.addEventListener("DOMContentLoaded", () => {
  document.body.classList.remove("overflow-hidden");
  try {
    initAnimations();
  } finally {
    // Reveal the page only after every animation start-state is applied —
    // the CSS anti-flash mask (html.js body, sections.css) hides everything
    // until this class lands. One frame's delay lets the styles render.
    requestAnimationFrame(() => document.documentElement.classList.add("anims-ready"));
  }
});

// ✅ Scroll-to button logic (safe ScrollSmoother check)
const innerBtn = document.querySelector('.scroll-to-inner');
const homeBtn = document.querySelector('.scroll-to-home');

if (innerBtn) {
  innerBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const target = document.querySelector('#inner');
    if (typeof ScrollSmoother !== "undefined" && ScrollSmoother.get()) {
      const smoother = ScrollSmoother.get();
      smoother.scrollTo(target, true, "top top");
    } else {
      target.scrollIntoView({ behavior: "smooth" });
    }
  });
}

if (homeBtn) {
  homeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const target = document.querySelector('#home');
    if (typeof ScrollSmoother !== "undefined" && ScrollSmoother.get()) {
      const smoother = ScrollSmoother.get();
      smoother.scrollTo(target, true, "top top");
    } else {
      target.scrollIntoView({ behavior: "smooth" });
    }
  });
}
