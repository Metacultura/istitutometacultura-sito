# Istituto Metacultura website (Riteflow template, Symfony + Tailwind v4)

Website for istitutometacultura.org, built on the purchased "Riteflow" template
(Shreethemes). **The app IS this directory.** On the original server it sat inside a
`riteflow/Riteflow_Symfony/` wrapper next to vendor extras (`Documentation/`,
`Figma/`); those were deliberately NOT migrated — they are never needed for builds.

> **Stato al 18/11/2026.** Lo sviluppatore è uscito senza consegne. Analisi
> completa, interventi di sicurezza del 15 e 18 novembre (con i backup e il
> modo di annullarli) e lavori aperti: **`docs/ANALISI-2026-11.md`**, §11.
> Le affermazioni di questo file risultate false sono corrette sul posto e
> marcate «corretto il 18/11/2026».

## This site (cloned from nc 2026-08-29, moved to the apex domain 2026-09-17)

**https://istitutometacultura.org** — server `imc` at `185.229.239.9`,
Debian 13 (trixie), kernel 6.12, 8 vCPU AMD EPYC 7742, 15 GB RAM, 224 GB disk.
Served by **nginx 1.30.4 → PHP-FPM 8.5** under **CloudPanel 6.0.8**
(upgraded from 8.4 on 2026-08-29 — see the upgrade record below).
Docroot is `public/` of this directory
(`/home/ame/htdocs/istitutometacultura.org/public`). Forced HTTPS,
HTTP/2 (QUIC listeners present, `http3 off`).

**TLS is a real Let's Encrypt certificate** (issuer `C=US, O=Let's Encrypt,
CN=YR1`), reissued for the apex domain on 2026-09-17 and valid to 2026-12-16.
It covers `istitutometacultura.org` **and** `www.istitutometacultura.org`
(a SAN — `www` is served by the same vhost and 301s to the naked domain). It was issued with **CloudPanel's own ACME client, not
certbot**:

```bash
clpctl lets-encrypt:install:certificate --domainName=istitutometacultura.org \
  --subjectAlternativeName=www.istitutometacultura.org
