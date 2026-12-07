# Handoff: a native text editor for the migrated WordPress pages

**Written 2026-08-22 on the Linux server, for a Claude Code session on the
owner's Mac.** Everything below was verified on the running system, not
recalled. Where a number appears (byte counts, widths, element counts) it was
measured on 2026-08-22 with the commands shown at the end.

The goal: replace Pinegrow with a small **SwiftUI + WKWebView** app for editing
the text and image placement of 24 migrated pages. This file is the complete
brief — the site, the markup, the layout rules the editor must reproduce, what
was already tried and why it failed, and the proposed design.

---

## 1. The site

| | |
|---|---|
| Live (new) | **https://nc.istitutometacultura.org** — Netcup, `159.195.111.80`, Debian 13, **nginx → PHP-FPM 8.4** under CloudPanel. No Apache. |
| Project root | `/home/ame/htdocs/nc.istitutometacultura.org` (docroot is its `public/`) |
| Stack | Symfony **8.0**, Webpack Encore, **Tailwind v4** |
| Old server | `test.istitutometacultura.org` — `75.119.137.28`, HestiaCP + Apache. **Still running**, still serving DNS (`ns1`/`ns2`) for the whole domain. To be retired once DNS moves. |
| Old WordPress site | `https://istitutometacultura.org` — public, still up. **All 218 images in the partials are still hot-linked to it.** |
| Auth | The new site is **entirely behind basic auth** while under construction (user `metacultura`, password in `/root/.riteflow-preview-credentials` — root-only). |
| Files owned by | `ame:ame`, mode `rw-rw----`. PHP-FPM workers run as `ame`, so the app's SFTP user should be `ame` too. |
| Git | Repo at the project root, branch `main`, **no remote** (local checkpoints only). |

Relevant commits:

- `8df7a2f` — the migration itself (24 partials, `PageController`, `page.html.twig`) plus the Pinegrow setup.
- `2d7a90b` — preview padding fix so the editor column matches the site at 1080px.

`CLAUDE.md` at the project root is the main project brief; `docs/navbar.md`,
`docs/hero.md`, `docs/scrolling.md` are component post-mortems. **This file is
the only one that matters for the editor app.**

---

## 2. The files to be edited

24 content partials:

```
templates/pages/<section>/<page>.html.twig
  chi-siamo/       6 pages
  infrastruttura/  5 pages
  la-ricerca/     12 pages
  progetti/        1 page
```

Rendering chain: `src/Controller/PageController.php` holds `const PAGES`, a
slug → title map, and a catch-all `/{slug}` route (`app_page`, `priority: -1`,
slugs contain a slash). It renders the shared `templates/page.html.twig`
(navbar, `<h2>` title, footer), which `{% include %}`s the partial. **`PAGES`
is the authoritative list of editable slugs — the app should read it, or a JSON
export of it, rather than globbing the directory.**

Provenance (which Divi export each page came from, and its old URL) lives in
`wp-migration/coggle-map.md`. It is NOT in the partials any more — see §5.

### Structure of a partial

```twig
{#<link rel="stylesheet" href="https://test.istitutometacultura.org/build/app.css"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400;1,700&display=swap"><style>body{max-width:1080px;margin:0 auto;padding:3rem 0;background-color:var(--color-secondary,#f4f1ea);font-size:0}body>article{font-size:var(--text-base,1rem)}</style>#}
<article class="article-content">
<p class="p1" style="text-align: justify;">…</p>
…
</article>
```

