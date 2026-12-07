<!-- Split out of CLAUDE.md on 2026-08-18 to keep the always-loaded
file small. Read this file BEFORE touching the code it describes. -->

# Scrolling (page scrolls + scroll-to-top button)

## Programmatic scrolling (both arrow buttons)

`main.js` `smoothScrollPageTo(y)` — used by the hero arrow and `#progress`.
`PAGE_SCROLL_DURATION = 1.2`, `power2.inOut`. Two traps, both paid for:

- **Do NOT use `smoother.scrollTo(y, true)`.** It has no duration of its own: it
  borrows the smoother's `smooth` (0.8s) and, on touch, `smoothTouch` — which is
  `0.1` here, so the same tap was a jump-cut on a phone and a glide on a laptop.
- **Do NOT tween `smoother.scrollTop`** (even though ScrollSmoother does it
  internally). That setter flags the smoother's "jump, don't smooth" path: every
  frame it sets `j = true`, and the smoother reacts by pausing its scrub tween
  and forcing it to its end. It leaves the smoother desynced, so the NEXT
  programmatic scroll moved the scrollbar while the content stayed frozen until
  a manual scroll resynced it (symptom: press down-arrow, then up-arrow → page
  appears frozen).
- Instead animate the **native** scroll position (`window.scrollTo`) — the same
  channel a user scroll uses — and let the smoother lag the content as usual.
- One owner at a time: `killPageScrollTween()` runs before each new scroll and
  on `wheel`/`touchstart`/`keydown`, so user input always wins.

## Scroll-to-top button (`#progress`)

`templates/Base/Home/index/scrollTop.html.twig` — included by every page.
Round and small (32/36px outer, 28/32px inner disc, 14px arrow). The vendor's
45°-rotated square is gone, and with it the `rotate-90` utility and the
`moving-animation` counter-rotation (see the deleted `gototop` keyframes above).
**The progress ring is written inline by JS**, so its colours live on `.progress`
as `--progress-fill` / `--progress-track` (terracotta on the warm hairline) and
`scrollToTop()` only supplies the percentage — never hardcode colours there.

It slides **up** on reveal (`translateY`), not in from the right as the vendor
had it. Below `lg` this button and the site-map button (`.sitemap-toggle`,
`components.css`) come in on the same `scrollY > 100`, at the same height, one
in each bottom corner — two different slide directions there read as a glitch,
so change the two together or not at all.