```

**Do not install certbot here.** CloudPanel renders the vhost from a template in
its database and re-renders on any change, so certbot's `--nginx` installer
would have its edits silently discarded (the same trap described in the nginx
section). `clpctl` writes the cert to the paths the vhost already references and
records it in the `certificate` table.

**Renewal is automatic**: `/etc/cron.d/clp` runs
`clpctl lets-encrypt:renew:certificates` daily at 05:15 as the `clp` user.
It depends on `location ~ /.well-known { auth_basic off; }` staying in the
vhost — which is why that block lives in the DB template and not just the file.
Renewal will fail silently with a 401 if it is ever removed.

**Nothing serves this site but nginx.** `apache2-bin` and `apache2-utils` are
installed (CloudPanel uses `htpasswd` from the latter) but there is no `apache2`
service running — it is `inactive`, and nginx owns :80 and :443. So **editing
`public/.htaccess` does nothing here**, exactly as on nc.

**The site is public: no password.** Until 2026-09-17 the whole thing sat
behind basic auth (user `metacultura`); that was lifted at launch, in the vhost
file *and* in the DB template, and the htpasswd file was moved to
`/home/ame/backups/cambio-dominio-20260917/`. Two passwords survive on purpose
and must not be lifted with it:

- **`/mappa/`** — the map editor, `auth_basic` in its own `location ^~` block,
  hash in `/etc/nginx/basic-auth/mappa-editor.htpasswd`.
- **`/gestione-news`** — the news panel, checked by the app itself
  (`NEWS_ADMIN_PASSWORD` in `.env.local`), not by nginx.

Files are owned by **`ame`**, which is also the login user — so just log in and
run project commands directly. Never run them as root, or you will leave
root-owned files that PHP-FPM cannot write.

**One account does both jobs**, as on nc: `ame` (uid 1002, gid 1003) is the SSH
login, is in the `sudo` group, AND is the CloudPanel site user that owns the app
and runs the PHP-FPM pool. So project commands need no `sudo -u` at all — just
`cd` in and run them:

```bash
cd ~/htdocs/istitutometacultura.org && php bin/console …
```

**This was not always so.** Until 2026-08-29 there were two accounts: a desktop
`ame` (uid 1000) and a separate site user `ame-ssh` (uid 1002). The desktop was
removed, `ame` deleted, and `ame-ssh` renamed to `ame` — which is why the uid is
1002 and the gid 1003 rather than the 1000/1000 you would expect of a first user.
Do not "fix" that mismatch; the numbers are what every file on disk is owned by.

**The consequence to keep in mind:** PHP-FPM now runs as an account that is in
the `sudo` group. Sudo is password-gated, so a web compromise still hits a
password wall — but **never restore a `NOPASSWD` rule for `ame` on this box**.
Sudoers matches by name, and this name is now the web-server user; a
`NOPASSWD: ALL` line for it turns any code-execution bug in the site into
instant root.

**This is a clone; nc is still the original**: `nc.istitutometacultura.org`
(`159.195.111.80`, Netcup, CloudPanel). Verified byte-identical at clone time.
Nothing syncs between them — changes made here do NOT propagate, in either
direction.

**The ORIGINAL server also still runs**: `test.istitutometacultura.org`
(`75.119.137.28`, HestiaCP + Apache + `.htaccess`). *(Corretto il 18/11/2026:
il dominio principale `istitutometacultura.org` NON risolve più lì. Dal 17/9
A e AAAA puntano a questo server, 185.229.239.9 e 2a00:82e0:0:16c::2; su
Contabo restano `test.` e il vecchio WordPress
`scuoladinarrazione.istitutometacultura.org`.)*

**DNS has already been moved off it** — verified 2026-08-29. The domain is now
delegated to **deSEC** (`ns1.desec.io` / `ns2.desec.org`, SOA `get.desec.io`),
and the old `ns1`/`ns2.istitutometacultura.org` hostnames no longer resolve at
all. **nc's copy of this file still carries the old warning** that both
nameservers point at `75.119.137.28` and that DNS must be moved before that
machine is retired — **that warning is now stale, on nc as well as here.** What
still depends on the old box is the *website* at `test.` and at
`scuoladinarrazione.` (corretto il 18/11/2026: non più l'apex), not DNS:
retiring it would take those pages down, but would not darken the domain.

A **systemd unit** rebuilds CSS/JS on save. Since 2026-09-17 it is **installed
but disabled**: it builds in *dev* mode, so leaving it on would overwrite the
production bundle at the first save in `assets/`. Turn it on only while working
on CSS, then turn it off and rebuild:

```bash
sudo systemctl start imc-watch   # while working on CSS/JS
systemctl status imc-watch       # is the watcher alive?
tail -f /home/ame/logs/imc-watch.log
sudo systemctl stop imc-watch    # when done…
npm run build                    # …and put the production bundle back
```

Editing loop: save file → ~1 s → refresh browser. (Builds take ~1 s here versus
~6 s on the old box.)
**A CSS syntax error can still wedge the watcher** (seen 2026-08-16 on the old
server, an unterminated comment in `components.css`): every later rebuild
replays the SAME stale error — old line number and old text, so it looks like
your fix didn't take — and emits a bundle with no `app.css` at all, deleting the
built file. Fixing the source is not enough. Confirm the source is really valid
with a one-off `npm run dev`, then
`systemctl restart imc-watch`. Unlike the old cron watcher, systemd owns
the process, so **never hand-kill webpack** — restart the unit. That also makes
duplicate watchers impossible; the old server accumulated two of them (one
wedged since Aug 16) precisely because the restart was done by hand.

## Dominio e messa in produzione (17 set 2026)

Il sito è passato da `se.istitutometacultura.org` al dominio principale
`istitutometacultura.org` ed è stato aperto al pubblico. Cos'è cambiato, e dove:

| Cosa | Prima | Ora |
|---|---|---|
| Dominio | `se.istitutometacultura.org` | `istitutometacultura.org` (+ `www.` che fa 301 al dominio nudo) |
| Cartella | `~/htdocs/se.istitutometacultura.org` | `~/htdocs/istitutometacultura.org` |
| vhost nginx | `sites-enabled/se.istitutometacultura.org.conf` | `sites-enabled/istitutometacultura.org.conf` |
| Pool PHP-FPM | `pool.d/se.istitutometacultura.org.conf` | `pool.d/istitutometacultura.org.conf` (sempre `127.0.0.1:19001`) |
| Certificato TLS | solo `se.`, fino al 27 nov 2026 | `istitutometacultura.org` + SAN `www.`, fino al 16 dic 2026 |
| Password d'anteprima | `auth_basic` su tutto il sito | tolta (restano `/mappa/` e `/gestione-news`) |
| `APP_ENV` | `dev`, debug acceso | `prod`, `APP_DEBUG=0`, `APP_SECRET` vero (in `.env.local`) |
| Dipendenze | complete | `composer install --no-dev --optimize-autoloader` |
| Asset | build dev del watcher | `npm run build`, file con hash nel nome |
| Watcher | `imc-watch` attivo e abilitato | installato ma **disabilitato** |

L'utente di sistema **non è cambiato**: resta `ame`, con la stessa home e lo
stesso pool. In CloudPanel è sempre il sito `id = 1`.

**`se.istitutometacultura.org` non risponde più.** Il DNS punta ancora qui, ma
nessun `server_name` lo raccoglie, quindi cade sul `default_server`, che chiude
la connessione (`ssl_reject_handshake`, e 444 in chiaro). È stata una scelta
esplicita: niente redirect dal vecchio nome.

**Il backup di tutto ciò che è stato toccato** sta in
`/home/ame/backups/cambio-dominio-20260917/`: il DB di CloudPanel, il vhost
vecchio (file e template), l'unit `se-watch`, il pool PHP-FPM, `.env`,
`.env.local`, l'htpasswd d'anteprima e il CLAUDE.md di prima.

**Cosa NON è stato fatto, e va deciso:** i 71 link della mappa del sito
(`public/sitemap/sitemap.json`) puntano agli slug del vecchio sito WordPress
(`/la-nostra-missione/`, `/pubblicazioni/…`, `/spettacoli/…`) e oggi che il
dominio è questo rispondono **tutti 404**. Una parte ha un corrispettivo fra le
30 pagine vere (`/chi-siamo/la-missione`, `/la-ricerca/le-aree-di-interesse`…),
la maggioranza no, perché quelle pagine non sono mai state migrate. Si correggono
dall'editor `/mappa/`.

## CSS che blocca il rendering (17 set 2026)

Lighthouse segnalava **tre** fogli di stile bloccanti in testa a ogni pagina.
Ora ne resta **uno**, `build/app.<hash>.css`, che è il nostro e deve stare lì.

Cosa è stato tolto, e perché si poteva:

- **`cdn.jsdelivr.net/npm/@mdi/font` (55,6 KiB, ~2,1 s)** — le icone Material
  Design **non erano usate da nessuna parte**: zero occorrenze di `mdi-` in
  `templates/`, `src/`, `assets/` e `public/assets/js/`. Era il `<link>`
  ereditato dal template Riteflow. Tolto del tutto: via una richiesta bloccante,
  un DNS e un handshake TLS verso terzi, e anche il fastidio di mandare l'IP dei
  visitatori a un CDN esterno. Se un giorno servono icone, si self-ostano come i
  font (vedi la sezione Fonts), non si rimette il CDN.
- **`assets/css/plugin.css` (Swiper 4.5.0)** — serve solo dove c'è uno slider, e
  l'unica pagina con uno slider è `/index-2`. Non sta più nel layout: ora
  `base.html.twig` espone un blocco vuoto

  ```twig
  {% block vendor_stylesheets %}{% endblock %}
  ```

  e `index-2.html.twig` lo riempie col `<link>` a `plugin.css`. **Ogni CSS di
  libreria che blocca il rendering va in quel blocco, nella pagina che lo usa**,
  mai nel layout.

Quel che resta è già ottimizzato dal lato trasporto: nginx serve `app.css` in
**brotli** (17 KB contro 117 KB grezzi) con `expires max`.

## Il sito è in prod MA resta modificabile dall'esterno (18 set 2026)

**`twig.auto_reload: true` in `config/packages/twig.yaml`**, e non va tolto.
Il default è `%kernel.debug%`, cioè `false` in produzione: Twig compila ogni
template una volta sola e poi non riguarda più il sorgente. Ma **i contenuti
delle pagine di questo sito SONO template Twig** (`templates/pages/**`), e li
riscrive un editor esterno direttamente sul server: senza `auto_reload` una
pagina modificata continua a uscire com'era finché qualcuno non lancia
`cache:clear` da riga di comando. È successo il 18 settembre 2026 — tre pagine
riscritte alle 12:43-13:05, invisibili perché la cache era delle 15:06 del
giorno prima.

Costa una `stat()` per template per richiesta e **non riaccende il debug**:
`APP_ENV` resta `prod`, il profiler resta fuori dal container, gli errori
restano muti verso il visitatore. È solo Twig che torna a guardare la data dei
file.

**Il PHP non ha bisogno di niente**: `opcache.validate_timestamps=1` con
`revalidate_freq=2`, quindi una modifica a `PageController::PAGES` (registrare
un nuovo slug) è viva entro due secondi. Le rotte non c'entrano: `/{slug}` è una
catch-all, non cambia mai.

**Come si verifica che il giro funzioni**, senza fidarsi:

```bash
F=templates/pages/chi-siamo/la-missione.html.twig
md5sum "$F"                                   # segnati il valore
printf '\n<!--PROVA-->\n' >> "$F"; sleep 3
curl -s https://istitutometacultura.org/chi-siamo/la-missione | grep -c PROVA   # deve dare 1
# poi togli le due righe e ricontrolla: deve tornare 0, e md5sum deve coincidere
```

### L'editor salva in place, e va bene così (decisione del 18 set 2026)

HyperEdit carica via SFTP **sovrascrivendo il file sul posto**: misurato in
diretta campionando `templates/pages/` ogni 20 ms mentre il committente salvava
una pagina —

```
14:31:23.505  dimensione  la-ricerca/metodologia-e-tecnologia.html.twig
              inode 5008936 -> 5008936   73053 -> 73054 byte
```

**L'inode non cambia**, quindi non c'è nessun `rename`: il file viene troncato e
riscritto. (Non fidarsi degli inode *nuovi* che hanno le tre pagine
`accademia/*`: passano da un percorso diverso dell'app, ma nemmeno quello è un
rename.) Ne segue una finestra in cui sul disco c'è mezzo template, e una
richiesta che capitasse lì dentro compilerebbe un file troncato → errore Twig →
pagina di errore generica, fino alla richiesta successiva che ricompila il file
ormai intero.

**Il committente ha scelto di conviverci**, ed è una scelta informata: la
riscrittura di 73 KB si è chiusa dentro un singolo intervallo di 20 ms (nessuna
dimensione intermedia campionata), nei log non risulta nessun 5xx, e il rimedio
per chi ci incappasse è ricaricare. **Non "sistemare" questa cosa di iniziativa.**

Se un giorno dà fastidio davvero — file molto più grandi, o una linea lenta, che
allargano la finestra — ci sono due strade, in ordine di pulizia:

1. **In HyperEdit**: caricare su `<nome>.tmp` nella stessa cartella e poi
   rinominare. Attenzione: la `rename` di SFTP v3 **fallisce se la destinazione
   esiste**, e qui esiste sempre; serve l'estensione `posix-rename@openssh.com`,
   che OpenSSH supporta e che sovrascrive atomicamente.
2. **Lato server**: far scrivere l'app in una cartella di transito e mettere
   un'unità systemd che a ogni file chiuso lancia `php bin/console lint:twig` e
   sposta atomicamente **solo se il template è valido** — protegge anche dal
   salvataggio con la sintassi rotta, che oggi manda la pagina in errore.

### Catena critica: font e JS di pagina

- **Il font della prima schermata si precarica.** `base.html.twig` ha un
  `<link rel="preload" as="font" crossorigin>` per
  `LibreBaskerville-Regular.woff2`: senza, il browser lo scopre solo dopo aver
  interpretato `app.css`, e la catena guadagna un livello. **`crossorigin` è
  obbligatorio** anche per un font sul nostro dominio: senza, il file viene
  scaricato due volte. Le altre facce non si precaricano di proposito — il
  corsivo e Baskerville Display PT (75 KB, il titolo del banner) non servono
  alla prima schermata e ruberebbero banda all'immagine.
- **`contact.js` non sta più nel layout**: il form esiste solo in
  `contact.html.twig`, che lo carica col blocco `page_scripts`. Ogni JS che
  serve a una pagina sola va lì, come `plugin.css` va in `vendor_stylesheets`.

### `plugin.js` spezzato in tre (17 set 2026)

Era un unico file da **240 KB** con dentro cinque librerie, caricato da ogni
pagina. Ora sono tre, e **`plugin.js` non esiste più** (l'originale intero è in
`/home/ame/backups/cambio-dominio-20260917/plugin.js.originale`):

| File | Contenuto | Chi lo carica |
|---|---|---|
| `plugin-core.js` (83 KB) | DrawSVGPlugin, MorphSVGPlugin, ScrollSmoother, ScrollTrigger, SplitText | il layout, ogni pagina |
| `plugin-swiper.js` (127 KB) | Swiper 4.5.0 | solo `index-2.html.twig` |
| `plugin-lightbox.js` (30 KB) | fsLightbox | `about`, `integration-details`, `use-case-details`, `index-2` |

Il taglio: **nel file originale le librerie erano espressioni separate da
virgole**, non statement indipendenti — `!function(){}(…),function(){}(…),…`.
Staccate così com'erano non sarebbero state JS valido: ogni blocco è avvolto in
parentesi, `;(…);`. Se un giorno va rifatto, i confini sono le virgole di primo
livello agli offset 4304, 34090, 49922, 62572, 105633 e 112845.

**Due `new Swiper(...)` erano fuori da ogni guardia** in `main.js`, e con Swiper
non più nel layout avrebbero lanciato un `ReferenceError` su ogni pagina,
fermando `main.js` a metà — footer e mappa compresi. Ora sono protetti:
l'istanza del `.testimonial-slider` e l'intera `initLogoSlider()`, che viene
chiamata su `.logo-auto-slider` anche se **nessun template ha quell'elemento**.
`typeof Swiper !== 'undefined'` è il controllo giusto, non la sola presenza
dell'elemento.

**I blocchi Twig, e l'ordine che conta:** `vendor_scripts` sta **prima** di
`loader.js` e `main.js`, perché main.js istanzia Swiper mentre viene
interpretato; `page_scripts` sta in fondo, per il JS che gira da sé
(`contact.js`). Sbagliare blocco significa `undefined` al momento giusto.

### Come si collauda (e come è stato collaudato)

`loader.js` mette la classe `anims-ready` su `<html>` **solo se tutta la catena
JS ha funzionato**, ed è quella classe a togliere la maschera anti-flash: se
manca, la pagina resta bianca. Quindi basta questo per sapere se il JS è sano:

```bash
chromium --headless --disable-gpu --no-sandbox --virtual-time-budget=6000 \
  --enable-logging=stderr --dump-dom https://istitutometacultura.org/ \
  2>err.log | head -3 | grep anims-ready          # deve trovarla
grep -iE "Uncaught|ReferenceError|TypeError" err.log   # deve essere vuoto
```

È così che è saltata fuori la seconda istanza di Swiper: la prima tornata di
prove dava `anims-ready` presente **ma un errore in console**. Il solo controllo
della classe non basta — `loader.js` ha un `try/finally` che la mette comunque.

### `defer` su tutto (17 set 2026)

**Ogni `<script>` del sito ha `defer`**: i cinque del layout, le librerie di
pagina (`plugin-swiper`, `plugin-lightbox`), `contact.js`, e i due della mappa
che ce l'avevano già. Si scaricano in parallelo senza fermare il parser ed
eseguono in **ordine di documento** quando la pagina è stata interpretata,
comunque prima di `DOMContentLoaded`.

**L'ordine si è rovesciato, ed è corretto così.** `siteMap.html.twig` sta nel
contenuto, quindi `embed.js` e `sitemap.js` ora girano *prima* di GSAP e di
`main.js`, mentre prima giravano dopo. Regge perché:

- `sitemap.js` al caricamento fa solo query DOM e legge `--breakpoint-lg` da
  `getComputedStyle`; tocca `window.ScrollSmoother` **solo dentro `lockScroll()`**,
  cioè all'apertura del modale, e con il `window.` davanti.
- il vincolo vero è l'opposto di quello che sembra: `sitemap.js` deve stampare
  `data-sitemap-hero-entrance` **prima** che `initAnimations()` lo cerchi — e
  quella gira su `DOMContentLoaded`, cioè dopo tutti i `defer`. Anticiparlo lo
  rende più sicuro, non meno. Il commento dentro `sitemap.js` lo dice già.
- `loader.js` registra i plugin GSAP al primo rigo: `plugin-core.js` lo precede
  nel documento, quindi è già eseguito. Vale lo stesso per `vendor_scripts`
  rispetto a `main.js`, che istanzia Swiper.

**Come è stato verificato** — oltre al collaudo di 12 pagine descritto sopra,
tre controlli mirati sul punto dove l'ordine conta, il pulsante della mappa, con
il DOM confrontato prima/dopo:

| Caso | Atteso | Esito |
|---|---|---|
| home, >= lg (hero) | `data-sitemap-hero-entrance` + stili inline del timeline | identico al prima, byte per byte |
| pagina di testo, >= lg | classe `is-ready` subito | ✔ |
| home, viewport 480px | nessuno stile inline, si aggancia allo scroll | ✔ |

E, a riprova che i due estremi della catena girano ancora: `active.js` evidenzia
la voce di menu corrente (`class="sub-menu-item active"`), Swiper inizializza lo
slider di `/index-2` (`swiper-container-initialized`, `swiper-slide-active`,
wrapper con `transform`).

## Commands (run inside this directory)

```bash
# PHP — 8.5 IS the system default here. No version suffix, no explicit path.
# CLI and FPM are deliberately the SAME version: a cache built by one and read
# by the other is a real footgun. If you move one, move both.
php -v                       # 8.5.x
php bin/console <command>    # runs in prod: APP_ENV is set in .env.local

# composer 2.10.3 is system-wide. Since 2026-09-17 the tree is installed
# WITHOUT dev dependencies (no phpunit, no profiler, no maker-bundle) and with
# an optimized autoloader — that is what "production install" means here:
composer install --no-dev --optimize-autoloader
# To get the dev tools back for a while: plain `composer install`. Whichever you
# run last is what is on disk, so re-run the --no-dev line before leaving.

# Node 22 is installed system-wide (NodeSource). No nvm, no `nvm use`.
npm run dev                  # one-off dev build → public/build/ (NOT minified)
npm run build                # production build (minified + versioned) ← the live one
# `npm run watch` is the imc-watch unit's job; start the unit instead of running
# it by hand, and remember it builds in dev mode (see above).

# After anything that changes config/, src/ or templates/:
php bin/console cache:clear  # prod cache; the app will NOT pick it up otherwise
```

**Differences from the old server — every one of these rules is now obsolete:**

| Old server | Here |
|---|---|
| `/usr/bin/php8.4` explicitly (CLI default was 8.3) | plain `php` (8.5.9 is the default since 2026-08-29; corretto il 18/11/2026) |
| repo-local `composer.phar` | system-wide `composer` |
| `nvm use 22` before Node work | Node 22 system-wide |
| `@reboot` cron watcher + `start-watch.sh` | `systemctl … imc-watch` |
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
`/etc/nginx/sites-enabled/istitutometacultura.org.conf` is *rendered* from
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
curl -o /dev/null -w '%{http_code}\n' https://istitutometacultura.org/                 # 200, no auth
curl -o /dev/null -w '%{http_code}\n' https://istitutometacultura.org/.well-known/x     # 404, NOT 401
curl -o /dev/null -w '%{http_code}\n' https://istitutometacultura.org/mappa/            # 401, editor still closed
```

Going public (done 2026-09-17) meant removing the two site-wide `auth_basic`
lines from the 443 block *and* from the DB template — not the `/mappa/` block,
which keeps its own.

**HTTP/3 è SPENTO dal 30 set 2026** (corretto il 18/11/2026). Tutti i vhost
hanno `http3 off`, perché i filtri anti-DDoS del provider bloccano l'UDP. Il
18/11 il sito non manda alcun header `alt-svc`, e i record DNS HTTPS di apex,
`old` e `scuola` annunciano solo `alpn="h2"`. **I due paragrafi che seguono
raccontano il 17 settembre, quando era stato acceso, e non descrivono più lo
stato attuale.** Non riaccenderlo senza aver prima risolto il blocco dell'UDP
con il provider.

~~HTTP/3 è acceso~~ (17 set 2026). Prima il vhost apriva i listener QUIC
(`listen 443 quic`) ma teneva `http3 off`, mentre ogni risposta usciva con
`alt-svc: h3=":443"; ma=86400` — cioè prometteva ai browser un protocollo che
poi rifiutava (`curl --http3-only` → *QUIC connection has been shut down*).
Ora `http3 on;` e la promessa è vera: `curl --http3-only` risponde 200 in HTTP/3.
L'annuncio `alt-svc` arriva da `/etc/nginx/global_settings` riga 8, file di
CloudPanel condiviso da TUTTI i siti: per questo lo stesso `http3 on` è stato
messo anche sugli altri quattro (`old.`, `scuola.`, `amcirese.it`,
`robertorossellini.it` — gli ultimi due hanno DUE blocchi 443 a testa, uno per
il `www`). Verificati tutti e otto i nomi in HTTP/3, redirect `www` compresi.
**`http3 off` è il default del template di CloudPanel**: ogni sito nuovo nasce
di nuovo incoerente e va corretto a mano, nel file e nella colonna
`site.vhost_template`.

**Il DNS annuncia l'HTTP/3** (17 set 2026). `alt-svc` è un header di risposta:
per leggerlo il browser deve aver già aperto una connessione TCP, quindi la
prima visita sarebbe sempre in HTTP/2. Nella zona deSEC ci sono tre record
**HTTPS (RFC 9460)** — apex, `old`, `scuola` — con
`1 . alpn="h3,h2"`, TTL 3600: i browser li interrogano insieme ad A e AAAA e
vanno in QUIC già al primo contatto. **`www` non ne ha uno e non deve averlo**
(è un CNAME sull'apex: i resolver seguono l'alias); `cp` e `im360` nemmeno,
perché le loro configurazioni nginx non hanno i listener QUIC. Niente
`ipv4hint`/`ipv6hint`: sarebbero una seconda copia degli indirizzi da riallineare
a ogni trasloco. Verifica: `dig +short istitutometacultura.org HTTPS`.

**HTTP/2 resta acceso, e non va spento.** Non è un'alternativa a HTTP/3, è la
sua rete di sicurezza: un browser scopre l'HTTP/3 solo *leggendo* `alt-svc`, che
può leggere solo su una connessione TCP già stabilita. La primissima visita è
quindi sempre in HTTP/2, e lo restano tutte le reti che bloccano l'UDP sulla
443. Spegnerlo non libererebbe risorse — i protocolli si negoziano per
connessione via ALPN sugli stessi listener — farebbe solo cadere quei casi su
HTTP/1.1, senza multiplexing.

**Varnish**: the site row has `varnish_cache = 1`, but the rendered vhost
proxies straight to `127.0.0.1:8080`, so Varnish (`:6081`) is **not** in the
request path. It stayed out while the app ran in `dev`; now that the app is in
`prod` it *could* be put in front, but nothing has been tested through it —
above all the news panel's writes and `/mappa/`. Do not switch it on casually.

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
| **nginx vhost / basic auth / TLS** | `/etc/nginx/sites-enabled/istitutometacultura.org.conf` AND `site.vhost_template` in `/home/clp/htdocs/app/data/db.sq3` — change both (see nginx section) |
| **CSS/JS watcher** | systemd unit `imc-watch` (`/etc/systemd/system/imc-watch.service`), **disabled by default** — see Commands; log `/home/ame/logs/imc-watch.log` |
| PHP-FPM pool settings (memory_limit, timeouts) | `PHP_VALUE` block in the vhost's 8080 server block |
| Routes + page data (hardcoded PHP arrays) | `src/Controller/HomeController.php`, `BlogController.php`, `ContactController.php` |
| **Migrated WP text pages** (slug↔title map, article chrome, content) | `src/Controller/PageController.php` (catch-all `/{slug}`, priority -1) + `templates/page.html.twig` + `templates/pages/<slug>.html.twig` — see `wp-migration/coggle-map.md` for the menu↔page mapping |
| Base layout, `<head>`, per-page title/meta | `templates/Base/base.html.twig` (blocks: `title`, `meta_description`, `vendor_stylesheets`, `stylesheets`, `content`) |
| **CSS di libreria di una singola pagina** | blocco `vendor_stylesheets` nella pagina che lo usa — **mai** nel layout, vedi "CSS che blocca il rendering" |
| Navbar / footer | `templates/Base/navbar.html.twig` (+`navbar2` for index-2), `footer.html.twig` |
| **Desktop/mobile navbar split** | `--breakpoint-navbar` in `theme.css` (1200px) — NOT `lg` any more (2026-09-05). Drives the 12 navbar media queries in `components.css` and the `navbar:` utilities in both navbar templates. `main.js` derives it from the hamburger's computed `display`, so it needs no change — **read `docs/navbar.md` first** |
| **News: contenuto** | `data/news/<id>.json` (uno per notizia, nessun database) + copertine in `public/uploads/news/`. Si scrivono dal pannello `/gestione-news` — **vedi la sezione "Modulo News"** |
| **News: codice** | `src/News/NewsStore.php` (archivio su file), `src/News/CoverImage.php` (upload → due AVIF), `src/Controller/NewsController.php` (pubblico), `src/Controller/NewsAdminController.php` (pannello) |
| **Home** | `templates/index.html.twig` — dal 5 set 2026 contiene SOLO apertura + News + footer. Le otto sezioni Riteflow che stavano in mezzo sono state tolte (vedi "Home svuotata" più sotto) |
| **Titoli in Baskerville Display PT** | classe `.display-heading` in `sections.css` (faccia + `font-weight: 400`). Il default di ogni titolo del sito è Libre Baskerville, via `--font-urbanist` in `base.css` — **vedi "Titoli: quale faccia"** |
| **Banner (fregio) in cima alle pagine** | `templates/Base/banner.html.twig` + `.page-banner` in `sections.css` (altezza in `--banner-height`, 240px); immagine `public/assets/img/banner.avif`. Incluso da `page.html.twig` e dai due template News, NON dalla home. Sale sotto la barra come l'apertura — **leggi la sezione "Banner a fregio"** |
| **Footer** | `templates/Base/footer.html.twig` — ricalcato su quello di istitutometacultura.org (5 set 2026). Incluso da ~22 template: cambiarlo cambia tutto il sito |
| **News: aspetto** | home `templates/Base/Home/index/news.html.twig` (incluso da `index.html.twig` subito dopo l'hero); archivio e pagina `templates/news/{index,show}.html.twig`; pannello `templates/news/admin*.html.twig` (foglio di stile proprio, fuori dal design system) |
| Page templates / section partials | `templates/*.html.twig` compose `{% include %}`s from `templates/Base/**` |
| Slider/scroll/menu JS behavior | `public/assets/js/main.js` (GSAP + Swiper + Lenis; vendor-written) |
| Contact form | `templates/contact.html.twig` + `src/Controller/ContactController.php` + `public/assets/js/contact.js` |
| **Home v1 hero** (full-viewport, fresco, copy, arrow) | `templates/index.html.twig` (`[data-hero-section]`) + `sections.css` (`.hero-*`) + `main.js` §3.1 — **read `docs/hero.md` first** |
| Programmatic page scrolls (both arrow buttons) | `main.js` `smoothScrollPageTo()` — see `docs/scrolling.md` |
| **Site-map modal** (bottom-left button, full-screen map) | `templates/Base/Home/index/siteMap.html.twig` + `.sitemap-*` in `components.css` + `public/assets/js/sitemap.js`, which picks the entrance (below `lg`: first scroll; desktop home: a tween at the end of the hero timeline, `main.js` §3.1; else immediate). The map itself is the prebuilt `public/sitemap/{sitemap.json,embed.js,style.css}` — generated, never hand-edit |
| **Video lightbox + play button on a content image** | `templates/Base/Home/index/popup.html.twig` (the `#videoModal`, included by index, index-2 and `page.html.twig`) + `main.js` § light box popup + `.imc-video-thumb*` in `sections.css`. Opt in per image with `data-video-popup="/assets/img/home/about.mp4"` on the `<img>` — main.js wraps it and injects the button, so the partials stay plain text + images |
| **Zoomable image lightbox** (click a diagram to read it at full size) | `main.js` § zoomable image lightbox script + `.imc-zoom-*` in `components.css`. Opt in per picture with `data-zoom-popup` on the `<a>` that wraps the `<img>`; the `href` is the file the viewer loads, so it can be a bigger master than the one in the column. Opens fit-to-screen, click (or wheel/pinch/`+`/`-`) zooms to native pixels, drag or arrows pan, backdrop/`✕`/`Esc` closes. **Not fslightbox** — `plugin.js` does bundle it, but the free build cannot zoom, and these diagrams are ~4× the 1080px column |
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
- Breakpoints are px on purpose (`sm 640 / md 769 / lg 1100 / xl 1280 / 2xl 1536`,
  plus `navbar 1200`) — md is deliberately 1px off the Tailwind default (768);
  don't "fix". `lg` is **1100px, settled 2026-08-16** and treated as final
  (vendor 1025 → 1200 on 2026-08-04 → 1025 → 1100, all at the user's request).
  Because every `lg` query reads `theme()` (below), moving it is one token edit.
- **`lg` is NO LONGER the desktop/mobile navbar split** (changed 2026-09-05).
  That job moved to its own token, `--breakpoint-navbar: 1200px`, when the menu
  gained a fifth item ("L'Accademia") and swallowed the "Accedi ai Servizi"
  button: the row then needed ~1190px and at 1100 the logo was silently
  shrinking from 280 to 191px to absorb the overflow. The two constraints had
  simply come apart — `lg` is a taste decision about content, the bar is a fit
  measurement — so they now have a token each. `lg` is free to move again;
  `--breakpoint-navbar` is not, it is whatever logo + menu + CTA measure.
  The measuring recipe and the numbers are in `docs/navbar.md`.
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
- The **desktop/mobile navbar split** (hamburger, mobile menu panel, desktop nav,
  arrow-flip rules) is `--breakpoint-navbar`, not `lg`. The vendor had it as an
  overlapping `min-width:1024` / `max-width:1024` pair; it is still an exact
  complementary `>= navbar` / `< navbar` split, so there is no ambiguous pixel
  (verified 2026-09-05: at 1199 `.main-menu` is `absolute` and the hamburger
  `flex`; at 1200 they are `static` and `none`).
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

- **Baskerville Display PT** — dal 7 set 2026 NON è più solo la faccia
  dell'hero: la usa anche il titolo della banda su ogni pagina di testo e ogni
  pagina News, quindi il tetto di pageview della licenza va rivisto con urgenza
  maggiore di prima (vedi "Banner a fregio").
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
- ~~The one remaining third-party font request is the vendor's MDI stylesheet
  from jsDelivr~~ — corretto il 18/11/2026: è stato tolto il 17/9 (vedi «CSS
  che blocca il rendering»). In `base.html.twig` non c'è più nessuna richiesta a
  jsDelivr né a Typekit: oggi il sito non carica font da terzi.

## Titoli: quale faccia, e perché non quella che sembra (7 set 2026)

**Il default di TUTTI i titoli del sito è Libre Baskerville**, e la catena per
cui succede è controintuitiva: `base.css` assegna agli `h1`-`h6`
`font-family: var(--font-urbanist)`, e quel token — nome del fornitore, valore
nostro — vale `"Libre Baskerville", "Urbanist", sans-serif`. Quindi un `<h2>`
qualsiasi NON è nella faccia da display, anche su una pagina dove tutto il resto
lo è. È esattamente la domanda che ha fatto il committente il 7 set 2026
guardando la scritta "News" in home.

Baskerville Display PT si applica in **due soli punti**, entrambi stretti di
proposito:

1. `[data-hero-section] :is(h1, h2)` — i due titoli dell'apertura in home;
2. **`.display-heading`** — la classe da mettere su qualunque titolo lo debba
   usare. La portano `.page-banner-title` (le bande di pagina e News) e l'`h2`
   "News" della home.

**Perché una classe e non gli `h1`-`h6` globali**, e perché la classe contiene
`font-weight: 400`: la famiglia pubblica **una sola incisione, 400 roman**.
Qualunque cosa le chieda del grassetto la fa sintetizzare dal browser, che la
sporca — e i titoli delle pagine demo portano `font-semibold`, quindi una regola
globale li renderebbe tutti finti-grassetti. Mettendo il peso dentro la classe,
chi la applica è al sicuro per costruzione.

**Applicandola, togliere dall'elemento le utility di peso.** L'`h2` "News" della
home aveva `font-semibold`, ed è stato rimosso: essendo una utility avrebbe perso
comunque contro `sections.css` (non layerizzato), ma sarebbe rimasta lì a
raccontare una bugia a chi legge il template.

Restano deliberatamente in Libre Baskerville i **titoli delle singole notizie**
negli elenchi (gli `h3` in home e in archivio): sono voci di una lista, non
intestazioni da display. Se un giorno li si vuole nella faccia da display, è la
stessa classe.

## Banner a fregio in cima alle pagine (6 set 2026)

Le 26 pagine di testo (`page.html.twig`) e le due pagine News portano in testa
una banda decorativa — un fregio a grottesche su fondo verde. Partial:
`templates/Base/banner.html.twig`; regole in `sections.css` sotto `.page-banner`;
immagine `public/assets/img/banner.avif` (4096x288). La home NON lo ha: al suo
posto c'è l'affresco dell'apertura.

**La banda occupa la stessa posizione della barra del menu, non lo spazio sotto
di essa.** Il bordo superiore è a y=0 e la barra le si appoggia sopra: essendo
translucida (80% di `--color-navbarBackground` più blur) con la sua ombra
sfumata, il fregio le si intravede dietro. Lo ottiene
`margin-top: calc(-1 * var(--header-height, 0px))`, che annulla lo spaziatore
`.header-innerHeight` scritto immediatamente sopra nel template — **la stessa
tecnica di `.hero-bg-under-header`**, e la ragione per cui `--header-height`
esiste. Il fallback `0px` fa degradare la cosa a una banda che comincia sotto la
barra, senza rompere niente, se il JS non ha ancora girato.

Conseguenza aritmetica da ricordare: dei 240px di banda i primi ~70 stanno
dietro la barra, quindi **quelli che si vedono davvero sono ~170**. Se la banda
va alzata o abbassata, il numero da cambiare è `--banner-height`, e va pensato
comprensivo di quei 70.

**Altezza fissa, e fissa vuol dire indipendente dalla larghezza della finestra**
— 240px a 400px di viewport come a 2000 (fu 288px il 6 set 2026, poi 250, poi
240 il 7 set, tutte richieste del committente). Due righe, e l'una senza l'altra
non funziona:

```css
.page-banner     { height: var(--banner-height); }   /* 240px */
.page-banner img { width: 100%; height: 100%; object-fit: cover; object-position: center; }
```

`cover` fa tre cose insieme, che sono esattamente le tre richieste: la banda
resta alta 240px sempre; il fregio si vede **tutto in altezza**; e la scala è
**costante a ogni larghezza reale**, perché `cover` scala per
`max(vw/4096, 240/288)` e `vw/4096` supera 0,833 solo oltre i 3413px di
viewport — quindi sotto quella soglia il fattore è sempre 0,833 e
ridimensionando la finestra il fregio non cresce né rimpicciolisce: si scopre o
si copre. Misurato: si vede il 15% del fregio a 500px di larghezza, il 22% a
768, il 38% a 1280, il 56% a 1920. Lo 0,833 di riduzione è una volta sola, non
si nota, e su schermi a doppia densità aiuta la nitidezza. `contain` invece
rimpicciolirebbe il fregio per farlo stare tutto in larghezza, che è il
contrario di quel che serve.

### La trappola: `object-fit: none` decapita il fregio

Ci sono passato per `none` (6 set), leggendo "altezza fissa senza scalature"
come "mostra l'immagine al suo passo nativo". Ma il file è alto 288px: con la
banda più bassa, `none` non può che **tagliare in verticale**, e il taglio ha
portato via le teste del fregio.

**La misura che mi aveva tratto in inganno merita di essere ricordata**, perché
è un errore di metodo che si rifà facilmente. Contando per ogni RIGA quanti
pixel differiscono dal verde di fondo, il bordo alto sembrava vuoto: 0% alla
prima riga, 3,7% alla decima, 8,9% alla ventesima — da cui la conclusione
sbagliata che ci fosse un margine da sacrificare, e un `object-position: center
bottom` per spostare il taglio là. Ma una testa occupa **poche colonne**, e
nella media di 4096 pixel di larghezza svanisce. Contando invece per COLONNA a
che riga comincia il disegno, il **29% delle colonne parte sopra la riga 38** e
la prima parte dalla riga 6.

Su un disegno figurativo la media per riga non dice nulla: **va guardato il
profilo per colonna.** Lo script è quattro righe di `imagecolorat()` a confronto
con `#587869`, un ciclo per colonna che si ferma al primo pixel diverso.

