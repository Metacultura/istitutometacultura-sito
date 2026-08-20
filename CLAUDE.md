# Istituto Metacultura website (Riteflow template, Symfony + Tailwind v4)

Website for istitutometacultura.org, built on the purchased "Riteflow" template
(Shreethemes). **The app IS this directory.** On the old server it sat inside a
`riteflow/Riteflow_Symfony/` wrapper next to vendor extras (`Documentation/`,
`Figma/`); those were deliberately NOT migrated — they are never needed for builds.

## Live site (migrated to Netcup 2026-08-18)

**https://nc.istitutometacultura.org** — Netcup root server `159.195.111.80`,
Debian 13 (trixie), kernel 6.12, 8 vCPU AMD EPYC 9645, 15 GB RAM, 503 GB disk.
Served by **nginx → PHP-FPM 8.4** under **CloudPanel 6.0.8**.
**There is NO Apache on this machine.** Docroot is `public/` of this directory
(`/home/ame/htdocs/nc.istitutometacultura.org/public`). Let's Encrypt cert,
forced HTTPS, HTTP/2 (QUIC listeners present, `http3 off`).
Basic-auth protected while under construction — user `metacultura`, password in
`/root/.riteflow-preview-credentials`. See the nginx section below; **editing
`public/.htaccess` does nothing here.**

Files are owned by the site user **`ame`** — run project commands as that
user (`sudo -u ame …`), not as root, or you will leave root-owned files
that PHP-FPM cannot write.

**The OLD server is still running in parallel**: `test.istitutometacultura.org`
(`75.119.137.28`, HestiaCP + Apache + `.htaccess`). It also still serves DNS for
the entire domain — `ns1` and `ns2.istitutometacultura.org` BOTH point at it.
**DNS must be moved before that machine is ever decommissioned**, or every
domain goes dark with it.

A **systemd unit** rebuilds CSS/JS on save:

```bash
systemctl status ame-watch      # is the watcher alive?
systemctl restart ame-watch     # after a wedged build
tail -f /home/ame/logs/ame-watch.log
```

Editing loop: save file → ~1 s → refresh browser. (Builds take ~1 s here versus
~6 s on the old box.)
**A CSS syntax error can still wedge the watcher** (seen 2026-08-16 on the old
server, an unterminated comment in `components.css`): every later rebuild
replays the SAME stale error — old line number and old text, so it looks like
your fix didn't take — and emits a bundle with no `app.css` at all, deleting the
built file. Fixing the source is not enough. Confirm the source is really valid
with a one-off `sudo -u ame npm run dev`, then
`systemctl restart ame-watch`. Unlike the old cron watcher, systemd owns
the process, so **never hand-kill webpack** — restart the unit. That also makes
duplicate watchers impossible; the old server accumulated two of them (one
wedged since Aug 16) precisely because the restart was done by hand.

## Commands (run inside this directory)

```bash
# PHP — 8.4 IS the system default here. No version suffix, no explicit path.
php -v                       # 8.4.x
sudo -u ame composer install     # composer 2.10.2 is system-wide
sudo -u ame php bin/console <command>

# Node 22 is installed system-wide (NodeSource). No nvm, no `nvm use`.
sudo -u ame npm run dev          # one-off dev build → public/build/
sudo -u ame npm run build        # production build (minified + versioned)
# Do NOT run `npm run watch` by hand — systemd already runs it (see above).
```

**Differences from the old server — every one of these rules is now obsolete:**

| Old server | Here |
|---|---|
| `/usr/bin/php8.4` explicitly (CLI default was 8.3) | plain `php` (8.4 is default; 7.1–8.5 installed) |
| repo-local `composer.phar` | system-wide `composer` |
| `nvm use 22` before Node work | Node 22 system-wide |
| `@reboot` cron watcher + `start-watch.sh` | `systemctl … ame-watch` |
| `php -S … dev-router.php` fallback server | not needed — nginx serves it directly |
| HestiaCP (`v-*` commands) | CloudPanel (`clpctl`) |

Still true: `composer install` must run **before** `npm install` (package.json
has a `file:vendor/symfony/ux-turbo/assets` dependency). And don't `pkill -f` a
pattern that appears in your own command line.

