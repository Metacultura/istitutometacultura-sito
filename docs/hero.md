<!-- Split out of CLAUDE.md on 2026-08-18 to keep the always-loaded
file small. Read this file BEFORE touching the code it describes. -->

# Home v1 hero (rebuilt 2026-08-13 — read before touching)

`templates/index.html.twig` `[data-hero-section]`; all CSS in `sections.css`
unless noted. Structure: `<img>` (`z-[-1]`) → veil (`::after`) → `.container`
→ `.border-container.relative.z-1` → centred copy block (h1, h2, p, arrow).

- **Full-bleed painting** `assets/img/home/lorenzodemedici.avif`, `object-cover`,
  empty `alt` (decorative). The vendor's `data-speed`/`data-lag` ScrollSmoother
  parallax attributes were REMOVED — they made the image stutter on first scroll
  and drift up under the navbar. Entrance tween is `scale 1 → 1.05` with no `y`:
  anything below scale 1, or any translate, exposes the image edges.
- **`.hero-bg-under-header`** does four things, and three of them depend on the
  first: negative `margin-top` of `--header-height` + equal `padding-top` (image
  runs behind the fixed navbar, text stays put); `--color-heroBackground`
  (#241f1b, hero only — the body stays `--color-secondary`); `min-height:
  100svh`; flex column + `justify-content: center`.
  * The viewport fit works BECAUSE of the negative margin — the section's top
    edge is at the top of the viewport, so a viewport-height box ends at the
    fold. `box-sizing: border-box` is global, so `padding-top` is inside it.
  * `min-height`, not `height`: long copy grows the section instead of being
    clipped by its own `overflow-hidden`.
  * `svh`, NOT `vh`/`dvh`: `vh` overflows behind mobile browser chrome; `dvh`
    resizes when that chrome hides mid-scroll, under ScrollSmoother.
  * **`section-bottom-border` was removed from this section.** With border-box
    that 1px `--color-lineColor` rule is drawn INSIDE the 100svh and reads as a
    pale gap along the bottom of the window.
- **Image darkening is a layer, not a filter.** `&::after { inset: 0;
  background: rgb(0 0 0 / 0.3) }`. Do NOT use `filter: brightness()` on the
  `<img>`: GSAP's entrance tween writes an inline `filter: blur(...)` on that
  exact element and would wipe it. No new z-index needed — image is `z-[-1]`,
  copy wrapper is `z-1`, a positioned layer at `auto` lands between them.
- **Type.** `--font-baskerville` (Baskerville Display PT) is applied via
  `[data-hero-section] :is(h1, h2)` — hero-scoped on purpose: the family has ONE
  cut (400 roman) and the demo pages' headings carry `font-semibold`, which
  would render faux-bold. Since 7 set 2026 the hero is no longer its only user:
  `.page-banner-title` uses it too (see the banner section in CLAUDE.md), with
  its own `font-weight: 400`. Both scopes are narrow; keep it that way. `--heading-scale: 1.15` on the section is an optical
  correction for its small x-height; `base.css`'s h1 ladder and `.hero-subtitle`
  both multiply their px by `var(--heading-scale, 1)` (default 1 = no change
  anywhere else), so ONE number scales both headings — never restate a ladder.
  Below 640px the h1 opens at 48px instead of 40px (`≈55px` scaled); ~56px is
  where "Umanistica" starts wrapping on a 360px phone.
- **`.hero-copy-shadow`** (h1 + h2 only, not the paragraph — `text-shadow`
  inherits, so it sits on the elements, not the wrapper). Black hardcoded, like
  the navbar vignette: a shadow stays dark whatever the palette becomes.
- **Scroll-down arrow `.hero-scroll-next`** is IN THE FLOW of the copy block,
  after the paragraph — not absolutely positioned. That is the point: its
  `margin-top: clamp(40px, 10svh, 120px)` grows the centred block, which pushes
  the copy up. The copy rises by HALF whatever the button adds, so a small gap
  reads as no shift at all. Its bob keyframe animates the **`translate`
  property**, not `transform`, because the element carries `data-button` and
  GSAP writes an inline `transform` on it — the two compose; a transform-based
  keyframe would be overwritten (and previously also had to carry the `-50%`
  centring, which is now `margin-inline: auto`).
- **Entrance timeline** (`main.js` §3.1): h1 and h2 are ONE tween
  (`titleLines`, position 0, `delay: 0.4`) so they share start, duration and
  ease exactly. The vendor ran `[data-subtitle]` as a separate badge tween
  starting 0.2s before the title, which reads as an unintended stagger now that
  the h2 is the headline's second line. Keeping the delay at position 0 leaves
  every downstream `"-=0.6"` (excerpt, image zoom, arrow, navbar drop) where it
  was. The arrow reuses the freed `data-button` slot.
  Appended after the navbar drop: the site-map button (bottom-left, outside the
  hero) slides up on the same 0.6/`power3.out` as the navbar, because on this
  page alone it would otherwise pop onto the black fresco while the entrance is
  still running. Last tween in the timeline, so it shifts nothing before it, and
  its inline GSAP styles are what suppress the `.is-ready` class the other pages
  use.
  * It is selected by **`[data-sitemap-hero-entrance]`, not by the button
    itself** — `sitemap.js` stamps that attribute only at desktop widths (below
    `lg` the button waits for the first scroll instead). Stamping nothing is how
    the mobile case opts out, which keeps the breakpoint out of `main.js`
    entirely. `sitemap.js` is `defer`red, so it runs before `DOMContentLoaded`
    and the attribute is always there by the time `initAnimations()` looks.