Con `cover` il problema non esiste più a nessuna altezza, quindi
`--banner-height` non ha più un limite inferiore oltre il buon senso.

### Il titolo della pagina sta DENTRO la banda (7 set 2026)

Il partial vuole una variabile `title` e la stampa in fondo alla banda:

```twig
{% include 'Base/banner.html.twig' with {title: page.title} %}
```

Lo passano `page.html.twig` (`page.title`), `news/index.html.twig` (la stringa
`'News'`) e `news/show.html.twig` (`item.title`); senza la variabile il partial
stampa la sola banda, quindi resta riusabile. **Il vecchio `<h2>` in testa
all'articolo è stato rimosso da tutti e tre**, insieme al `mt-10` che lo
distanziava dal corpo — se ricompare, c'è un titolo doppio.

Su `news/show.html.twig` sono rimasti nel corpo il ritorno all'archivio e la
data, messi su una riga (link a sinistra, data a destra): la data appartiene
alla notizia, non all'intestazione, e sulla banda scura competerebbe col titolo.

Tre cose da non disfare:

- **Allineamento in basso** = `display: flex; flex-direction: column;
  justify-content: flex-end` su `.page-banner`, più `padding-bottom: 22px` sul
  contenuto. In alto il titolo non ci starebbe: i primi ~70px dei 240 sono
  dietro la barra. L'immagine è `position: absolute; inset: 0`, così l'unico
  elemento che la banda impagina è il titolo.