## nginx, and the `.htaccess` that no longer does anything

`public/.htaccess` was migrated for reference but **Apache is not installed, so
nothing reads it**. Its three jobs are now nginx directives:

| `.htaccess` did | nginx equivalent | where |
|---|---|---|
| `AuthType Basic` + `AuthUserFile` | `auth_basic` + `auth_basic_user_file` | vhost, 443 block |
| `DirectoryIndex index.php` | `index index.php index.html;` | vhost, 8080 block |
| `RewriteRule ^ index.php` (front controller) | `try_files $uri $uri/ /index.php?$args;` | vhost, 8080 block |

**CloudPanel's vhost is two server blocks**, and knowing which is which matters:

- **443/80 block** — public entry. Holds TLS, the http→https redirect, basic
  auth, and `proxy_pass http://127.0.0.1:8080`.
- **8080 block** — the real site. Holds `root …/public`, the Symfony
  `try_files`, and `fastcgi_pass 127.0.0.1:19001` (a PHP-FPM pool dedicated to
  the `ame` user — *not* the shared 19000). Port 8080 is not open in ufw,
  so it is reachable only from localhost.

Put request-level things (auth, redirects, headers) in the **443** block and
PHP/routing things in the **8080** block.

**The vhost lives in a database, not just on disk.** The file
`/etc/nginx/sites-enabled/nc.istitutometacultura.org.conf` is *rendered* from
`site.vhost_template` in CloudPanel's SQLite DB
(`/home/clp/htdocs/app/data/db.sq3`), which contains `{{settings}}`,
`{{root}}`, `{{ssl_certificate}}` placeholders. CloudPanel re-renders the file
whenever site settings change, **discarding hand edits**. Basic auth was
therefore added to BOTH the DB template (before the `{{settings}}` marker) and
the live file. If you change the vhost, change both, then:

```bash
nginx -t && systemctl reload nginx
```

`location ~ /.well-known { auth_basic off; }` must stay — without it Let's
Encrypt renewals get a 401 and silently stop working. Verify with:

```bash
curl -o /dev/null -w '%{http_code}\n' https://nc.istitutometacultura.org/          # 401
curl -u metacultura:PASS -o /dev/null -w '%{http_code}\n' https://nc.istitutometacultura.org/   # 200
curl -o /dev/null -w '%{http_code}\n' https://nc.istitutometacultura.org/.well-known/x          # 404, NOT 401
```

To go public, remove the two `auth_basic` lines from the 443 block *and* from
the DB template.

**Varnish**: the site row has `varnish_cache = 1`, but the rendered vhost
proxies straight to `127.0.0.1:8080`, so Varnish (`:6081`) is **not** in the
request path. Leave it that way while `APP_ENV=dev` — caching a dev-mode
Symfony app breaks the profiler and serves stale pages.

## Where to change X

