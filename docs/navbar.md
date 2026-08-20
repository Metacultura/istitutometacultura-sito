<!-- Split out of CLAUDE.md on 2026-08-18 to keep the always-loaded
file small. Read this file BEFORE touching the code it describes. -->

# Navbar, hero & mobile menu (hard-won details — read before touching)

**The vendor JS mutates the navbar DOM at load.** `main.js` (top of file, "Menu
Icon") injects a chevron `<svg>` into every menu `<button>` whose `<li>` has a
`.sub-menu`/`.mega-menu`. So the arrows are NOT in `navbar.html.twig` — never
conclude an element is missing from grepping templates alone. (Adding one by hand
gives two arrows.) The three inner mega-menu arrows *are* in the template
(`#menuIcon` sprite from `Base/Home/index/symbol.html.twig`, `block lg:hidden`).

- **The real navbar has NO mega-menu any more** (as of 2026-08-16): all four
  top-level items — "Chi siamo", "L'Infrastruttura", "La Ricerca", "I Progetti" —
  open a plain `ul.sub-menu`, and every one of them carries a chevron. Only
  `navbar2.html.twig` (used by `index-2`) still has a `.mega-menu`. The
  `.mega-menu` / `.mega-menu-list` CSS and the `enhanceMegaMenu()` JS therefore
  still matter, but nothing on the real site exercises them — don't assume a
  mega-menu change is visible on the live pages, and don't delete that code on
  the assumption it is dead either.
- **Arrow flip** is CSS, per breakpoint: desktop `li:hover > button svg`,
  mobile `li.active > button svg` (+ the `> a` variant the vendor shipped). The
  items that open panels are `<button>`, not `<a>` — a rule that only names `a`
  silently misses them.
- **Two CSS variables are published by JS** (both in `main.js`):
  `--header-height` on `:root` (= `.header-area` height, set in `updatePadding()`,
  also on resize) and `--menu-height` **on `.header-area`, deliberately not
  `:root`** — a custom property on the root invalidates styles for the whole
  document on every write, and this one changes on interaction.
- **Menu motion tokens** live at the top of `components.css`. One easing for
  everything — `--menu-anim-ease` (easeInOutCubic `cubic-bezier(.65,0,.35,1)`;
  the CSS `ease-in-out` keyword barely decelerates and reads as ease-in-only) —
  and **one duration**, `--menu-anim-duration` 0.35s, shared by the panel reveal,
  the accordions and the surface. `PANEL_MS` in `main.js` MUST equal it in ms.
  **Do not try to fix overlap artifacts by staggering these.** That was tried on
  2026-08-16 (accordion 0.45s, surface 0.30s growing / 0.55s shrinking, plus
  `SURFACE_MS`, `body.menu-surface-collapsing`, `body.menu-closing`) and reverted
  the same day: the surface's transition is committed a frame earlier than the
  accordion's — `predictMenuSurface()` runs first, and `closePanel()`'s forced
  reflow flushes it before its own height change lands — so whichever end you
  weight, the other end trails. It also made the menu feel sluggish. Containment
  is geometric now (next bullet), which is timing-proof.
  `.main-menu`'s transition is narrowed to `clip-path` + `visibility`; `all` made
  the browser evaluate every property on a blurred, resizing subtree each frame.
- **The bar and the expanded mobile panel are ONE clipped box** (2026-08-16, the
  fix for submenu items flashing outside the navbar). Below `lg`, `.header-area`
  is given `height: calc(var(--header-height) + var(--menu-height))` +
  `overflow: hidden`, and `.header-area::before` is simply `inset: 0`. The panel
  is `position: absolute; top: 100%` **inside** that box, so it physically cannot
  paint outside the blurred surface no matter how the two animations interleave.
  Four things this constrains:
  * **`< lg` only.** On desktop the dropdowns hang below the bar; `overflow:
    hidden` there would cut off every one of them.
  * **The height is permanent, the clip is not.** `height` is declared at all
    times (with the menu closed `--menu-height` is 0, so it just restates the bar
    height) because a transition cannot interpolate from `auto` to a length — gate
    the height on a class and the menu snaps open instead of animating. But
    `overflow: hidden` is gated (`body.menu-overlay`, `body.menu-animating`): the
    entrance timeline parks `.header-wrapper` at `y:-100` and slides it down, and
    a permanent clip cropped the navbar away during that.
  * **`--header-height` must not be measured from `.header-area` any more** — its
    `offsetHeight` now includes the open menu. `updatePadding()` measures
    `.header-wrapper` instead, via **`offsetTop + offsetHeight`, never
    `getBoundingClientRect()`**: rects include the entrance tween's `y:-100`, so
    a rect-based measurement returned a NEGATIVE header height at load — the
    navbar collapsed and the hero's `margin-top: calc(-1 * var(--header-height))`
    became a downward push, i.e. a white gap at the top that any resize "fixed".
    The result is `Math.ceil`ed (it is a clipping height, so rounding down shaves
    the bar's own content). A resize with the menu open — iOS fires one whenever
    its chrome hides — was the other way to poison this value.
  * The height transition still has to be **gated to the animation window**
    (`--menu-surface-duration` is `0s` at rest), or the `ResizeObserver`'s
    corrections would animate.
  The panel deliberately has NO background or `backdrop-filter` of its own: two
  separate backdrop-filter layers each blur their own backdrop, so they never
  blend and leave a visible seam even in the same colour.
- **The surface must be given END states, never tracked.** It carries a
  `backdrop-filter`, so resizing it is expensive — it has to animate ONCE per
  action like the panel it covers. Its `height` transition duration is `0s` by
  default and only becomes `--menu-anim-duration` while `body.menu-animating` is
  set (`animateMenuSurface()`, one 350ms window). Two failure modes already paid
  for: giving it a permanent duration while a `ResizeObserver` re-set the target
  every frame made it chase a moving goal (lag + wrecked easing); tracking the
  panel frame-by-frame with no duration still re-rendered the blur every frame.
  The observer survives only as a safety net (font loads, rotation), rAF-coalesced
  and muted while an animation owns the value.
- **One prediction per click, for the COMBINED end state.** `measureMenuHeight
  ({expand, collapse})` poses the hypothetical layout (things closing set to
  `display:none`, the opening one to its natural size), measures once, and puts
  every inline style back. Callers — the two click handlers, never the panel
  helpers — pass every panel the click will move. Predicting one panel at a time
  is wrong: a panel mid-transition still occupies its old height, so switching
  submenus over-predicted.
- **Suppress transitions around any measurement.** Both `measureMenuHeight` and
  `openPanel`/`closePanel` set inline `transition: none` while posing a
  hypothetical state, commit it with a forced reflow, then restore the previous
  value before the real change. Reason: `padding` is a transitioning property
  here, so the flush that reads the layout would otherwise start a genuine
  padding animation toward the posed state and leave it in flight — a visible
  bump on the first frame of an open. (`height: auto` is not interpolatable, which
  is why the symptom only ever showed at the start.)
- **Measure with `getBoundingClientRect().height`**, not `scrollHeight` or
  `offsetHeight`. `openPanel` releases `height` to `auto` when its timer fires, so
  the animated target must equal exactly what `auto` resolves to; the other two
  are integer-rounded and `scrollHeight` also ignores a last child's bottom margin
  (`.megamenu-item` has `margin-bottom: 20px`) — any mismatch snapped at the end
  of the animation. `box-sizing: border-box` is global, so `height` includes
  padding and the value round-trips.
- **Crossfades need their own layer.** `opacity` interpolates; `background-color`
  + `backdrop-filter` toggled by a class pop in instantly, and `backdrop-filter`
  won't transition from `none`. Hence the `::before` layer (fades via
  `.sticky-header` and `body.menu-overlay`). Same reason `box-shadow` fades to
  **alpha 0 with identical geometry**, never to `none` (which can't interpolate)
  — it's zeroed while the mobile menu is open or it draws a seam at the fold.
- **`.header-shadow` is two nested elements on purpose.** GSAP animates the outer
  wrapper (writes inline `opacity`/`y`/`filter`), so state-driven fades live on
  `.header-shadow-inner` — a CSS rule on the same element would lose to GSAP's
  inline style. The gradient is **hardcoded black**, not a palette token: it's a
  shadow and must stay dark whatever the palette becomes. Height is capped at
  `--header-height` so it can't leak below the sticky bar.
- **Navbar colour** = `--color-navbarBackground` (theme.css), rendered at 80% +
  `blur(var(--blur-md))`. The `.header-area` border-bottom was removed (navbar2
  still has its own).
- **Menu spacing: three different gaps, only one of them free.**
  * Desktop **top-level** row = `.main-menu > ul { gap: 24px }` (the vendor's).
    **Constrained** — it is spent from the same width budget as the logo's
    breathing room: four items = three gaps, so every +1px costs 3px of menu
    width and ~1.5px of the logo→menu gap at `lg` (1100px), where the row is
    tightest. 24px → 35px there, 28px → 29px, 32px → 23px, 36px → 17px. Menu
    items alone (no gaps) are 420px. Re-measure before enlarging.
  * Desktop **dropdown**, all widened 2026-08-16: `.sub-menu { gap: 8px }`
    (vendor 4px) + `padding: 10px` on the panel (vendor 8px) + `10px / 6px`
    padding-inline/block on each `a` (vendor `8px / 4px`), giving 20px between
    adjacent item texts (6 + 8 + 6). Two different levers,
    don't confuse them: the `a` padding IS the hover pill (the sliding
    `::before` fills that box), so it sets the room the highlight gives the
    text; the panel's `gap` sets the distance between pills. Vertically it's
    free — the panel only grows downward. **Horizontally it is not**: the inline
    padding is added twice per side, so each +1px on both the panel and the
    items adds 4px to every item — 8px → 10px is what took `max-width` from 250
    to 260px. Keep them in step or the longest label starts wrapping.
  * Mobile = `padding: 15px 0` per `li`, i.e. 30px between items (the user's own
    change; vendor was 10px/20px).
- **The centred desktop menu starts at `xl`, not `lg`** (`components.css`,
  changed 2026-08-16). Centring gives `.logo` and `.header-actions` an equal
  share of the free space (`flex: 1 1 0`), so the WIDER side pays for it: the
  logo SVG is 280px, the "Accedi ai Servizi" button ~162px, and that 118px
  difference comes out of the logo's gap. Measured logo→menu gap when centred
  (menu block = 492px — four items, all four carrying chevrons, 24px gaps): 50px
  at 1280, 26px at 1200, −24px (overlap) at 1100. Below `xl` the row falls back
  to the vendor's stock `justify-between`, splitting the free space evenly —
  ~35px each side at 1100, i.e. at `lg`, the narrowest this row ever renders.
  `.main-menu` keeps `flex: 0 0 auto` from `lg` up so it can never shrink or
  wrap. This boundary is a **fit threshold, not a design decision** — re-measure
  it if the logo, the button or the menu copy changes width. Padding is NOT an alternative fix:
  there is no spare space to redistribute at those widths, and padding on
  `.logo` would scale the SVG down (preflight gives it `max-width: 100%`).
- **Desktop dropdown width is content-driven** (`.sub-menu` in `components.css`,
  changed 2026-08-16): `width: max-content` + `min-width: 120px` +
  `max-width: 260px`. The vendor's flat 128px was sized for its one-word English
  demo items and wrapped every real Italian label ("Amministrazione trasparente"
  took three lines). Don't put a per-menu px width back — `max-content` fits the
  longest item on one line whatever the copy becomes; navbar2's demo menu (Home
  v1/v2, ~106px of content) lands on the 120px floor. Item widths in "Chi siamo"
  (text + 10px item padding + 10px panel padding per side, 14px Libre
  Baskerville): longest is "Amministrazione trasparente" at 251px, **under the
  260px cap, so that menu resolves to 251px and nothing wraps**. The cap was
  briefly 220px to force that one label onto two lines; a no-wrap panel is the
  later, deliberate choice — to bring the wrap back the cap must go below 251,
  not merely near it. **The cap tracks the paddings** (see the spacing bullet
  above): change one, re-measure the other. Desktop only: the rule lives inside
  `@media (width >= lg)`; the mobile accordion sizes those same `<ul>`s itself.
- **`public/assets/js/active.js` marks the current page in the menu** — and it
  must skip placeholder links. It compares `new URL(item.href).pathname` to
  `location.pathname`, but `item.href` is the RESOLVED url, so the browser turns
  `href="#"` and `href=""` into the current page: while the site is under
  construction and most items are `#`, every one of them matched and lit up,
  propagating `.active` to its parent and top-level item. Guarded since
  2026-08-16 by reading `getAttribute('href')` and bailing on exactly `''` or
  `'#'` — and ONLY those two: relative (`chi-siamo`, `../about`), root-relative,
  absolute and real in-page anchors (`#contatti`) all still go through the
  original `new URL()` comparison untouched, so nothing about path resolution
  changed. Prefer `#` over `""` for a placeholder: an empty href reloads the page
  when clicked.
- **Mobile submenu items fade with their panel** (`< lg`, added 2026-08-16).
  `.sub-menu`/`.mega-menu` `li` sit at `opacity: 0` and the parent top-level
  `li.active` lifts them to 1. Reason: the height animation alone uncovers the
  FIRST items instantly (nothing has travelled behind them yet), so they popped
  in. Asymmetric on purpose — in: `0.1s` delay + `0.25s`, so the panel is already
  moving before the text arrives and both land together on the 0.35s duration;
  out: `0.2s`, no delay, so nothing lingers while the panel collapses. The delay and the longer duration live on
  the `.active` rule, which is what makes the two directions differ.
  **The fade only works because of the ORDER in `main.js`**: `openPanel()` runs
  BEFORE `li.classList.add('active')`. `openPanel` is what takes the panel out of
  `display: none`, and its forced reflow renders the items once in the closed
  state — that rendered opacity:0 is the start value the transition interpolates
  from. With `.active` added first (the original order) the items' very first
  rendered style was already opacity:1, so the fade silently did nothing. Same
  trap for anything else animated on a panel that starts `display: none`.
  Scope note: this touches ONLY `li`s inside a `.sub-menu`/`.mega-menu`. The
  hamburger's own reveal of `.main-menu` is the vendor's clip-path at
  `--menu-anim-duration` and has never been given a fade — keep it that way.
- **Mobile accordions** (`main.js` `menuToggle()`): use the shared
  `openPanel`/`closePanel`/`collapsePanelNow` helpers — never re-inline the
  height juggling. Two traps they exist to avoid: (1) the panels carry their own
  `padding`, which must animate to 0 **with** the height (`padding` is in the CSS
  transition) or it lingers as a strip until `display:none` lands; (2) `height:
  auto → 0` does not interpolate, so a close must pin the current height in px and
  force a reflow first, else it snaps. Each panel keeps a `_panelTimer` so rapid
  taps can't let a stale timeout hide a reopened panel. Making `display:none`
  happen *earlier* does not fix residual space — it kills the animation.
  The helpers must NOT touch the background surface: only the click handlers know
  the full set of panels involved, so prediction belongs there.
- **The mobile panel's `max-height` must use `svh`, not `vh`**
  (`.main-menu`, fixed 2026-08-16): `calc(100svh - var(--header-height, 80px))`.
  iOS resolves `vh` against the LARGE viewport (chrome hidden), so the vendor's
  `calc(100vh - 80px)` let the panel be taller than the screen really is — it
  then never overflowed, `overflow: auto` gave it no scrollbar, and with the body
  scroll-locked the last items and the CTA button were **unreachable on a real
  iPhone**. `svh` is the worst case (chrome visible), so the bottom is always in
  reach; `dvh` would resize the panel mid-scroll as the chrome hides. It also
  carries `padding-bottom: calc(30px + env(safe-area-inset-bottom, 0px))` for the
  home indicator. **Desktop device-emulation cannot reproduce this** — its
  viewport is fixed and has no dynamic browser chrome. Test the phone.
- **Don't let JS write layout styles onto `.main-menu` itself.** Inline
  `height`/`display` persist across breakpoints, so anything set for the mobile
  panel would collapse the desktop nav after a resize. That's why the panel keeps
  its `clip-path` reveal instead of an animated height like the submenus.
- **THE recurring menu trap: the vendor's desktop rules guard `display` and
  `height` with `!important`, but NOT `padding`.** On desktop the dropdowns are
  `display: flex !important` / `height: fit-content|unset !important`, precisely
  so the mobile accordion's inline styles can't affect them. Padding was left
  unguarded, so any inline `padding: 0` the accordion writes **sticks
  permanently** and flattens the desktop dropdowns. `closePanel`'s
  `display === 'none'` guard does not save you: `!important` keeps those panels
  "not none", so it treats them as open and animates them shut.
  **Rule: every handler that writes accordion styles must gate on
  `isMobileNav()`** — `getComputedStyle(menuToggleBtn).display !== 'none'`, i.e.
  derived from the hamburger so the breakpoint stays only in CSS. Currently gated:
  the top-level delegation handler, the mega-item click handler, and the
  close-on-outside-click listener. (The hamburger's own handler can't fire on
  desktop — the button is `display:none`.) Three symptoms already paid for, all
  the same bug: padding lost after resizing narrow→wide; after clicking a
  top-level button or mega heading on desktop; and after **any** outside click on
  desktop — the back-to-top button (`#progress`) was the obvious one, since its
  click bubbles to `document`. Fix by gating or by handing panels back to CSS,
  never by adding more `!important`.
- **Crossing the `lg` breakpoint must reset the mobile menu**
  (`syncMenuToBreakpoint()`, bound to `resize` and run once at init). Without it,
  opening the menu narrow and then widening left `--menu-height` at the panel's
  measured height (bar stayed thick), plus `body.menu-overlay` (background forced
  on, body still scroll-locked) and `.menu-active`. Two rules for it:
  * It shares `isMobileNav()` (above) and only acts on an actual crossing
    (tracked in `mobileNav`), so an ordinary resize costs one `getComputedStyle`.
  * **Entering desktop it calls `clearPanelStyles()`** on every
    `.sub-menu`/`.mega-menu`/`.mega-menu-list`, removing ALL inline props
    (`display`, `height`, `padding-*`, `overflow`, `transition`) — the cleanup
    half of the trap above. The init call runs *after* `enhanceMegaMenu()`, which
    collapses every `.mega-menu-list` inline at load regardless of width.
- **Home v1 hero**: see `docs/hero.md` — it is no longer just a
  background image.