- **Allineamento orizzontale**: il titolo ripete
  `container` / `border-container` / `max-w-[1080px] mx-auto`, la stessa
  annidatura dei template che includono il partial, così cade sulla verticale
  esatta del testo della pagina. Verificato a quattro larghezze: x del titolo e
  x del corpo coincidono (20/20 a 500px, 97/97 a 1280, 417/417 a 1920). **Se
  cambia la colonna del testo, va cambiata anche qui.**
- **`aria-hidden` NON va sull'involucro.** Prima ci stava, quando la banda era
  solo decorazione; ora contiene il titolo della pagina, e nasconderlo
  lascerebbe i lettori di schermo con una pagina senza intestazione.
  L'`alt=""` sull'immagine basta a marcarla come decorativa.

**Faccia e corpo** (7 set 2026): **Baskerville Display PT** via
`--font-baskerville`, `font-weight: 400` esplicito, scala **30 / 36 / 42px**
(base, da 640px, da `lg`), interlinea 1,15.

- Il **peso 400 esplicito non è pedanteria**: la famiglia pubblica una sola
  incisione, e qualunque cosa le chieda del grassetto — una utility
  `font-semibold`, uno `<strong>` dentro il titolo — la fa sintetizzare dal
  browser. È lo stesso motivo per cui in home la faccia è legata a
  `[data-hero-section] :is(h1, h2)` e non agli h1-h6 di tutto il sito.
- **I 42px sono la misura da `lg` in su, non a ogni larghezza, e la ragione è
  di capienza.** La banda ha altezza fissa e non cresce: a 42px con interlinea
  1,15 ogni riga costa 48px, e lo spazio utile sotto la barra è ~170px meno i 22
  di respiro dal fondo, cioè ~148px — **tre righe (145px) sono il massimo che ci
  sta**. Su un telefono da 390px un titolo come "Il Sistema dei Servizi
  Educativi e Formativi" a 42px andrebbe a quattro righe (193px) e verrebbe
  tagliato in alto da `overflow: hidden`. Da qui la scala a tre scalini
  30 → 36 → 42, con l'idioma già usato dalle scale di `base.css`.
  Alzando ancora il valore di `lg`, **va rifatto il conto delle righe** — o
  alzata `--banner-height`.
- Le misure sono scritte per esteso e non come `calc()` su `--heading-scale`,
  perché quel token lo leggono solo la scala `h1` e `.hero-subtitle`, non
  l'`h2`: lì sarebbe un moltiplicatore finto. La correzione ottica di quella
  faccia (occhio medio piccolo, **1,15**, vedi `docs/hero.md`) è comunque
  compresa nei numeri scelti.
- Interlinea 1,15, più stretta della scala di base: a 34px una faccia da display
  vuole meno interlinea, e i titoli lunghi vanno a capo in una banda che non
  cresce.