Line 1 is a **Twig comment holding preview-only markup**. Twig strips comments
at compile time, so none of it reaches the rendered page (verified: the only
`/build/app.css` in the output is `base.html.twig`'s own `<head>` link). It
exists solely so the fragment opens styled in an external editor. **The Mac app
should inject its own CSS instead, at which point line 1 can be deleted from all
24 files** — one `sed`, and the rendered output is unaffected either way.

`<article class="article-content">` lives **inside each partial**, not in
`page.html.twig`. That was deliberate: the prose rules are nested under that
class, so a fragment without it renders unstyled. Keep it.

---

## 3. Markup inventory (measured, all 24 files)

This is what the editor must round-trip **without normalising it away**. It is
raw Divi/WordPress output and it is not pretty, but it is what the CSS targets.

**Paragraphs** — 1265 with a WP class:

| class | count |
|---|---|
| `p1` | 957 |
| `p2` | 235 |
| `p4` | 33 |
| `p3` | 21 |
| `p5` | 16 |
| `p7`, `p10`, `p11` | 1 each |

**Inline styles on paragraphs** — 1589 occurrences:

| style | count |
|---|---|
| `text-align: justify;` | 1311 |
| `text-align: justify; padding-left: 40px;` | 209 |
| `padding-left: 40px; text-align: justify;` | 53 |
| `font-size: x-large;` | 16 |

`padding-left: 40px` marks the indented sub-clauses (the “– …” lines). Note the
two orderings of the same declaration pair — do not "tidy" them, just preserve
the attribute verbatim.

**Images** — 218 total, every one of them:

- hot-linked to `https://istitutometacultura.org/wp-content/uploads/…`
- carries `width=` and `height=` attributes
- carries `class="wp-image-<N> align…"`, with a unique `wp-image-N` id

| alignment | count |
|---|---|
| `alignright` | 107 |
| `alignleft` | 97 |
| `aligncenter` | 14 |

162 of them sit **inside a `<p>`**, before the text — that is how the float
wraps. There are **zero** `size-full` / `size-large` / `size-medium` classes
left, and it must stay that way: `size-full` is also a Tailwind utility
(width/height 100%), and if one reappears in a scanned template Tailwind
generates it and stretches the image to full width. This was a real, reported
bug (fixed 2026-08-19).

**Other tags present:** 219 `<br>`, 161 `<span>` (144 of them
`class="Apple-converted-space"`, 16 `style="font-size: x-large;"`, 1 `class="s1"`),
89 `<strong>`, 31 `<em>`, **1** `<a>`.

**Not present at all:** no `<h1>`–`<h6>`, no `<ul>`/`<ol>`/`<li>`, no tables, no
iframes, no `<div>`. The bullet-looking lines are literal `-` and `–`
characters inside paragraphs. **The editor therefore needs no list, heading or
table handling** — which removes most of the usual WYSIWYG complexity.

---

## 4. The layout the editor must reproduce

Getting this exactly right is the whole point of the app: the owner places
floated images by eye, so a column even 48px off produces wrong decisions.

**Live chain:** `section.bg-secondary` → `.container` (`max-width: 1440px`,
`padding-inline: 48px` at ≥1100px) → `.border-container` →
`div.max-w-[1080px].mx-auto` → `article.article-content` → `p`.

**Effective text column: a flat 1080px** once the viewport is ≳1176px. Below
that it narrows with the window.

The trap: `.article-content` opens with `max-width: 65ch` (the Tailwind prose
default, built CSS line ~4064) but the **same rule ends with a trailing
`max-width: 100%`** (line ~4476), which wins — last declaration in the same
rule. So the article is *not* 65ch; it fills the 1080px wrapper. Anyone
reading only the first declaration will build a ~570px column and everything
will look wrong.

Nothing else constrains width: no `width`/`max-width` on `p`, none on
`.p1`/`.p2` (their rule sets only line-height, weight, padding-bottom, margins),
and no inline widths on any paragraph.

**Body text is 16px** — `--text-base: 1rem`. The face is **Libre Baskerville**,
which leads all three font tokens (`--font-urbanist`, `--font-dmSans`,
`--font-instrument` in `assets/styles/theme.css:19-21`).

For comparison, the **old** WordPress site is `.container{width:80%;max-width:1080px}`
with the row at `width:100%`, and body text forced to **21px** by
`public/text/textstyles.css:13`. So it only reaches 1080px above a ~1350px
window, and shows far fewer characters per line. Pages will *not* look the same
as the old site, and shouldn't.

**Minimum viable canvas:** an 1080px-wide box, 16px Libre Baskerville, the real
`app.css` applied, no horizontal padding.

---

## 5. What was already tried — read this before choosing an approach

**Pinegrow** was set up and worked for text, then rejected: it cannot move
images while preserving their classes. Along the way several constraints were
discovered the hard way; they apply to *any* external editor, including the new
app:

1. **The files are edited off-machine.** They are pulled over FTP, so anything
   a partial references for preview must be an **absolute URL, fetchable
   without credentials**. Relative paths are useless. This is why line 1 points
   at `test.` and not at `nc.` — see the open issue in §7.
2. **A 401 fails silently.** Pinegrow renders unstyled rather than reporting the
   auth failure. **A native app can just send basic auth and avoid the whole
   problem** — this is the single biggest advantage of the app over Pinegrow.
3. **Self-hosted fonts can't be used from a local file.** `/assets/fonts/*.woff2`
   sends no `Access-Control-Allow-Origin`, so Chromium blocks the cross-origin
   webfont for a `file://` page. Hence the Google Fonts link. A native app
   should **bundle the font or inline it as a `data:` URI** instead.
4. **Comment prose is displayed as page text.** Every partial used to carry a
   6-line provenance header; Pinegrow rendered it at the top of the page. Removed
   2026-08-20 — that mapping now lives only in `wp-migration/coggle-map.md`.
5. **A literal `<tag>` written inside a `{# #}` comment is parsed as real
   markup.** The old headers contained the text `<article class="article-content">`,
   which an HTML parser reads as an unclosed tag that swallows the document.
6. **The editor overwrites and re-indents on save.** Expect a large
   whitespace-only diff on the first save of each file. Commit before starting.

---

## 6. Proposed design for the Mac app

### Architecture

SwiftUI shell + **`WKWebView` canvas**. Native layout cannot reproduce justified
text with floated images, so the canvas must be a web view loading the real
`app.css`. That is not a compromise — it is what makes the preview exact.

- **Canvas:** `loadHTMLString` (or a custom scheme handler) with a small harness
  document: `<link>` to the app's cached copy of `app.css`, an inlined
  `@font-face` for Libre Baskerville, the 1080px wrapper, and the partial's
  `<article>` as `contenteditable`.
- **CSS refresh:** fetch `https://nc.istitutometacultura.org/build/app.css` with
  basic auth on launch, cache it locally. This removes the copy-CSS-to-the-old-
  server chore entirely (§7).
- **Bridge:** `WKScriptMessageHandler` for selection/caret changes,
  `evaluateJavaScript` for commands.
- **Transport:** SFTP to `ame@159.195.111.80`, path
  `/home/ame/htdocs/nc.istitutometacultura.org/templates/pages/<slug>.html.twig`.
  Optionally run `git commit` over SSH after each save so every edit is
  revertable.

### The image model — the part Pinegrow got wrong

Images are **floated inside paragraphs**, not positioned. "Moving" one means
choosing *which paragraph it anchors to* and *which side it floats to*. A
drag-anywhere editor produces markup this CSS cannot reproduce, then fights the
user over classes. So the inspector should expose exactly:

- **anchor** — which paragraph the `<img>` sits in (move up/down a paragraph)
- **side** — `alignleft` / `alignright` / `aligncenter`
- **width** — the `width` attribute (keep `height` proportional or drop it)
- **alt text**

Every combination then renders identically in the app and on the site, by
construction. Preserve `wp-image-<N>` untouched; it is the only link back to the
WordPress media library.

### Save pipeline

1. Take `article.innerHTML` from the web view.
2. **Normalise contenteditable artefacts**: browsers inject `<div>`, stray
   `<br>`, `style` attributes on paste, and macOS smart quotes. Strip injected
   `<div>`/`style`, keep `<br>`/`<strong>`/`<em>`/`<span>`, and leave the
   existing `class`/`style` attributes on `<p>` and `<img>` exactly as found.
   Typographic quotes are *wanted* here — the Italian text uses `’` and `«»`.
3. Re-wrap in `<article class="article-content">` … `</article>`.
4. Write the file (with line 1 if it is still in use, without it once the app
   injects its own CSS).
5. Commit.

A **round-trip test is the first thing to build**: load all 24 files, save them
untouched, and assert the bytes are identical. If that passes, the normaliser is
safe. This is easy to get wrong and expensive to notice later.

### Non-goals

No headings, lists, tables, or link editing beyond the single `<a>` in the
corpus. No CSS editing. No page creation — the 24 slugs are fixed in
`PageController::PAGES`.

---

## 7. Open issues to carry over

1. **The preview CSS URL points at the old server.** Line 1 of every partial
   loads `https://test.istitutometacultura.org/build/app.css`, chosen because
   the old box exempts `/build/` and `/assets/` from basic auth while nc exempts
   nothing (verified: on nc, `/`, `/build/app.css` and the fonts are all 401).
   That copy must be **manually re-uploaded after every CSS rebuild** — it has
   gone stale twice already — and it dies with the machine. Two fixes, either
   ends the chore:
   - the app fetches the CSS from nc with basic auth (preferred — no server change), or
   - nginx on nc gets, in the CloudPanel vhost, `location ^~ /build/ { auth_basic off; }`
     (needs root; `.htaccess` does nothing on nc).
2. **`npm run dev` does not fire on Twig changes.** The systemd unit `ame-watch`
   rebuilds on save, but if editing introduces a new Tailwind class in a
   template, run `sudo -u ame npm run dev` manually. Tailwind scans
   `@source "../../templates"` (`assets/styles/app.css:33`), extension-agnostic.
3. **A CSS syntax error can wedge the watcher** and delete the built `app.css`;
   it then replays a stale error forever. Fix the source, confirm with a one-off
   `npm run dev`, then `systemctl restart ame-watch` — never hand-kill webpack.
4. **DNS still lives on the old server.** It must move before that box is
   decommissioned or the whole domain goes dark.

---

## 8. Verification commands

```bash
# ── on the server ──────────────────────────────────────────────
cd /home/ame/htdocs/nc.istitutometacultura.org

php bin/console lint:twig templates          # all templates parse

# nothing from the preview comment may reach the rendered page
php -S 127.0.0.1:8899 dev-router.php &
curl -s http://127.0.0.1:8899/chi-siamo/la-missione | grep -c '{#'          # → 0
curl -s http://127.0.0.1:8899/chi-siamo/la-missione | grep -c 'article-content'  # → 1

# the width rules, in the built CSS
grep -n -A3 '^\.article-content {' public/build/app.css   # opens with max-width: 65ch
grep -n 'max-width: 100%' public/build/app.css            # the trailing override that wins
grep -n 'max-width: 1080px' public/build/app.css

# markup inventory (re-run after any bulk edit)
grep -rho '<img [^>]*>' templates/pages/ | grep -o 'align[a-z]*' | sort | uniq -c
grep -rho '<p [^>]*>' templates/pages/ | grep -o 'class="[^"]*"' | sort | uniq -c | sort -rn
grep -rc 'size-full\|size-large\|size-medium' templates/pages/ | grep -v ':0'   # must be empty

# ── from the Mac ───────────────────────────────────────────────
curl -su metacultura:PASS https://nc.istitutometacultura.org/build/app.css | md5sum
```