| What | Where |
|---|---|
| **Colors, fonts, breakpoints (theme tokens)** | `assets/styles/theme.css` — the ONLY place. Then rebuild. |
| @font-face / font files | `assets/styles/fonts.css` + `public/assets/fonts/` — every text face is self-hosted (see Fonts below) |
| Element defaults (body, h1–h6, links), scrollbar | `assets/styles/base.css` (scrollbar = solid `--color-tertiary` thumb on `--color-lineColor` track; the vendor's blue gradient was dropped) |
| Site chrome CSS (buttons, navbar, menu) | `assets/styles/components.css` |
| Page-section CSS (pricing, faq, article…) | `assets/styles/sections.css` |
| Custom keyframes / @property | `assets/styles/animations.css` |
| Tailwind entry / content scanning | `assets/styles/app.css` (`@source` allowlist) |
| **nginx vhost / basic auth / TLS** | `/etc/nginx/sites-enabled/nc.istitutometacultura.org.conf` AND `site.vhost_template` in `/home/clp/htdocs/app/data/db.sq3` — change both (see nginx section) |
| **CSS/JS watcher** | systemd unit `ame-watch` (`/etc/systemd/system/ame-watch.service`); log `/home/ame/logs/ame-watch.log` |
| PHP-FPM pool settings (memory_limit, timeouts) | `PHP_VALUE` block in the vhost's 8080 server block |
| Routes + page data (hardcoded PHP arrays) | `src/Controller/HomeController.php`, `BlogController.php`, `ContactController.php` |
| **Migrated WP text pages** (slug↔title map, article chrome, content) | `src/Controller/PageController.php` (catch-all `/{slug}`, priority -1) + `templates/page.html.twig` + `templates/pages/<slug>.html.twig` — see `wp-migration/coggle-map.md` for the menu↔page mapping |
| Base layout, `<head>`, per-page title/meta | `templates/Base/base.html.twig` (blocks: `title`, `meta_description`, `stylesheets`, `content`) |
| Navbar / footer | `templates/Base/navbar.html.twig` (+`navbar2` for index-2), `footer.html.twig` |
| Page templates / section partials | `templates/*.html.twig` compose `{% include %}`s from `templates/Base/**` |
| Slider/scroll/menu JS behavior | `public/assets/js/main.js` (GSAP + Swiper + Lenis; vendor-written) |
| Contact form | `templates/contact.html.twig` + `src/Controller/ContactController.php` + `public/assets/js/contact.js` |
| **Home v1 hero** (full-viewport, fresco, copy, arrow) | `templates/index.html.twig` (`[data-hero-section]`) + `sections.css` (`.hero-*`) + `main.js` §3.1 — **read `docs/hero.md` first** |
| Programmatic page scrolls (both arrow buttons) | `main.js` `smoothScrollPageTo()` — see `docs/scrolling.md` |
| Heading size ladders | `base.css` (`h1`…`h6`) + `sections.css` (`.hero-subtitle`); scale a section with `--heading-scale` |
| Navbar surface / mobile menu / vignette | `components.css` (`.header-area`, `.header-shadow`, `.main-menu`) + `main.js` `menuToggle()` — **read `docs/navbar.md` first** |

## Styling rules (important)

- Tailwind **v4**: CSS-first config. There is NO `tailwind.config.js` and NO SCSS.
  All tokens live in `@theme` in `assets/styles/theme.css`; utilities like
  `bg-primary`, `font-urbanist`, `text-offWhite` derive from them.
- **Never edit generated CSS**: `public/build/*` (build output) and
  `public/assets/css/style.legacy.css` (the vendor's original compiled CSS, kept
  only as reference — not loaded by any page). `public/assets/css/plugin.css` is
  frozen vendor CSS (Swiper etc.) — loaded, but never edit.
- Breakpoints are px on purpose (`sm 640 / md 769 / lg 1100 / xl 1280 / 2xl 1536`)
  — md is deliberately 1px off the Tailwind default (768); don't "fix". `lg` is
  **1100px, settled 2026-08-16** and treated as final (vendor 1025 → 1200 on
  2026-08-04 → 1025 → 1100, all at the user's request). Because every `lg` query
  reads `theme()` (below), moving it is one token edit — but it is a **fit**
  constraint, not a taste one: `lg` is also the desktop/mobile navbar split, so
  it must stay wide enough for logo + menu + button to sit in the bar. At 1100
  they have ~35px of gap each side; at 1025 they overflow by ~3px. Re-measure
  before moving it, and whenever the navbar copy changes.
- **Changing a breakpoint is NOT just a theme.css edit.** The tokens only drive
  the `sm:`/`md:`/`lg:`… utilities in the templates. The recovered vendor CSS also
  contains ~84 hand-written media queries whose px values merely *look* like the
  tokens (`sections.css` 41, `base.css` 24, `components.css` 19) — they don't
  follow. `lg` has already been converted: every one of its 29 queries now reads
  `@media (width >= theme(--breakpoint-lg))` (or `width <` for the mobile side),
  which this Tailwind resolves at build time, so the token really is the only
  place for `lg`. **sm/md/xl/2xl are still literals** (one exception: the navbar
  centring query added 2026-08-16 uses `theme(--breakpoint-xl)`) — moving one of those means
  changing the token AND its hardcoded queries, or converting them to `theme()`
  first. Find them with:
  `grep -n "@media.*640px" assets/styles/*.css` (swap the value).
  Two literals to leave alone: `980/981px` in `sections.css` come from the old
  WordPress `textstyles.css` and aren't part of this design system.
- The `lg` boundary is also the **desktop/mobile navbar split** (hamburger, mobile
  menu panel, desktop nav, arrow-flip rules). The vendor had it as an overlapping
  `min-width:1024` / `max-width:1024` pair; it is now an exact complementary
  `>= lg` / `< lg` split, so there is no ambiguous pixel.
- `components.css`/`sections.css` are deliberately UNLAYERED so they beat
  utilities (as the vendor designed). New reusable classes go there; new
  keyframes must NOT reuse vendor names (spin, rotate, fadeInDown, borderRotation,
  autoScrollY, moveBox, floatCube) — prefix `imc-` (so far: `imc-hero-scroll-hint`).
  `gototop` was DELETED on 2026-08-13: both its stops held a constant
  `rotate(-135deg)`, so it was never an animation — only a counter-rotation
  cancelling the scroll-top button's 45°+90°, and that rotation is gone too.
- `hover:` variants are compiled as plain `:hover` (`@custom-variant hover` in
  app.css) to match vendor behavior — keep it.
- If a Tailwind class is added in JS (not templates), the file must be in the
  `@source` allowlist in `app.css` (templates/ + main/contact/active/loader.js).
- Do NOT add `encore_entry_script_tags` to base.html.twig: the Encore JS bundle
  would enable Turbo Drive (see `assets/controllers.json`) and break the vendor
  GSAP/menu scripts. Page JS = the six static `<script>` tags.

## Fonts

Everything is self-hosted (`@font-face` in `fonts.css`, files in
`public/assets/fonts/`). Available: Libre Baskerville (current body/UI face via
all three vendor tokens), Lora, PT Serif, Baskerville Display PT, plus the
vendor's Urbanist / DM Sans / Instrument Serif.

- **Baskerville Display PT** (ParaType) is a PAID web licence bought
  2026-08-13. The purchased kit and `EULA 26080940.pdf` live in
  `assets/Baskerville-Display-PT-Display.web/` — a sibling of
  `public/`, so outside the docroot and NOT web-downloadable (verified: 404).
  Keep it there. Only the two derived files under `public/assets/fonts/`
  (`BaskervilleDisplayPT-Regular.woff2|.woff`) are served.
  * ParaType's own generated CSS in that kit is broken — it points at filenames
    that are not in the archive. Ours is hand-written; ignore theirs.
  * ONE cut only: 400 roman. Bold/italic would be synthesised.
- It was briefly served from an **Adobe Fonts** web project (kit `iuy2bil`);
  that was removed the same day when the self-host licence arrived. Adobe's
  licence covers CDN delivery only — you may not self-host their copy. If a
  `use.typekit.net` link ever reappears in `base.html.twig`, it is a regression.
- `font-display: swap` on every face. (Adobe's kit shipped `auto`, which blocks
  text for ~3s — one of the reasons to be rid of it.)
- The one remaining third-party font request is the vendor's **Material Design
  Icons** stylesheet from jsDelivr in `base.html.twig`. `mdi-` appears in ZERO
  templates, so it is a pure leftover — safe to delete.

## Component deep-dives (separate files — read before touching)

These were split out of this file on 2026-08-18: they are long, hard-won
post-mortems that only matter once you are already editing that component, so
they are NOT loaded every session. Reference them by path — do NOT convert
these to `@docs/…` imports, which would load them into context and undo the
split.

| File | Covers |
|---|---|
| `docs/navbar.md` | Navbar, mobile menu, the clipped bar+panel box, menu spacing, the `lg` split, mega-menu leftovers, `active.js`. **The single densest set of traps in this project.** |
| `docs/hero.md` | Home v1 hero — full-bleed fresco, `--header-height` negative margin, `svh`, type scale, entrance timeline. |
| `docs/scrolling.md` | `smoothScrollPageTo()` and the ScrollSmoother traps; the `#progress` scroll-to-top button. |

## Verifying style changes

The systemd watcher rebuilds on save — just refresh the browser. For a one-off
build: `sudo -u ame npm run dev`. There is no local dev server here; nginx
serves the real site, so check https://nc.istitutometacultura.org directly.

Quick token check (straight off the built file, no HTTP):

```bash
grep -- --color-primary public/build/app.css
```

Or over the wire (basic auth required, password in `/root/.riteflow-preview-credentials`):

```bash
curl -su metacultura:PASS https://nc.istitutometacultura.org/build/app.css | grep -- --color-primary
```

For bigger CSS refactors, compare against `style.legacy.css` (structural diff
script pattern: parse rules per selector, compare declaration sets).

**Comparing against the old server** while it is still up — the two must render
identically apart from the Symfony debug toolbar (it embeds a random profiler
token every request):

```bash
curl -su metacultura:PASS https://test.istitutometacultura.org/ -o old.html
curl -su metacultura:PASS https://nc.istitutometacultura.org/   -o new.html
perl -0pe 's/<!-- START of Symfony Web Debug Toolbar -->.*?<!-- END of Symfony Web Debug Toolbar -->//s' old.html > o.html
perl -0pe 's/<!-- START of Symfony Web Debug Toolbar -->.*?<!-- END of Symfony Web Debug Toolbar -->//s' new.html > n.html
diff o.html n.html && echo IDENTICAL
```

(Verified byte-identical at 142019 bytes on 2026-08-18, right after migration.)

## Pinegrow (editing page text visually)

The 24 migrated text pages under `templates/pages/<section>/<page>.html.twig` are
edited by the site owner in **Pinegrow**, configured there to open `.twig` as HTML.
He does NOT edit in place: the files are pulled over FTP and opened from his own
machine. Consequences, all of which the current setup depends on:

- **Line 1 of every partial is a one-line Twig comment carrying the preview
  markup** — a `<link>` to the built CSS, a Google Fonts `<link>` for Libre
  Baskerville, and a small inline `<style>`. Twig strips comments at compile
  time, so **none of it reaches the rendered page** (verified: the only
  `/build/app.css` in the output is `base.html.twig`'s own). Pinegrow's HTML
  parser honours it, so a partial opens fully styled with no per-file setup.
- **Every URL in that comment must be absolute AND fetchable without
  credentials.** Relative paths are useless (the file is elsewhere on his disk)
  and a 401 makes Pinegrow silently render unstyled.
- Fonts come from **Google**, not from our self-hosted `/assets/fonts/*.woff2`,
  because ours send no `Access-Control-Allow-Origin` and Chromium blocks
  cross-origin webfonts for a local `file://` page. `fonts.gstatic.com` sends
  `ACAO: *`. Libre Baskerville is the only face needed — it leads all three
  `--font-*` tokens and these partials contain zero `<h1>`–`<h6>`.
- `<article class="article-content">` lives **inside each partial**, not in
  `page.html.twig`, because the prose rules are nested under that class and
  Pinegrow would otherwise show unstyled text.
- **Keep these files free of comment prose and of literal `<tag>`s.** Pinegrow
  displays comment text as page content (the per-file provenance headers were
  removed on 2026-08-20 for exactly this reason — that mapping now lives ONLY in
  `wp-migration/coggle-map.md`), and it parses a `<tag>` written inside a `{# #}`
  comment as real markup. The preview `<style>` sets `body{font-size:0}` with
  `body>article{font-size:var(--text-base)}` so the leftover `{#`/`#}` braces
  stay invisible.

### The CSS URL is currently pointing at the OLD server — fix before decommission

The preview link is `https://test.istitutometacultura.org/build/app.css`, i.e.
the **old HestiaCP box**, chosen only because it is the one host that serves the
built CSS unauthenticated. Two problems:

1. That copy is **stale** (385015 bytes vs 385088 locally) and nothing updates
   it — the systemd watcher rebuilds `public/build/app.css` *here*, on nc. So
   Pinegrow shows styles as they were on the old machine, not current ones.
2. It **dies with that machine**, which must be retired once DNS moves.

The fix is to serve the built CSS from nc without basic auth, then repoint the 24
partials at `https://nc.istitutometacultura.org/build/app.css`. On nc everything
is 401 today, `/build/app.css` included (verified 2026-08-20), and `.htaccess`
does nothing there — it needs an nginx exemption in the CloudPanel vhost, as root:

```nginx
location ^~ /build/ {
    auth_basic off;
}
```

Only `/build/` — do NOT exempt `/assets/fonts/`; Google covers the fonts and a
blanket exemption would expose more than intended. After reloading nginx, check
`curl -so /dev/null -w '%{http_code}' https://nc.istitutometacultura.org/build/app.css`
returns 200, then rewrite line 1 of all 24 partials.

## Known TODOs (not yet done)

- Pinegrow preview CSS still loads from the old `test.` box (stale, and dies
  with that server). Needs the nginx `/build/` auth exemption on nc — see the
  Pinegrow section above.
- Contact form: recipient is still `your-email@gmail.com` in ContactController;
  `MAILER_DSN` in `.env` is a placeholder; `->from()` spoofs the visitor address
  (should be fixed sender + reply-to). Needs the real SMTP credentials.
- Branding: favicon SVGs in `public/assets/img/` are still Riteflow's. The
  **re-theme is IN PROGRESS**: the user edits `theme.css` token values directly.
  The palette is now warm terracotta/umber on lime-plaster white, drawn from the
  hero fresco. Consequence to remember: token names still read like the vendor's
  colours but no longer match their values (`--color-secondary` is a warm white,
  `--color-slateBlue`/`royalBlue`/`blue` are terracotta and umber, …). Never
  assume a token is dark/blue from its name — check `theme.css`, and don't wire
  a shadow to a palette token (shadows here are hardcoded black on purpose).
- **Vendor purple still in `sections.css`** (the indigo #4F46E5 family). Cleared
  so far: `.gradient-border` and `.verticle-gradient-bg` (now token gradients
  fading to transparent) and the scroll-progress ring. Still purple:
  `.demoGradient-text` and the `linear-gradient(0deg, #a78bfa, #4f46e5)` around
  line 154, plus two indigo glow shadows (`.demo-banner-slide:hover`,
  `.home-banner-dashboard`). The glows need a decision, not a substitution — a
  shadow should not be wired to a palette token.
- Page copy: the **home v1 hero is real Italian copy**; everything else is still
  English demo text and the controllers hold demo data arrays.
- The home page pulls ~5.5MB of vendor demo media (`about.mp4` 4.6MB with
  default `preload="auto"`, newsletter glow PNGs, nine testimonial portraits).
  It goes away with those sections; until then it makes the page burst ~30
  parallel requests, which a flaky client link may reset.
- `APP_ENV` is still `dev` (debug toolbar visible — fine behind basic auth; switch
  to prod + `APP_SECRET` before going public); Doctrine configured but unused.
  MariaDB 12.3.2 is installed and running here but no database has been created.
- The navbar "Accedi all'Accademia" buttons still point to `#` (target TBD).

### Migration follow-ups (opened 2026-08-18)

- **The site user was renamed `riteflow` → `ame` on 2026-08-18.** uid/gid are
  unchanged (1001/1002), so no file ownership moved. Six places had to agree and
  all six were updated: the Linux user/group + home (`usermod -m`), `site.user`
  in CloudPanel's SQLite DB, the PHP-FPM pool (`user`/`group`), the live nginx
  vhost (5 paths), `/etc/logrotate.d/ame`, and the systemd unit (now
  `ame-watch.service`). The DB `vhost_template` needed NO change — it is pure
  `{{root}}`/`{{nginx_access_log}}` placeholders that CloudPanel derives from
  `site.user`, so a re-render produces the new paths by itself. `var/cache` had
  to be wiped (244 files with the old absolute path baked in). CloudPanel has no
  rename command; this was all by hand. **`Riteflow` still legitimately names the
  vendor template** (and `/root/.riteflow-*-credentials`) — those are NOT stale.
- **SSH as the site user needs `/home/ame` to be `750`, not CloudPanel's `770`.**
  `StrictModes yes` makes sshd refuse public-key auth when the home directory is
  group-writable, and it fails as a plain `Permission denied (publickey)` — the
  reason only appears in `journalctl -u ssh` (`bad ownership or modes`). The
  `chmod 750` is already applied. Group `ame` has no other members and PHP-FPM
  runs as the owner, so nothing lost access.
- **The site user's SSH key lives in CloudPanel's DB, not just in the file.**
  `site.ssh_keys` (a column on `site`, NOT the empty `ssh_user` table) is the
  source of truth: **any** save of Site User settings in the CloudPanel UI fires
  `SITE_USER_SETTINGS_UPDATE` and re-renders `/home/ame/.ssh/authorized_keys`
  from that column. With the column NULL, that write is a single newline — it
  silently DELETES a hand-installed key. This already happened once, on
  2026-08-18 at 18:50:34: a key installed by hand worked (`Accepted publickey
  for ame`), then a password change in the UI truncated the file to 1 byte and
  every later login failed as a bare `Connection closed … [preauth]`. The event
  log is the fastest way to spot it — compare `select created_at, event_name
  from event order by id desc` against the file's mtime. **Write the key to both
  places** (the file for immediate effect, the column so it survives), or do it
  only through the UI. `authorized_keys` alone is not durable.
- **DNS still lives on the old server.** `ns1`/`ns2.istitutometacultura.org` both
  resolve to `75.119.137.28`, i.e. one machine is the only nameserver for every
  domain. Move DNS off it **before** decommissioning, and add a second
  nameserver on different hardware while you are at it.
- **SSH is key-only for every user, and there is NO root login (2026-08-18).**
  `PasswordAuthentication no` **and** `KbdInteractiveAuthentication no` — the
  second matters: with PAM enabled, `PasswordAuthentication no` alone still
  leaves a keyboard-interactive password prompt, so setting only the first is a
  half-measure. Plus `PermitRootLogin no`. Check effective values per user with
  `sshd -T -u ame` (it evaluates `Match` blocks) rather than reading the file,
  and prove it empirically — the server must offer publickey and nothing else:
  ```bash
  ssh -v -o PreferredAuthentications=password -o PubkeyAuthentication=no \
      -o BatchMode=yes root@127.0.0.1 2>&1 | grep 'can continue'
  ```
  Pre-change backup: `/etc/ssh/sshd_config.bak.2026-08-18-1913`.
- **Admin access is now `ssh ame@…` + `sudo`** (`ame` is in the `sudo` group,
  `(ALL : ALL) ALL`, password required). To put root SSH back — runnable from
  `ame`, no root needed:
  ```bash
  sudo sed -i 's/^PermitRootLogin no/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
  sudo sshd -t && sudo systemctl reload sshd
  ```
  `prohibit-password`, not `yes`: it restores key login without reopening the
  password path. **If `sudo` breaks too, the only way back is the Netcup VNC
  console** — a local TTY, so `PermitRootLogin` does not apply there and root's
  *password* is what gets you in. Keep that password known and stored OFF this
  machine; it is the last recovery path. (`sshd -t` before every reload, and
  `reload` never drops live sessions — a bad edit cannot strand you mid-command.)
- **Group changes need a NEW login.** After `usermod -aG sudo ame`, an
  already-open session keeps its old credentials and `sudo` fails as
  `command not allowed` — which reads like a sudoers problem and is not.
  Reconnect before concluding anything about sudo.
- **The old server's root key is still in `/root/.ssh/authorized_keys`**
  (`ame@riteflow-old-server`). Root SSH is off, so it can no longer be used to
  log in, but it is stale — delete that line.
- **Only the app was migrated.** `Documentation/` and `Figma/` were left behind
  deliberately. The other ~146 GB of sites on the old server (`istitutometacultura.org`
  57 GB, `old.` 40 GB, `scuoladinarrazione.` 18 GB, …) have NOT been touched.
- **CloudPanel UI** is on `https://159.195.111.80:8443` (ufw opens 8433–8443).
  Its own admin basic-auth (`clpctl cloudpanel:enable:basic-auth`) is a
  DIFFERENT thing from the site's basic auth configured above.
- `/root/.riteflow-*-credentials` still hold the CloudPanel-generated passwords.
  The **site-user** one is STALE once `passwd ame` has been run (CloudPanel
  stores `site.user_password` as NULL, so `/etc/shadow` is the only source of
  truth and nothing needs syncing). The preview basic-auth password in
  `.riteflow-preview-credentials` is still current.