⚠️ **Questo cambia il conto della licenza ParaType.** Il tier è a tetto di
**pageview sommate su tutti i siti dell'ente**, e fino al 7 set 2026 la faccia
veniva scaricata **solo dalla home** (l'hero). Ora la usa il titolo di ogni
pagina di testo e di ogni pagina News, quindi in pratica **ogni pageview del
sito conta**. Il tier va rivisto prima del lancio — era già fra i TODO, ma con
un margine molto più largo di adesso.

**Leggibilità.** Il titolo è `--color-secondary` (la calce chiara) più il
`text-shadow` di `.hero-copy-shadow`: sul verde del fregio dà **4,37:1**, sopra
il 3:1 che WCAG chiede a un testo grande. Il colore di default degli `h2` è
`--color-offWhite`, umbra scura: lì sarebbe illeggibile.

C'è anche un velo scuro (`.page-banner::after`, gradiente dal basso) perché la
porzione di fregio che capita sotto il titolo **cambia con la larghezza della
finestra**, quindi la leggibilità non si può verificare una volta per tutte. È
corto e leggero — `height: 42%`, nero a 0,34 — dopo che un primo tentativo a
62% e 0,5 **sbiancava la metà inferiore del fregio**, cioè la parte che si deve
vedere. Se il titolo cresce, alzare 0,34 prima di allungare il 42%. Nero
esplicito e non un token: è un'ombra, e deve restare scura qualunque cosa
diventi la palette.

**Spazio per i titoli lunghi**, rimisurato con la scala 30/36/42. I più lunghi
che il sito ha oggi ("La Didattica Multiprospettica e Multiplanare", "Il Sistema
dei Servizi Educativi e Formativi") stanno su una riga da 640px in su, e su due
a 500px fermandosi 79px sotto la barra. Con un titolo di prova da **74
caratteri** il caso peggiore è il gradino dei 36px: a 640px va a **tre righe e
arriva a 19px dalla barra** — non tagliato, ma è quello il margine residuo, e si
è assottigliato di 5px quando il `padding-bottom` è passato da 22 a 27px
(il titolo è salito di altrettanto). A 1024px due righe con 60px, a 1100px
(42px di corpo) due righe con 46px, a 500px 40px.

Quindi: **fino a ~75 caratteri la banda regge a ogni larghezza**; oltre, il
titolo comincia a toccare la barra intorno ai 640px e `overflow: hidden` lo
taglia in alto. La banda ha altezza fissa e non cresce di proposito — se
servissero titoli più lunghi, si alza `--banner-height`.

**Il padding sopra l'articolo** è ridotto da una classe apposita,
`.section-spacing-after-banner`, che i tre template mettono accanto a
`.section-spacing-lg`. Quella classe da sola porta 56/80/96/100px per lato,
pensati per una sezione che comincia con la propria intestazione: da quando il
titolo è salito nella banda, i 100px in alto lasciavano l'articolo staccato.

Il bersaglio l'ha dato il committente (7 set 2026): **lo spazio sotto la banda
deve risultare uguale a quello fra il titolo e il fondo della banda.** Valore
finale: `padding-top: 33px`, uno solo per tutte le larghezze, più
`margin-top: 0` sul primo blocco dell'articolo.

⚠️ **Quei 33px vanno in coppia con i 27px di `padding-bottom` di
`.page-banner-copy`**: sono i due lati dello spazio simmetrico attorno al bordo
della banda, e muoverne uno solo rompe l'uguaglianza. Erano 28/22, portati a
33/27 lo stesso giorno ("+5px ciascuno"). Chi ne cambia uno cambi anche l'altro,
e rifaccia la misura sui pixel.

**Quella seconda riga è ciò che rende significativo il 28px.**
`.article-content p` ha `margin-top: 1.25em` — 16 o 20px secondo la fascia — e
siccome `.border-container` ha un padding quel margine **non collassa: si
somma**. Senza azzerarlo il padding andrebbe messo a ~9px per compensare: un
numero che funziona per coincidenza e che si romperebbe in silenzio se
cambiassero le regole della prosa, o se un partial cominciasse con un'immagine
invece che con un `<p>`. Azzerato il margine del solo primo blocco (i successivi
tengono il loro 1.25em), il padding **è** la distanza.

### Come si misura una distanza ottica: sui pixel resi, non sulle metriche

Vale la pena ricordarlo, perché ci ho girato attorno due volte prima di
azzeccarlo. Con interlinea 1,15 il riquadro del titolo è **più basso** delle sue
lettere (mezza interlinea negativa, −2,9px a 42px), quindi i 22px di
`padding-bottom` di `.page-banner-copy` non sono lo spazio che si vede. E le due
definizioni "teoriche" danno bersagli diversi:

- **linea del discendente del font** (stabile, indipendente dal testo): dice che
  lo spazio sopra è ~19px;
- **inchiostro effettivo** (`canvas measureText`, `actualBoundingBox*`): dice
  ~34px, ma **dipende dalle lettere** — "Il Team" non ha discendenti, "…portale"
  sì, e il divario cambia di 11px fra i due.

Quella che conta è la terza: **contare i pixel dello screenshot**. Si trova il
bordo della banda (prima riga in cui la striscia centrale diventa calce chiara),
poi l'ultima riga con inchiostro chiaro sopra e la prima con inchiostro scuro
sotto. Con la coppia 27/33 il risultato è **39px sopra e 39px sotto a 1280**
(36/36 a 500px), e lo scarto resta entro 3px a ogni larghezza sulle pagine di
testo e sull'archivio. Lo
script è una ventina di righe di `imagecolorat()` su un PNG di
`chromium --screenshot`; la ricetta headless (e i due trucchi per cui uno
screenshot di questo sito esce bianco o sfocato) sta in `docs/navbar.md`.

**Un'asimmetria che NON va inseguita**: sulla pagina di una notizia il cui
titolo finisce con un discendente ("Al via il nuovo portale") lo spazio sopra
misura 28px invece di 39, quindi lo scarto sale a +8. È tipografia ordinaria —
il riferimento che l'occhio usa per una riga di testo è la linea di base, non il
discendente occasionale — e compensarla titolo per titolo sarebbe sbagliato.

Il selettore è `.section-spacing-lg.section-spacing-after-banner`, **due classi
(0,2,0) e non una**: così vince su `.section-spacing-lg` senza dipendere
dall'ordine nel file e senza `!important`. Una utility Tailwind (`pt-7`) qui
perderebbe: `sections.css` è deliberatamente fuori dai layer.

**Va inserito come fratello di `.header-innerHeight`**, cioè figlio diretto di
`#smooth-content`, e non dentro un `.container`: il disegno non ha estremi, i
motivi sono già tagliati ai bordi del file, quindi deve andare a filo pagina.
Dentro `.container` prenderebbe i gutter (48px per lato da `lg`) e il fregio
finirebbe in una scatola.

`alt=""` e `aria-hidden="true"`: è decorazione, e annunciarla metterebbe rumore
appena prima del titolo della pagina. Nessun `width`/`height` sull'`<img>`: con
l'altezza della banda fissata in CSS non può esserci sobbalzo di impaginazione,
quindi non servono a nulla.

## Home svuotata e footer rifatto (5 set 2026)

**Fra l'apertura e il footer non c'è altro che le News.** Le otto sezioni del
template Riteflow che riempivano la home — slider dei loghi, About, Process,
Use Cases, Workflow, Testimonial, Pricing, Newsletter — erano tutte demo in
inglese alimentate da array finti in `HomeController`, e sono state **rimosse**,
non nascoste. Con loro se ne sono andati i quattro parametri che l'action `index`
passava al template.

Due cose da NON fare per riflesso:

- **Non cancellare i partial** sotto `templates/Base/Home/index/`: `index-2` usa
  ancora `cases.html.twig` e `newsletter.html.twig`, più i suoi in
  `Base/Home/index-2/`. Verificato con `grep -o "Base/Home/[^"]*" templates/index-2.html.twig`.
- **Non cancellare `getLogos()`/`getProcess()`/`getCases()`/`getTestimonials()`**
  in `HomeController` per lo stesso motivo: li usa `index2()`.

Il **JS del fornitore regge l'assenza** di quelle sezioni: ogni blocco che le
animava è protetto (`if (!e) return`, `if (processArea)`, `forEach` su NodeList
vuote, `gsap.utils.toArray` su selettori che non trovano nulla). Verificato a
mano su `/`, `/news`, `/chi-siamo/il-team`, `/contact`, `/blog`, `/index-2` e
`/gestione-news`: **zero errori in console**. Se in futuro si toglie altro,
rifare quel controllo — bastano un `window.addEventListener("error", …)` iniettato
e `--dump-dom` (la ricetta headless sta in `docs/navbar.md`).

La sezione News **si stampa anche ad archivio vuoto**, con una riga che lo dice:
essendo l'unico corpo della home, nasconderla lascerebbe la pagina senza nulla.

### Il footer

Sostituito integralmente: newsletter, quattro colonne di link in inglese, icone
social e logo Riteflow erano tutta demo. Al loro posto c'è il footer di
**istitutometacultura.org**, letto dal sito vivo il 5 set 2026 — emblema a
sinistra, ragione sociale, la riga in corsivo, i recapiti — con i testi ripresi
alla lettera, compreso il "Sito Web" che punta ancora al dominio pubblico.

**Come si legge il vecchio sito.** Il dominio pubblico NON serve (DNS spezzato,
vedi la nota nella sezione AVIF): l'IPv4 è ancora su Contabo e va raggiunto per
IP, in HTTPS — in HTTP risponde 301:

```bash
curl -sk --resolve 'istitutometacultura.org:443:75.119.137.28' \
  https://istitutometacultura.org/ -o old-home.html
```

Il footer è in fondo (`<footer class="et-l et-l--footer">`), e le sue regole
stanno nel CSS differito `et-core-unified-tb-5070-deferred-*.min.css`, non
nell'inline: non ha un fondo proprio, eredita quello della pagina.

Due scostamenti deliberati dall'originale:

- L'emblema è **`public/assets/img/favicon.svg`**, non il `Logo_IMC.png` del
  vecchio sito: è lo stesso disegno (stesso viewBox 3420x2230) ma vettoriale e
  già in casa, quindi niente PNG da importare e convertire. È il file che serve
  anche da favicon — se un giorno cambia, cambia in due posti.
- Caratteri e colori sono quelli di questo sito (Libre Baskerville su calce
  chiara) e non l'Open Sans su bianco di Divi. Il footer originale non aveva un
  fondo proprio, quindi ereditare quello di QUESTA pagina è la lettura fedele.

Nel sorgente Divi i trattini dei recapiti hanno due spazi per lato, ma l'HTML li
fonde in uno: qui c'è un solo spazio, cioè quello che si vede davvero.

## Modulo News (5 set 2026)

Sezione News in home sotto l'hero, archivio su `/news`, pagina della singola
notizia su `/news/<slug>`, e un pannello di redazione su **`/gestione-news`**.

**Niente database, ed è una scelta, non una scorciatoia.** Ogni notizia è un file
JSON in `data/news/`, le copertine stanno in `public/uploads/news/`. Le notizie
sono poche, le scrive una persona sola, non si interrogano né si incrociano:
un file si copia con `cp -r`, si legge a occhio, entra in un backup senza dump e
si porta su un'altra macchina insieme al resto del sito. Per questo sito MariaDB
non ha alcun database (la Scuola ha il suo, `scuola-narrazione`, dal 5/9 —
corretto il 18/11/2026) e Doctrine è configurato ma inutilizzato: aprire quella
strada per una decina di record avrebbe aggiunto un'entità, una migrazione, un
utente di database e un backup in più. `NewsStore` è l'unico file da riscrivere
il giorno in cui le notizie diventassero centinaia con ricerca e categorie.
Un file **per notizia** e non un unico elenco, così due salvataggi ravvicinati
non possono sovrascriversi.

**`data/` non è `var/`.** `var/` è in `.gitignore` e viene svuotato da
`cache:clear`; `data/news/` no. È contenuto, non cache — trattalo come
`templates/pages/`.

### Le immagini: GD, non ffmpeg — e UNA copia sola

`CoverImage` scrive **un** AVIF: `<id>-card.avif`, largo al massimo **640px**.
Si vede a ~260px nell'elenco della home e dell'archivio, quindi 640 copre anche
gli schermi a doppia densità. Non ingrandisce mai.

**Fino al 22 set 2026 ne scriveva due**, aggiungendo un `-full` da 1400px per la
pagina della notizia. Poi la copertina è stata tolta da quella pagina
(`templates/news/show.html.twig`) e la copia grande non la guardava più nessuno.
Su un originale più stretto di 640px i due file erano per giunta **identici byte
per byte** — la notizia di settembre 2026 ne aveva due da 36.815 byte l'uno.
`CoverImage::store()` cancella il vecchio `-full` quando si sostituisce la
copertina di una notizia nata prima; `remove()` continua a cercare entrambi i
suffissi, per le notizie che quella copia ce l'hanno ancora.

**I parametri della conversione**, tutti in `CoverImage`:

| cosa | valore | perché |
|---|---|---|
| larghezza massima | 640px | ~260px resi, ×2 per la doppia densità |
| qualità | **58** | è la scala 0-100 di GD; il suo default `-1` vale **30**, troppo basso per una fotografia |
| velocità | **6** | la manopola tempo/peso di libaom; è anche il default di GD |
| ingrandimento | mai | un originale più stretto di 640px resta com'è, o si sgranerebbe |
| trasparenza | conservata | `imagealphablending(false)` **prima** di `imagesavealpha(true)` |
| rotazione EXIF | applicata sui JPEG | l'AVIF che scriviamo quel campo non ce l'ha |

La conversione la fa **GD**, che su questo PHP 8.5 ha AVIF compilato (verificato
5 set 2026: 0,34 s per un 1400×900; un JPEG da 3,6 MB diventa 64 KB in mezzo
secondo).

Conseguenza da tenere a mente: le **quattro trappole AVIF** annotate più sotto in
questo file (alpha scartata in silenzio, `avifenc` che non legge WebP, i due
stream video, le GIF) riguardano ffmpeg e avifenc da riga di comando e **qui non
si applicano**. Non "uniformare" questo modulo a quella catena.

Due cose che GD invece richiede, e che sbagliate non danno errore ma un'immagine
sbagliata: `imagealphablending(false)` **prima** di `imagesavealpha(true)`, o i
PNG trasparenti escono col fondo nero; e la rotazione EXIF va applicata a mano
sui JPEG, perché l'AVIF che scriviamo quel campo non ce l'ha e i ritratti da
telefono finirebbero coricati.

`chmod 0644` esplicito su ogni file scritto: **PHP-FPM gira con umask 0**, quindi
senza quella riga JSON e AVIF nascono `666`.

### Il pannello

Password unica in **`.env.local`** (fuori da git) sotto `NEWS_ADMIN_PASSWORD`;
accetta sia il testo in chiaro sia un hash di `password_hash()`. Con la variabile
vuota il pannello risponde 503 e spiega cosa fare, invece di restare aperto.
Sessione di 8 ore, id rigenerato all'ingresso, CSRF su ogni POST (verificato:
POST senza token → 401, senza sessione → rimando al login).

**NON usa il security bundle**, di proposito: non ci sono utenti né ruoli da
modellare e `config/packages/security.yaml` resta com'è. Quando il sito avrà una
vera area riservata, `NewsAdminController` è l'unico file da togliere.

**Il corpo della notizia è HTML e viene stampato con `|raw`.** È il punto stesso
del modulo — si incolla del testo già impaginato — ma significa che chi ha quella
password può iniettare qualunque script nelle pagine pubbliche. Strumento per il
solo proprietario: non condividere la password, e non aprirlo a più mani senza
prima mettere una ripulitura dell'HTML.

Lo **slug si fissa alla creazione e non cambia più**, anche correggendo il
titolo: è l'indirizzo pubblico, cambiarlo romperebbe i link già in giro.

### La copertina si può anche NON caricare (22 set 2026)

Nel modulo ci sono due strade, e il **caricamento ha la precedenza** se si
compilano tutte e due:

1. `cover` — il file da caricare, che viene convertito come sopra;
2. `coverUrl` — l'indirizzo di un'immagine **già sul server**, che viene usata
   dov'è: nessun file scritto, nessuna copia. Serve a riusare le ~1900 AVIF già
   importate sotto `public/img/`.

`CoverImage::resolveExisting()` non converte niente, verifica e basta:

- accetta un percorso dalla radice (`/img/nome.avif`) **o** un indirizzo
  completo su questo dominio, che riduce al percorso — un indirizzo assoluto
  resterebbe legato al nome dell'host, e questo sito l'host l'ha già cambiato
  una volta;
- **rifiuta i domini altrui**: il campo serve a riusare ciò che è già qui, non a
  puntare a immagini di terzi che possono sparire;
- controlla che il file esista davvero sotto `public/` (`realpath` confrontato
  con la radice, non solo un controllo sui `..`) e che sia un'immagine: un
  refuso nel percorso darebbe altrimenti un'immagine rotta in home, in silenzio;
- decodifica il percorso per cercarlo sul disco (`%20`, accenti) ma **conserva
  l'originale** per l'attributo `src`;
- legge le misure e le salva, così l'`<img>` non fa sobbalzare il testo;
- se l'immagine è più larga di **900px** lo segnala — non lo impedisce — con un
  avviso `news_warn`: a ~260px resi sarebbe un peso inutile per chi guarda.

Cambiando una copertina da file caricato a immagine già sul server, il controller
cancella la conversione rimasta orfana (solo se stava sotto `/uploads/news/`,
cioè se l'aveva scritta il pannello).

### Collaudarlo da riga di comando

Il vhost dichiara HTTPS anche sulla porta 8080, quindi il cookie di sessione
nasce `Secure` e **curl in chiaro non lo memorizza affatto** (`-c` lo scarta in
silenzio: si vede solo un login che risponde 401 senza motivo). Va passato a
mano, leggendolo dall'header:

```bash
H='Host: istitutometacultura.org'; B=http://127.0.0.1:8080
curl -sD /tmp/h -H "$H" $B/gestione-news -o /tmp/p
SID=$(grep -i '^set-cookie: PHPSESSID=' /tmp/h | sed 's/.*PHPSESSID=\([^;]*\).*/\1/')
TOK=$(grep -o 'name="_token" value="[^"]*"' /tmp/p | head -1 | sed 's/.*value="//; s/"//')
curl -sD /tmp/h2 -H "$H" -H "Cookie: PHPSESSID=$SID" -o /dev/null \
  -d "_action=login" -d "_token=$TOK" --data-urlencode "password=…" $B/gestione-news
# il login rigenera l'id: rileggere PHPSESSID da /tmp/h2 per le richieste dopo
```

Nel `-F` di curl un valore che comincia con `<` significa «leggi da questo file»:
`-F 'html=<p>…'` fallisce **istantaneamente e senza risposta** (`%{http_code}`
vale `000`, e sembra un problema di rete). Per l'HTML serve `--form-string`.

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
| `docs/text-editor-app.md` | The 24 migrated text pages: markup inventory, the 1080px/16px column rules, why Pinegrow was dropped, and the brief for the SwiftUI editor app. **Read before touching `templates/pages/`.** |
| `docs/scrolling.md` | `smoothScrollPageTo()` and the ScrollSmoother traps; the `#progress` scroll-to-top button. |

## Verifying style changes

*(Corretto il 18/11/2026.)* The systemd watcher `imc-watch` is **disabled**
(since 2026-09-17, see Commands): start it only while working on CSS, and
finish with `npm run build`, because the live bundle is the production one.
There is no local dev server here; nginx serves the real site, so check
https://istitutometacultura.org directly.

Quick token check (straight off the built file, no HTTP):

```bash
grep -- --color-primary public/build/app.css
```

Or over the wire. *(Corretto il 18/11/2026: il certificato è Let's Encrypt,
quindi `-k` non serve, e dal 17/9 il sito non ha più la password d'anteprima.)*

```bash
curl -s https://istitutometacultura.org/build/app.css | grep -- --color-primary
```

Note that since 2026-09-17 the built CSS is **versioned**: the real name is
`app.<hash>.css`, and `public/build/manifest.json` maps `build/app.css` to it.
You can also go straight at the 8080 block, which is localhost-only:

```bash
curl -s -H 'Host: istitutometacultura.org' http://127.0.0.1:8080/build/app.css | grep -- --color-primary
```

For bigger CSS refactors, compare against `style.legacy.css` (structural diff
script pattern: parse rules per selector, compare declaration sets).

> *Corretto il 18/11/2026:* questo confronto **non ha più senso**. Dal 29/8
> questo sito diverge da nc (PHP 8.5, Symfony 8.1.5, tutto il lavoro
> successivo), e dal 17/9 gira in prod, quindi la barra di debug non c'è più.
> La ricetta resta solo come storia.

**Comparing against nc**, the site this was cloned from — the two must render
identically apart from the Symfony debug toolbar (it embeds a random profiler
token every request). Both sites' **8080 blocks are auth-free and
localhost-only**, so this needs no password at all — reach nc's over SSH:

```bash
ssh ame@159.195.111.80 'curl -s -H "Host: nc.istitutometacultura.org" http://127.0.0.1:8080/' > old.html
curl -s -H 'Host: istitutometacultura.org' http://127.0.0.1:8080/ > new.html
perl -0pe 's/<!-- START of Symfony Web Debug Toolbar -->.*?<!-- END of Symfony Web Debug Toolbar -->//s' old.html > o.html
perl -0pe 's/<!-- START of Symfony Web Debug Toolbar -->.*?<!-- END of Symfony Web Debug Toolbar -->//s' new.html > n.html
diff o.html n.html && echo IDENTICAL
```

(Verified byte-identical at 145020 bytes on 2026-08-29, right after cloning.)

**Two differences are expected and benign** on other pages, so do not chase them:
`/contact` differs by the per-request **CSRF token**, and dev-mode **404 pages**
differ by the hostname in the rendered stack paths. (Before the 2026-08-29 user
rename they also differed by `/home/ame/` vs nc's `/home/ame/`; both are now
`/home/ame`, so that half of the difference is gone.)

## Pinegrow (editing page text visually)

> **Sezione storica — corretto il 18/11/2026.** Pinegrow non si usa più: il
> committente modifica i testi con **HyperEdit**, l'app SwiftUI che salva via
> SFTP direttamente sul server (vedi «L'editor salva in place» e
> `docs/text-editor-app.md`). Verificato il 18/11: **nessuno** dei 33 partial
> in `templates/pages/` comincia più con il commento di anteprima descritto
> qui, e nessun template punta a `test.istitutometacultura.org`. Quello che
> segue è vero solo come storia.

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
partials at `https://istitutometacultura.org/build/app.css`. On nc everything
is 401 today, `/build/app.css` included (verified 2026-08-20), and `.htaccess`
does nothing there — it needs an nginx exemption in the CloudPanel vhost, as root:

```nginx
location ^~ /build/ {
    auth_basic off;
}
```

Only `/build/` — do NOT exempt `/assets/fonts/`; Google covers the fonts and a
blanket exemption would expose more than intended. After reloading nginx, check
`curl -so /dev/null -w '%{http_code}' https://istitutometacultura.org/build/app.css`
returns 200, then rewrite line 1 of all 24 partials.

## Known TODOs (not yet done)

- ~~Pinegrow preview CSS still loads from the old `test.` box~~ — obsoleto
  (corretto il 18/11/2026): Pinegrow non si usa più, e nessun template punta
  più a `test.`.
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
- Page copy: the **home is now entirely real** (apertura + News + footer, tutto
  in italiano). Il testo demo inglese resta su `/index-2`, `/about`, `/features`,
  `/pricing`, `/blog`, `/use-cases` e compagnia, e i relativi array di dati finti
  restano in `HomeController`/`BlogController` perché quelle pagine li usano.
- ~~The home page pulls ~5.5MB of vendor demo media~~ — **risolto 5 set 2026**:
  le sezioni che la caricavano sono state tolte dalla home (vedi "Home svuotata").
  La home ora chiede l'affresco dell'apertura, il logo e le copertine delle news.
  Quel peso resta però su `/index-2`, che non è stata toccata.
- ~~`APP_ENV` is still `dev`~~ — **done 2026-09-17**: `prod`, `APP_DEBUG=0` and a
  real `APP_SECRET`, all three in `.env.local`. Doctrine configured but unused.
  MariaDB 12.3.3 has no database **for this site**; the Scuola has its own
  (`scuola-narrazione`) since 2026-09-05. Since 2026-11-15 MariaDB listens
  only on `127.0.0.1` (`/etc/mysql/mariadb.conf.d/zz-solo-locale.cnf`).
  (Corretto il 18/11/2026.)
- The navbar "Accedi ai Servizi" buttons still point to `#` (target TBD). There
  are now THREE copies of that button (desktop / tablet / mobile) — see
  `docs/navbar.md`; a real target has to be set on all three.
- The four new `accademia/*` pages exist but are **empty**: only the menu entry
  and the route are real (2026-09-05). They are written like the other 24 text
  pages — see `docs/text-editor-app.md`.

- **PHP 8.4 → 8.5.9 and Symfony 8.0.5 → 8.1.5, both done 2026-08-29.** See the
  upgrade record below. nc is still on 8.4 / 8.0.5, so **this tree has now
  deliberately diverged from nc** — the byte-comparison recipe above will show
  the debug toolbar differing until nc is upgraded too.
- **All container deprecations were fixed on 2026-08-29 — the count is 0.**
  There were three, and **none of them appear in `var/log/dev.log` or in the
  profiler's per-request panels**, because they fire at *container compile time*.
  They live in a separate file that is the only reliable place to read them:

  ```bash
  php -r 'print_r(unserialize(file_get_contents(
    "var/cache/dev/App_KernelDevDebugContainerDeprecations.log")));'
  ```

  Clear the cache first, or you are reading a stale build. The three were:
  `BlogController::details()` implicit-nullable `$slug` (fixed to `?string` —
  implicit nullable is a **fatal error in PHP 9**, and it is still unfixed on
  nc); `framework.profiler.collect_serializer_data` (removed from
  `web_profiler.yaml`); and `doctrine.orm.controller_resolver.auto_mapping`
  (removed from `doctrine.yaml`). Both config options were being set to values
  that are already the default, so deleting them changed nothing but the warning
  — the rendered page was byte-identical afterwards, whitespace aside.
- **npm vulnerabilities: 13 → 3** via a plain `npm audit fix` on 2026-08-29,
  which changed **no build output** (`app.css` and `app.js` md5s identical
  before and after). The remaining 3 (1 high, 2 moderate) are all
  `serialize-javascript` reached through `css-minimizer-webpack-plugin` →
  `@symfony/webpack-encore`, and clearing them needs `npm audit fix --force`,
  which installs **`@symfony/webpack-encore` 7.x — a major jump from the 5.x
  this project builds with**. That is a build-toolchain change, not a runtime
  one: none of these packages ship to browsers or touch user input, they only
  run during `npm run dev`/`build`. Do not run `--force` casually; if you do,
  diff `public/build/` against a known-good build before trusting it.

### Clone provenance and machine-specific notes (2026-08-29)

- **This tree was cloned from nc on 2026-08-29**, not migrated: an `rsync` of the
  live working tree (29,207 files, 1.4 GB) excluding only `var/cache` and
  `var/log`, which regenerate. The uncommitted working-tree changes came across
  too, so `git status` matched nc line for line. Verified afterwards: the
  rendered home page was **byte-identical** to nc (145,020 bytes, toolbar
  stripped), and a fresh `npm run dev` reproduced `public/build/app.css`
  byte-identically (md5 `65b5175572f953e8d61ed1bb644e1676`, 425,519 bytes).
- **`sudo` requires a password, and must stay that way.** `ame` has full
  `(ALL : ALL) ALL` plus CloudPanel's narrow `NOPASSWD: /usr/bin/clpctlWrapper`.
  A temporary `NOPASSWD: ALL` drop-in existed on 2026-08-29 to script the clone
  and the upgrades, and was deleted as part of the user rename — deliberately,
  because the name now belongs to the web-server user (see the header). If you
  must script root work, add the drop-in, do the work, delete it in the same
  sitting, and `visudo -c` before trusting it.
  **Corretto il 18/11/2026: questa regola NON era stata rispettata.**
  `/etc/sudoers.d/ame` con `ame ALL=(ALL:ALL) NOPASSWD: ALL`, creato il
  29/8 alle 16:18, è rimasto attivo fino al **18/11/2026**, quando è stato
  cancellato. Il backup è in `/root/backup-sudoers-20261115/ame`. Da allora
  quanto scritto qui sopra è di nuovo vero. Dettagli in
  `docs/ANALISI-2026-11.md` §11.
- **`sudo -v` is not a test of what you can do — `sudo -l` is.** `sudo -v`
  succeeds if you hold *any* sudo entitlement, and CloudPanel grants every site
  user a `NOPASSWD` rule for `clpctlWrapper`. So `sudo -v` returns silently, with
  no prompt, for an account with no general root rights at all — it looks exactly
  like full passwordless sudo and is nothing of the kind. This wasted real time
  on 2026-08-29. Use `sudo -l -U <user>`, ideally queried as root.
- **nginx runs as `root`** on this box (`user root;` in `nginx.conf`), so it can
  read the site tree regardless of the restrictive mode on `/home/ame`. Do not
  loosen those modes to "fix" nginx — permissions are not the problem.
- **The site user's SSH key lives in CloudPanel's DB, not just in the file.**
  `site.ssh_keys` (a column on `site`, NOT the empty `ssh_user` table) is the
  source of truth: **any** save of Site User settings in the CloudPanel UI fires
  `SITE_USER_SETTINGS_UPDATE` and re-renders that user's `authorized_keys` from
  that column. With the column NULL, that write is a single newline — it
  silently DELETES a hand-installed key, and later logins fail as a bare
  `Connection closed … [preauth]`. Compare `select created_at, event_name from
  event order by id desc` against the file's mtime to spot it. **Write the key to
  both places**, or do it only through the UI. This bit nc once (2026-08-18); the
  mechanism is identical here.
- **SSH as a site user needs its home to be `750`, not CloudPanel's `770`.**
  `StrictModes yes` makes sshd refuse public-key auth when the home directory is
  group-writable, and it fails as a plain `Permission denied (publickey)` — the
  reason only appears in `journalctl -u ssh` (`bad ownership or modes`).
- **CloudPanel UI** is on `https://185.229.239.9:8443`. Its own admin basic-auth
  is a DIFFERENT thing from the site's basic auth configured above.
- **Node 22.23.2 / npm 10.9.8** were installed from NodeSource on 2026-08-29 to
  match nc exactly, specifically so `imc-watch` has `/usr/bin/npm` to run.
- **The PHP-FPM pool is `istitutometacultura.org.conf` on `127.0.0.1:19001`**,
  running as `ame`. Same port number nc uses, but a different machine — no
  conflict.

### Upgrade record — PHP 8.5 + Symfony 8.1.5 (2026-08-29)

Both upgrades were done here, in that order, and verified. nc was NOT touched.

**PHP 8.4.24 → 8.5.9.** The pool file was moved from
`/etc/php/8.4/fpm/pool.d/` to `/etc/php/8.5/fpm/pool.d/` (same filename, same
`127.0.0.1:19001`, so **the vhost needed no change** — it targets the port, not
a version), both FPM services restarted, and `php_settings.php_version` set to
`8.5` in CloudPanel's DB so the UI agrees and a re-render will not revert it.
The **CLI default was moved to 8.5 as well** (`update-alternatives --set php
/usr/bin/php8.5`) so CLI and FPM cannot disagree. Rollback is the reverse of
those three steps.

**Symfony 8.0.5 → 8.1.5.** All 30 `8.0.*` constraints plus
`extra.symfony.require` bumped to `8.1.*`, then `composer update`. It pulled
twig 3.23→3.28, ux-turbo and stimulus-bundle 2.32→2.36, encore-bundle 2.4.0→2.4.1.
**`npm install` had to be re-run** because `package.json` links
`file:vendor/symfony/ux-turbo/assets` — skipping it leaves the JS bundle built
against the old vendor assets. Then `npm run dev` and `cache:clear`.
`imc-watch` was **stopped for the duration** so it could not fire mid-upgrade.

Verified after: every route 200 (404s still 404), basic auth still enforced,
zero errors in `dev.log`, `public/build/app.css` **byte-identical**
(md5 `65b5175572f953e8d61ed1bb644e1676`, 425,519 bytes), and the rendered home
page **byte-identical at 145,020 bytes** with the debug toolbar stripped.
Raw page sizes grew ~13 KB because **the 8.1 debug toolbar is bigger** — that
is dev-only chrome, not app output. Do not chase it.

Rollback material is only as durable as the session that made it: the
pre-upgrade `composer.json`, `composer.lock`, `package.json`,
`package-lock.json`, `symfony.lock`, `public/build/` and the 8.4 pool file were
copied to a scratch directory that will not survive a reboot. **The real
rollback is `git` plus nc**, which still runs the old stack.

### User rename — ame-ssh → ame (2026-08-29)

The box was set up with two accounts: a desktop `ame` (uid 1000) and CloudPanel's
site user `ame-ssh` (uid 1002). The desktop was removed, so the split bought
nothing but a misleading name. `ame` was deleted and `ame-ssh` renamed onto it.

Run from a **root** session — not from either account. `usermod -l`/`-d` call
`user_busy()` and refuse to rename a logged-in user, and a script run from `ame`
kills its own shell at `userdel`. The script lives at `/root/rename-to-ame.sh`.

Seven things had to agree, and all seven are verified done: the Linux user and
group (`usermod -l ame -d /home/ame -m` + `groupmod -n ame`), `site.user` in
CloudPanel's SQLite DB, the PHP-FPM pool's `user`/`group`, the live nginx vhost
paths, `/etc/logrotate.d/`, the `imc-watch` unit, and `var/cache` (275 files had
`/home/ame-ssh` compiled in and had to be wiped). The DB `vhost_template` needed
no change — it is pure `{{root}}` placeholders that CloudPanel derives from
`site.user`, so a re-render produces the new paths by itself.

Two things that are easy to get wrong here:

- **`/etc/sudoers.d/ame-nopasswd` had to be deleted as part of the rename, not
  after.** Sudoers matches by name; the moment `ame-ssh` became `ame`, that file
  would have handed the web-server user passwordless root.
- **The private key had to be copied to the site user's `.ssh` first**, and
  `chown`ed. `userdel -r` destroys `/home/ame`, and that key is what authorises
  SSH into this box and into nc. A `cp -a` preserves the *old* owner, so the copy
  is unreadable until chowned — it looks present and fails as `Permission denied`.

Verified after: uid 1002/gid 1003, `/home/ame` mode 750, no files left owned by
uid 1000, all routes 200, HTTPS 401 unauthenticated and 200 with the password,
nginx/php8.5-fpm/imc-watch active, and the watcher rebuilding on save (a probe
class reached `public/build/app.css` and vanished on revert, md5 back to
`65b5175572f953e8d61ed1bb644e1676`).

## Imunify360 (installed 2026-08-29, cloned from nc)

**Imunify360 8.13.8**, replicated from nc so the two boxes match: 39 packages,
identical `/etc/imunify360` and `/etc/sysconfig/imunify360` trees, and identical
effective settings (verified by diffing `imunify360-agent config show`).

**UI**: `https://im360.istitutometacultura.org` (real Let's Encrypt cert), with a
fallback on `https://<ip>:8442` using the self-signed `custom-domain` cert. 8442
sits inside the `8433-8443` range already open in ufw *and* in Imunify's own
firewall, so it needed no firewall change.

**The UI vhost is hand-written and NOT CloudPanel-managed** — it survives
CloudPanel re-renders but is invisible in the CloudPanel UI. Three files:
`sites-enabled/imunify360-ui.conf` (443 + 8442), `sites-enabled/imunify360-ui-acme.conf`
(port-80 ACME responder with an explicit `server_name`, so the challenge is not
swallowed by `default.conf`'s default_server), and
`snippets/imunify360-ui-locations.conf` (shared locations).

Traps, all of which cost time on the install:

- **`/etc/sysconfig/imunify360/integration.conf` must exist BEFORE running
  `i360deploy.sh`.** CloudPanel is not a panel Imunify recognises, so without it
  the compatibility check aborts with "has not detected any compatible hosting
  panel". It declares the panel as `generic` and points at `get-panel-info.sh` /
  `get-admins-script.sh`. `/etc/pam.d/imunify360` must exist too — Debian has no
  `system-auth`.
- **The installer's `mkdir` for `ui_path` is not recursive.** Create
  `/var/www/imunify360/html/im360` (empty, not a symlink) by hand first or the
  check fails with "Possibly parent directory doesn't exist".
- **`deny 127.0.0.1` on `/api/` and `/swagger/` is deliberate** — it blocks local
  SSRF against the admin API. The side effect is that **an SSH tunnel to
  127.0.0.1 cannot reach this UI**; use the hostname or the server's public IP.
- **The stock firewall port list does NOT include `8433-8443`.** nc's does, and
  it must, or Imunify's firewall can lock you out of both CloudPanel (8443) and
  this UI (8442). Applied here via `imunify360-agent config update`.
- **Installing Imunify360 stops and disables `fail2ban`.** That is Imunify's own
  behaviour, not a mistake — it takes over that job. **Corretto il
  18/11/2026:** that only holds with a licence, and there is none (see below).
  So today **nothing** blocks brute force: fail2ban is `inactive`, and SSH
  logged ~160,000 failed root logins between 1/10 and 15/11.
- `dpkg` reports the `cloudpanel` package as **2.5.4** while `clpctl --version`
  says **6.0.8**. Different version schemes for the same install; `get-panel-info.sh`
  reports the dpkg one. Neither is wrong.

**Licence**: installed unregistered — `IP license not found for 185.229.239.9`.
Activate with `imunify360-agent register <KEY>`. Everything runs until then, but
without a licence the protection features are inert.

**Certbot** 4.0.0 from apt, `--webroot -w /var/www/letsencrypt`, ECDSA key, and
**registered without a contact email** — matching nc exactly. Renewal is
automatic via `certbot.timer`. Issuance failed once with
`urn:ietf:params:acme:error:serverInternal`; that is a Let's Encrypt-side error,
not a misconfiguration — retrying succeeded.
## Cartelle statiche legacy sotto `public/` (30 ago 2026)

Copiate da Contabo (`ame@75.119.137.28:web/istitutometacultura.org/public_html/`):

| cartella | dim. | file |
|---|---|---|
| `club-narrazione` | 2,6 G | 979 |
| `progetto_babar` | 26 G (misurato il 14/11/2026; qui c'era scritto 50 G) | 74.644 |
| `progetto_peter_pan` | 284 K | 1 |
| `risorse_fiabe` | 2,2 M | 2 |

Sono siti statici pre-Symfony: nginx li serve direttamente via `try_files`,
non passano dal router. Non hanno `index.html` in radice — l'accesso avviene
da link profondi, quindi `GET /progetto_babar/` risponde 403 ed è corretto.

### Trappola: `index.xhtml`

34 directory dentro `progetto_babar` hanno **solo** `index.xhtml` come indice
(eredità Apache `DirectoryIndex`). La direttiva stock di CloudPanel è
`index index.php index.html;` → quelle 34 rispondevano **403**.

Corretta in `index index.php index.html index.xhtml index.htm;`, **sia nel file
`/etc/nginx/sites-enabled/istitutometacultura.org.conf` sia nella colonna
`site.vhost_template` del DB CloudPanel** (`/home/clp/htdocs/app/data/db.sq3`):
la modifica al solo file verrebbe persa al primo re-render del vhost.
`index.php` resta per primo, quindi la radice Symfony non cambia comportamento.

## Immagini AVIF (30 ago 2026)

Le 218 immagini che i template caricavano da `https://istitutometacultura.org/wp-content/uploads/…`
sono state scaricate, convertite in AVIF con libaom (`-crf 28 -cpu-used 4
-usage allintra -still-picture 1`, **stessi pixel**, nessun ridimensionamento)
e salvate in `public/img/`. I link assoluti sono stati sostituiti con `/img/<nome>.avif`:

- 219 sostituzioni in 13 file sotto `templates/pages/`
- 7 sostituzioni in `templates/blog-details.html.twig`
- residui di `istitutometacultura.org/…\.(jpg|png|gif|webp)` in `templates/`: **0**

`public/img/` pesa 13 M in tutto (240 file .avif). Mappa: `/root/avif-map.txt`.

**Nota — DNS spezzato di `istitutometacultura.org`** (verificato 30 ago 2026).
*Superato, corretto il 18/11/2026: dal 17/9 A e AAAA puntano entrambi a
questo server. Quello che segue è storia.*

    A     istitutometacultura.org -> 75.119.137.28        (Contabo, vecchio server)
    AAAA  istitutometacultura.org -> 2a00:82e0:0:16c::2   (QUESTO server)

L'AAAA punta già qui, ma qui non esiste un vhost per quel nome: la connessione
IPv6 muore in handshake TLS (`unrecognized name`, curl → 000). Chi naviga in
IPv6 vede il sito rotto, chi naviga in IPv4 raggiunge Contabo. Va rimosso il
record AAAA finché il dominio non verrà spostato su questo server.

Conseguenza pratica: per recuperare media WordPress non usare il dominio
pubblico — copiarli da Contabo
(`ame@75.119.137.28:web/istitutometacultura.org/public_html/wp-content/uploads/`).

## Immagini di HTML_sitiDivi convertite in AVIF (31 ago 2026)

I 465 HTML sotto `wp-migration/HTML_sitiDivi/` (7 sottositi Divi) caricavano
**1885 immagini** da 7 domini diversi su Contabo. Tutte importate, convertite in
AVIF con libaom (stessi pixel) e raccolte in `public/img/`, che ora contiene
**1893 file .avif per 112 MB** (i sorgenti originali erano ~211 MB).

Sostituzioni: **2039 in 193 file**. Backup: `/home/ame/sitidivi.bak-20260831-004654`.

### Perche' la mappa e' URL->AVIF e non nome->AVIF

Con 7 siti diversi le omonimie sono tantissime (`1.jpg`, `10.webp`, `loghi1.png`
esistono su piu' siti con **contenuti diversi**). Una mappa per nome avrebbe fatto
puntare i link a immagini sbagliate, in silenzio. La mappa e' quindi per URL
completo, con i nomi riservati progressivamente e i duplicati riuniti per hash
SHA-256. Le 225 immagini gia' convertite in precedenza sono state ricollegate
ricostruendo gli URL esatti dai backup dei template Twig, non per nome file.

Mappe: `/root/master-url2avif.json`, `/root/bu-plan.json`, `/root/all-plan.json`.
Convertitore: `/root/avif-conv.py`. Riscrittura: `/root/rewrite-sitidivi.py`.

### Quattro trappole, tutte scoperte solo verificando

**Il muxer AVIF di ffmpeg scarta l'alpha in silenzio.** Chiedendo `-pix_fmt
yuva420p` l'uscita torna `yuv420p` senza alcun errore. Le immagini con
trasparenza vanno fatte con `avifenc` (pacchetto `libavif-bin`, usa anch'esso
libaom).

**`avifenc` legge solo PNG/JPEG/Y4M.** Su un WebP risponde "Unrecognized file
format", messaggio che sembra di ffmpeg e porta fuori strada. Per WebP e GIF con
alpha serve il doppio passaggio: `ffmpeg -pix_fmt rgba` in PNG, poi `avifenc`.

**Gli AVIF con alpha hanno DUE stream video** (colore + alpha). Un controllo
dimensioni che legge tutti gli stream confronta `663,389` con `663,389,` e
scarta immagini perfettamente valide. Va letto il primo stream (`-of json`).

**Sulle GIF il muxer image2 esce in errore pur avendo scritto il PNG**
("Cannot write more than one file with the same name"): servono
`-frames:v 1 -update 1`.

### Casi particolari

- `Locandina-Concerto-MAiC_300CMYK`: JPEG in **CMYK**, che ffprobe segnala come
  `yuva444p` (non e' trasparenza, sono 4 canali). `avifenc` risponde "Unsupported
  color conversion request"; va convertito via ffmpeg. Verificato che i colori
  non si invertano: medie RGB a scarto 0,6/255 fra sorgente e AVIF.
- **7 URL erano malformati** (`https://umanista.euwp-content/uploads/...`, senza
  slash dopo il dominio): normalizzati, quelle immagini ora funzionano.
- **3 immagini restano coi link originali** perche' non esistono sul server
  sorgente ed erano gia' 404: `2018/09/6.png`, `2018/09/Cattura5.png`,
  `2020/08/img8-e1625073053231.jpg` (108 occorrenze in tutto).

### Permessi

I job girano come root sotto systemd: i file nascono `root:root`, a volte `640`,
e nginx (www-data) non li legge. La normalizzazione finale a `ame:ame 644` fa
parte della catena.

### Link a pagine di bottegheumanistiche: NON toccare (deciso 31 ago 2026)

Dentro `HTML_sitiDivi` restano **28 riferimenti** a
`bottegheumanistiche.istitutometacultura.org` che **non sono immagini**: 27 verso
`/articolazioni/...` e 1 verso la home. Tutte le **835 immagini** di quel dominio
(745 sotto `/old/` + 90 fuori) sono invece gia' state importate e ricollegate.

Quel sito verra' spento, quindi i 28 link si romperanno. **E' noto e voluto:**
verranno rimossi a mano quando sara' il momento. Non riscriverli e non
trasformarli in link locali.
